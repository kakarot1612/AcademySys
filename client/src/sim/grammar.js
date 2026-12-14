// Command grammar engine: pattern compilation, matching, abbreviation, help, completion.
import { isIp, isValidMask, normalizeIf } from './util.js';

// ---------------- pattern compilation ----------------
function parseSeq(str, i, stop) {
  const seq = [];
  let tok = '';
  const flush = () => {
    if (tok) {
      seq.push(tok.startsWith('<') ? { param: tok.slice(1, -1) } : { lit: tok });
      tok = '';
    }
  };
  while (i < str.length) {
    const ch = str[i];
    if (stop.includes(ch)) {
      flush();
      return [seq, i];
    }
    if (ch === ' ') {
      flush();
      i++;
    } else if (ch === '[') {
      flush();
      const [inner, j] = parseSeq(str, i + 1, ']');
      seq.push({ opt: inner });
      i = j + 1;
    } else if (ch === '{') {
      flush();
      const alts = [];
      let j = i + 1;
      for (;;) {
        const [inner, k] = parseSeq(str, j, '|}');
        alts.push(inner);
        if (str[k] === '}') {
          j = k + 1;
          break;
        }
        j = k + 1;
      }
      seq.push({ alt: alts });
      i = j;
    } else if (ch === '<') {
      flush();
      const j = str.indexOf('>', i);
      tok = str.slice(i, j + 1);
      flush();
      i = j + 1;
    } else {
      tok += ch;
      i++;
    }
  }
  flush();
  return [seq, i];
}

function expandSeq(seq) {
  let results = [[]];
  for (const item of seq) {
    if (item.lit || item.param) {
      results = results.map((r) => [...r, item]);
    } else if (item.opt) {
      const inner = expandSeq(item.opt);
      const next = [];
      for (const r of results) {
        next.push(r);
        for (const x of inner) next.push([...r, ...x]);
      }
      results = next;
    } else if (item.alt) {
      const next = [];
      for (const r of results) for (const a of item.alt) for (const x of expandSeq(a)) next.push([...r, ...x]);
      results = next;
    }
  }
  return results;
}

export function compile(defs) {
  const out = [];
  for (const d of defs) {
    const def = typeof d === 'string' ? { p: d } : d;
    const [seq] = parseSeq(def.p, 0, '');
    for (const toks of expandSeq(seq)) out.push({ ...def, toks });
  }
  return out;
}

// ---------------- parameter validation ----------------
const PARAM_HELP = {
  'A.B.C.D': 'A.B.C.D',
  MASK: 'A.B.C.D  Mask',
  WILD: 'A.B.C.D  Wildcard bits',
  IF: 'Interface name (vd: GigabitEthernet0/0, Loopback0)',
  IPORIF: 'A.B.C.D hoặc tên interface',
  IPORWORD: 'A.B.C.D (neighbor) hoặc WORD (peer-group)',
  WORD: 'WORD',
  LINE: 'LINE',
  AREA: '<0-4294967295> hoặc A.B.C.D  OSPF area ID',
  VLANS: 'VLAN ID / danh sách (vd: 10,20-30)',
  PREFIX: 'A.B.C.D/nn  IP prefix',
  V6: 'X:X:X:X::X',
  V6PFX: 'X:X:X:X::X/<0-128>',
  ASN: '<1-4294967295>  Autonomous system number',
};

export function paramHelp(p) {
  if (PARAM_HELP[p]) return `<${p}>`.padEnd(18) + ' ' + PARAM_HELP[p];
  return `<${p}>`;
}

export function validParam(type, tok) {
  switch (type) {
    case 'A.B.C.D':
    case 'WILD':
      return isIp(tok);
    case 'MASK':
      return isValidMask(tok);
    case 'IF':
      return !!normalizeIf(tok);
    case 'IPORIF':
      return isIp(tok) || !!normalizeIf(tok);
    case 'IPORWORD':
      return true;
    case 'WORD':
    case 'LINE':
      return tok.length > 0;
    case 'AREA':
      return isIp(tok) || /^\d+$/.test(tok);
    case 'VLANS':
      return /^[\d,-]+$/.test(tok);
    case 'PREFIX': {
      const m = /^(\d+\.\d+\.\d+\.\d+)\/(\d+)$/.exec(tok);
      return !!m && isIp(m[1]) && +m[2] <= 32;
    }
    case 'V6':
      return tok.includes(':');
    case 'V6PFX':
      return /^[0-9a-fA-F:]+\/\d+$/.test(tok);
    case 'ASN':
      return /^\d+(\.\d+)?$/.test(tok);
    default: {
      const m = /^(\d+)-(\d+)$/.exec(type);
      if (m) return /^\d+$/.test(tok) && +tok >= +m[1] && +tok <= +m[2];
      return true;
    }
  }
}

function normParam(type, tok) {
  if (type === 'IF') return normalizeIf(tok);
  if (type === 'IPORIF' && !isIp(tok)) return normalizeIf(tok);
  return tok;
}

function rank(t) {
  if (t.lit) return 3;
  if (t.param === 'LINE') return 0;
  if (t.param === 'WORD' || t.param === 'IPORWORD') return 1;
  return 2;
}

// Merge "gi 0/0" style split interface names into one token
const IF_KEYWORDS = new Set(['interface', 'passive-interface', 'update-source', 'source', 'source-interface', 'af-interface']);
export function tokenize(line) {
  const raw = line.trim().split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i];
    const nx = raw[i + 1];
    const prev = (out[out.length - 1] || '').toLowerCase();
    if (nx && /^[a-zA-Z-]+$/.test(t) && /^\d+(\/\d+)*(\.\d+)?$/.test(nx) && [...IF_KEYWORDS].some((k) => k.startsWith(prev) && prev.length >= 2) && normalizeIf(t + nx)) {
      out.push(t + nx);
      i++;
    } else out.push(t);
  }
  return out;
}

// ---------------- matcher ----------------
// returns { ok:true, pat, words, params } | { ok:false, error:'ambiguous'|'invalid'|'incomplete', pos }
export function match(patterns, tokens) {
  let cands = patterns.map((p) => ({ p, words: [], params: [], lineAt: null, score: [] }));
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const tl = tok.toLowerCase();
    const lits = new Set();
    for (const c of cands) {
      if (c.lineAt !== null) continue;
      const t = c.p.toks[i];
      if (t && t.lit) lits.add(t.lit);
    }
    let chosenLit = null;
    if (lits.has(tl)) chosenLit = tl;
    else {
      const pm = [...lits].filter((l) => l.startsWith(tl));
      if (pm.length === 1) chosenLit = pm[0];
      else if (pm.length > 1) {
        // ambiguous unless a param candidate validates
        const paramOk = cands.some((c) => c.lineAt === null && c.p.toks[i]?.param && validParam(c.p.toks[i].param, tok) && !['WORD', 'LINE', 'IPORWORD'].includes(c.p.toks[i].param));
        if (!paramOk) return { ok: false, error: 'ambiguous', pos: i };
      }
    }
    const next = [];
    for (const c of cands) {
      if (c.lineAt !== null) {
        next.push(c);
        continue;
      }
      const t = c.p.toks[i];
      if (!t) continue;
      if (t.lit) {
        if (chosenLit && t.lit === chosenLit) {
          c.words.push(t.lit);
          c.score.push(3);
          next.push(c);
        }
      } else if (!chosenLit) {
        if (t.param === 'LINE') {
          const rest = tokens.slice(i).join(' ');
          c.words.push(rest);
          c.params.push(rest);
          c.lineAt = i;
          c.score.push(0);
          next.push(c);
        } else if (validParam(t.param, tok)) {
          const v = normParam(t.param, tok);
          c.words.push(v);
          c.params.push(v);
          c.score.push(rank(t));
          next.push(c);
        }
      }
    }
    if (!next.length) return { ok: false, error: 'invalid', pos: i };
    cands = next;
  }
  const complete = cands.filter((c) => c.lineAt !== null || c.p.toks.length === tokens.length);
  if (!complete.length) return { ok: false, error: 'incomplete', pos: tokens.length };
  complete.sort((a, b) => {
    for (let k = 0; k < Math.max(a.score.length, b.score.length); k++) {
      const d = (b.score[k] ?? -1) - (a.score[k] ?? -1);
      if (d) return d;
    }
    return 0;
  });
  const best = complete[0];
  return { ok: true, pat: best.p, words: best.words, params: best.params, text: best.words.join(' ') };
}

// Help for "<tokens> ?" (nextWord=true) or "<tokens>pre?" (prefix help)
export function help(patterns, tokens, partial, describe) {
  // filter candidates by already complete tokens
  let cands = patterns.map((p) => ({ p, lineAt: null }));
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const tl = tok.toLowerCase();
    const lits = new Set(cands.filter((c) => c.lineAt === null && c.p.toks[i]?.lit).map((c) => c.p.toks[i].lit));
    let chosen = lits.has(tl) ? tl : null;
    if (!chosen) {
      const pm = [...lits].filter((l) => l.startsWith(tl));
      if (pm.length === 1) chosen = pm[0];
      else if (pm.length > 1) return { error: 'ambiguous' };
    }
    cands = cands.filter((c) => {
      if (c.lineAt !== null) return true;
      const t = c.p.toks[i];
      if (!t) return false;
      if (t.lit) return chosen === t.lit;
      if (chosen) return false;
      if (t.param === 'LINE') {
        c.lineAt = i;
        return true;
      }
      return validParam(t.param, tok);
    });
    if (!cands.length) return { error: 'invalid', pos: i };
  }
  const pos = tokens.length;
  const items = new Map();
  let cr = false;
  for (const c of cands) {
    if (c.lineAt !== null) {
      if (partial === null) cr = true;
      continue;
    }
    const t = c.p.toks[pos];
    if (!t) {
      if (partial === null) cr = true;
      continue;
    }
    if (t.lit) {
      if (partial === null || t.lit.startsWith(partial.toLowerCase())) items.set(t.lit, describe(t.lit));
    } else if (partial === null) {
      items.set('<' + t.param + '>', paramHelp(t.param));
    }
  }
  return { items, cr };
}

export function complete(patterns, tokens, partial) {
  const h = help(patterns, tokens, partial, () => '');
  if (h.error || !h.items) return null;
  const lits = [...h.items.keys()].filter((k) => !k.startsWith('<'));
  if (lits.length === 1) return lits[0];
  if (lits.length > 1) {
    // longest common prefix
    let pre = lits[0];
    for (const l of lits) while (!l.startsWith(pre)) pre = pre.slice(0, -1);
    if (pre.length > partial.length) return { partial: pre };
  }
  return null;
}
