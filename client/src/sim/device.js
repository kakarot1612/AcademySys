// Cisco IOS Device CLI state machine, command execution & show output formatters.
import { DESCRIPTIONS, MODE_CMDS, EXEC_CMDS } from './commands.js';
import { cloneTree, ensureChild, findChild, node, removeLine, renderTree, setLine } from './config.js';
import { complete as gComplete, help as gHelp, match as gMatch, tokenize } from './grammar.js';
import { tracePath } from './routing.js';
import { compareIf, lenToMask, normalizeIf, pad, padL, shortIf } from './util.js';

export class Device {
  constructor(net, { id, type = 'router', physicalIfs = [] }) {
    this.net = net;
    this.id = id;
    this.type = type;
    this.hostname = id;
    this.physicalIfs = physicalIfs;
    this.config = node('ROOT');
    this.startupConfig = null;
    this.mode = 'priv'; // start in privileged EXEC (#) for fast labbing; user can `disable` -> '>'
    this.ctx = null; // current config tree section node (or array for if-range)
    this.ctxLabel = '';
    setLine(this.config, `hostname ${id}`, (t) => (t.startsWith('hostname ') ? 'hostname' : t));
  }

  prompt() {
    switch (this.mode) {
      case 'user':
        return `${this.hostname}>`;
      case 'priv':
        return `${this.hostname}#`;
      case 'global':
        return `${this.hostname}(config)#`;
      case 'if':
        return `${this.hostname}(config-if)#`;
      case 'if-range':
        return `${this.hostname}(config-if-range)#`;
      case 'ospf':
      case 'eigrp':
      case 'bgp':
        return `${this.hostname}(config-router)#`;
      case 'vlan':
        return `${this.hostname}(config-vlan)#`;
      case 'rmap':
        return `${this.hostname}(config-route-map)#`;
      case 'acl':
        return `${this.hostname}(config-ext-nacl)#`;
      case 'vrf':
        return `${this.hostname}(config-vrf)#`;
      case 'line':
        return `${this.hostname}(config-line)#`;
      case 'dhcp':
        return `${this.hostname}(dhcp-config)#`;
      default:
        return `${this.hostname}#`;
    }
  }

  runningConfig() {
    const lines = ['Building configuration...', '', 'Current configuration :', '!'];
    for (const c of this.config.children) {
      if (c.children.length) {
        lines.push(c.text);
        renderTree(c.children, 1, lines);
        lines.push('!');
      } else {
        lines.push(c.text);
      }
    }
    lines.push('end');
    return lines.join('\n');
  }

  // Load IOS config text as if pasted into global config
  loadConfig(text) {
    const prevMode = this.mode;
    const prevCtx = this.ctx;
    this.mode = 'global';
    this.ctx = this.config;
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (!trimmed || trimmed === '!' || trimmed === 'end') {
        if (trimmed === '!' && this.mode !== 'global') {
          this.mode = 'global';
          this.ctx = this.config;
        }
        continue;
      }
      const indented = /^\s+/.test(raw);
      if (!indented && this.mode !== 'global') {
        this.mode = 'global';
        this.ctx = this.config;
      }
      this._execInternal(trimmed, true);
    }
    this.mode = prevMode === 'user' ? 'user' : 'priv';
    this.ctx = null;
  }

  exec(rawLine) {
    const out = this._execInternal(rawLine, false);
    this.net.recompute();
    return out;
  }

  _execInternal(rawLine, silent) {
    const line = String(rawLine || '').trim();
    if (!line || line.startsWith('!')) return '';

    // Support `do <exec cmd>` inside any config mode
    if (this.mode !== 'user' && this.mode !== 'priv' && /^do\s+/i.test(line)) {
      const savedMode = this.mode;
      const savedCtx = this.ctx;
      this.mode = 'priv';
      const out = this._execInternal(line.replace(/^do\s+/i, ''), silent);
      this.mode = savedMode;
      this.ctx = savedCtx;
      return out;
    }

    // Handle `end` / Ctrl-Z
    if (line === 'end' && this.mode !== 'user' && this.mode !== 'priv') {
      this.mode = 'priv';
      this.ctx = null;
      return '';
    }

    // Support pipe filter: `show ... | include/exclude/begin/section <pattern>`
    let cmdPart = line;
    let pipe = null;
    const pipeIdx = line.indexOf('|');
    if (pipeIdx >= 0 && (this.mode === 'user' || this.mode === 'priv')) {
      cmdPart = line.slice(0, pipeIdx).trim();
      pipe = line.slice(pipeIdx + 1).trim();
    }

    const tokens = tokenize(cmdPart);
    if (!tokens.length) return '';

    const pats = MODE_CMDS[this.mode] || EXEC_CMDS;
    const res = gMatch(pats, tokens);
    if (!res.ok) {
      // Allow exiting sub-mode directly to another global command when loading config or typing standard IOS shortcuts
      if (this.mode !== 'user' && this.mode !== 'priv' && this.mode !== 'global') {
        const gRes = gMatch(MODE_CMDS.global, tokens);
        if (gRes.ok) {
          this.mode = 'global';
          this.ctx = this.config;
          return this._applyConfig(gRes, silent);
        }
      }
      if (res.error === 'ambiguous') return `% Ambiguous command:  "${cmdPart}"`;
      if (res.error === 'incomplete') return '% Incomplete command.';
      return '% Invalid input detected at \'^\' marker.';
    }

    let out = '';
    if (this.mode === 'user' || this.mode === 'priv') {
      out = this._applyExec(res);
    } else {
      out = this._applyConfig(res, silent);
    }
    if (pipe && out) out = applyPipe(out, pipe);
    return out;
  }

  complete(line) {
    const raw = String(line || '');
    const endsSpace = /\s$/.test(raw);
    const tokens = tokenize(raw);
    if (!tokens.length) return raw;
    let pats = MODE_CMDS[this.mode] || EXEC_CMDS;
    let prefix = '';
    let workTokens = tokens;
    if (this.mode !== 'user' && this.mode !== 'priv' && tokens[0].toLowerCase() === 'do' && tokens.length > 1) {
      pats = EXEC_CMDS;
      prefix = 'do ';
      workTokens = tokens.slice(1);
    }
    if (endsSpace) return raw;
    const partial = workTokens[workTokens.length - 1];
    const before = workTokens.slice(0, -1);
    const c = gComplete(pats, before, partial);
    if (!c) return raw;
    if (typeof c === 'string') return prefix + [...before, c].join(' ') + ' ';
    if (c.partial) return prefix + [...before, c.partial].join(' ');
    return raw;
  }

  help(line) {
    const raw = String(line || '').replace(/\?$/, '');
    const endsSpace = raw.length === 0 || /\s$/.test(raw);
    const tokens = tokenize(raw);
    let pats = MODE_CMDS[this.mode] || EXEC_CMDS;
    let workTokens = tokens;
    if (this.mode !== 'user' && this.mode !== 'priv' && tokens[0]?.toLowerCase() === 'do' && (tokens.length > 1 || endsSpace)) {
      pats = EXEC_CMDS;
      workTokens = tokens.slice(1);
    }
    const before = endsSpace ? workTokens : workTokens.slice(0, -1);
    const partial = endsSpace ? null : workTokens[workTokens.length - 1];
    const h = gHelp(pats, before, partial, (lit) => DESCRIPTIONS[lit] || '');
    if (h.error) return '% Unrecognized command';
    const lines = [];
    for (const [k, desc] of [...h.items.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(`  ${pad(k, 22)}${desc}`);
    }
    if (h.cr) lines.push('  <cr>');
    return lines.join('\n');
  }

  // ---------------- EXEC commands ----------------
  _applyExec(res) {
    const { pat, words, params } = res;
    if (pat.id === 'enable') {
      this.mode = 'priv';
      return '';
    }
    if (pat.id === 'disable') {
      this.mode = 'user';
      return '';
    }
    if (pat.id === 'exit') {
      if (this.mode === 'priv') this.mode = 'user';
      return '';
    }
    if (this.mode === 'user' && !['ping', 'traceroute', 'sh_ver', 'sh_ip_int_br', 'sh_ip_route'].includes(pat.id)) {
      return '% Invalid input detected at \'^\' marker. (Hãy gõ `enable` trước)';
    }
    if (pat.id === 'conf_t') {
      this.mode = 'global';
      this.ctx = this.config;
      return 'Enter configuration commands, one per line.  End with CNTL/Z.';
    }
    if (pat.id === 'wr' || pat.id === 'copy_rs') {
      this.startupConfig = cloneTree(this.config);
      return 'Building configuration...\n[OK]';
    }
    if (pat.id === 'term_len') return '';
    if (pat.id === 'clear_ospf' || pat.id === 'clear_bgp' || pat.id === 'clear_nat') {
      this.net.recompute();
      return '';
    }
    if (pat.id === 'sh_run') {
      const full = this.runningConfig();
      if (words[2] === 'interface') {
        const ifName = words[3];
        const sec = findChild(this.config, `interface ${ifName}`);
        if (!sec) return `% Invalid interface ${ifName}`;
        return ['interface ' + ifName, ...renderTree(sec.children, 1), 'end'].join('\n');
      }
      if (words[2] === 'section') {
        return applyPipe(full, `section ${words[3]}`);
      }
      return full;
    }
    if (pat.id === 'sh_start') {
      if (!this.startupConfig) return 'startup-config is not present';
      const lines = [];
      for (const c of this.startupConfig.children) {
        lines.push(c.text);
        if (c.children.length) {
          renderTree(c.children, 1, lines);
          lines.push('!');
        }
      }
      return lines.join('\n');
    }
    if (pat.id === 'sh_ver') {
      return `Cisco IOS Software, IOSv Software (VIOS-ADVENTERPRISEK9-M), Version 15.9(3)M6\n${this.hostname} uptime is 1 hour, 24 minutes\nSystem image file is "flash0:/vios-adventerprisek9-m"\nSimulated by CCNP Lab Academy`;
    }

    const st = this.net.state.get(this.id);
    if (!st) return '';

    if (pat.id === 'ping') {
      const vrfIdx = words.indexOf('vrf');
      const vrf = vrfIdx >= 0 ? words[vrfIdx + 1] : 'default';
      const srcIdx = words.indexOf('source');
      const source = srcIdx >= 0 ? words[srcIdx + 1] : null;
      const target = vrfIdx >= 0 ? words[3] : words[1];
      const r = tracePath(this.net, this.id, target, { source, vrf });
      const head = `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${target}, timeout is 2 seconds:`;
      if (r.ok) {
        return `${head}\n!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/2/4 ms`;
      }
      return `${head}\n.....\nSuccess rate is 0 percent (0/5)  [${r.reason}${r.at ? ' @ ' + r.at : ''}]`;
    }

    if (pat.id === 'traceroute') {
      const vrfIdx = words.indexOf('vrf');
      const vrf = vrfIdx >= 0 ? words[vrfIdx + 1] : 'default';
      const srcIdx = words.indexOf('source');
      const source = srcIdx >= 0 ? words[srcIdx + 1] : null;
      const target = vrfIdx >= 0 ? words[3] : words[1];
      const r = tracePath(this.net, this.id, target, { source, vrf });
      const lines = [`Type escape sequence to abort.`, `Tracing the route to ${target}`];
      r.hops.forEach((h, i) => lines.push(`  ${i + 1} ${h.ip} (${h.dev}) 2 msec 1 msec 2 msec`));
      if (!r.ok) lines.push(`  ${r.hops.length + 1} * * *  (${r.reason}${r.at ? ' @ ' + r.at : ''})`);
      return lines.join('\n');
    }

    if (pat.id === 'sh_ip_int_br') return fmtIpIntBrief(st);
    if (pat.id === 'sh_ip_int' || pat.id === 'sh_int' || pat.id === 'sh_int_status') return fmtIntDetail(st, params[0]);
    if (pat.id === 'sh_int_trunk') return fmtTrunk(st);
    if (pat.id === 'sh_ip_route') return fmtIpRoute(st, words);
    if (pat.id === 'sh_ip_ospf_nei') return fmtOspfNei(st);
    if (pat.id === 'sh_ip_ospf_int') return fmtOspfInt(st);
    if (pat.id === 'sh_ip_ospf' || pat.id === 'sh_ip_ospf_db') return fmtOspfSummary(st);
    if (pat.id === 'sh_ip_eigrp_nei') return fmtEigrpNei(st);
    if (pat.id === 'sh_ip_eigrp_topo' || pat.id === 'sh_ip_eigrp_int') return fmtEigrpTopo(st);
    if (pat.id === 'sh_ip_bgp_sum' || pat.id === 'sh_bgp_sum') return fmtBgpSum(st);
    if (pat.id === 'sh_ip_bgp' || pat.id === 'sh_bgp') return fmtBgpTable(st);
    if (pat.id === 'sh_ip_proto') return fmtIpProtocols(st);
    if (pat.id === 'sh_vlan') return fmtVlan(st);
    if (pat.id === 'sh_stp') return fmtStp(st, params[0]);
    if (pat.id === 'sh_eth') return fmtEtherChannel(st);
    if (pat.id === 'sh_standby') return fmtStandby(st);
    if (pat.id === 'sh_acl' || pat.id === 'sh_ip_acl') return fmtAcls(st, params[0]);
    if (pat.id === 'sh_nat') return fmtNat(st);
    if (pat.id === 'sh_vrf' || pat.id === 'sh_ip_vrf') return fmtVrf(st);
    if (pat.id === 'sh_cdp') return fmtCdp(this.net, this.id);
    if (pat.id === 'sh_rmap') return fmtRouteMap(st);
    if (pat.id === 'sh_pfx') return fmtPrefixList(st);
    if (pat.id === 'sh_dhcp') return st.model.dhcpPools.map((p) => `Pool ${p.name}:\n  ${p.lines.join('\n  ')}`).join('\n') || 'No DHCP pools configured.';
    if (pat.id === 'sh_ntp') return 'Clock is synchronized, stratum 2';
    return '';
  }

  // ---------------- CONFIG commands ----------------
  _applyConfig(res, silent) {
    const { pat, words, text } = res;
    const isNo = words[0] === 'no';
    const baseText = isNo ? words.slice(1).join(' ') : text;

    if (pat.id === 'exit') {
      if (this.mode === 'global') {
        this.mode = 'priv';
        this.ctx = null;
      } else {
        this.mode = 'global';
        this.ctx = this.config;
      }
      return '';
    }

    // ---- Global mode ----
    if (this.mode === 'global') {
      if (pat.id === 'hostname') {
        this.hostname = words[1];
        setLine(this.config, `hostname ${this.hostname}`, (t) => (t.startsWith('hostname ') ? 'hostname' : t));
        return '';
      }
      if (pat.id === 'interface') {
        const ifName = words[1];
        const sec = ensureChild(this.config, `interface ${ifName}`);
        this.mode = 'if';
        this.ctx = sec;
        return '';
      }
      if (pat.id === 'interface_range') {
        const ifs = expandIfRange(words.slice(2).join(' '));
        if (!ifs.length) return '% Invalid interface range';
        const secs = ifs.map((n) => ensureChild(this.config, `interface ${n}`));
        this.mode = 'if-range';
        this.ctx = secs;
        return '';
      }
      if (pat.id === 'no_interface') {
        removeLine(this.config, `interface ${words[2]}`);
        return '';
      }
      if (pat.enter) {
        if (isNo) {
          removeLine(this.config, baseText);
          return '';
        }
        const sec = ensureChild(this.config, text);
        this.mode = pat.enter;
        this.ctx = sec;
        return '';
      }
      if (pat.id === 'ip_routing') {
        removeLine(this.config, 'ip routing');
        removeLine(this.config, 'no ip routing');
        setLine(this.config, text);
        return '';
      }
      if (isNo) {
        removeLine(this.config, baseText);
        return '';
      }
      setLine(this.config, text, globalKey);
      return '';
    }

    // ---- Sub-modes (interface, router, vlan, route-map, acl, vrf, line, dhcp) ----
    const targets = Array.isArray(this.ctx) ? this.ctx : [this.ctx];
    for (const sec of targets) {
      if (!sec) continue;
      if (this.mode === 'if' || this.mode === 'if-range') {
        if (pat.id === 'shutdown') {
          removeLine(sec, 'shutdown');
          removeLine(sec, 'no shutdown');
          setLine(sec, isNo ? 'no shutdown' : 'shutdown');
        } else if (pat.id === 'no_ip_addr') {
          removeLine(sec, 'ip address');
        } else if (pat.id === 'no_sw') {
          removeLine(sec, 'switchport');
          removeLine(sec, 'no switchport');
          setLine(sec, isNo ? 'no switchport' : 'switchport');
        } else if (isNo) {
          removeLine(sec, baseText);
        } else {
          setLine(sec, text, ifLineKey);
        }
      } else {
        if (isNo) {
          if (pat.id === 'passive' && this.mode === 'ospf') {
            removeLine(sec, baseText);
            setLine(sec, text);
          } else if (pat.id === 'passive' && this.mode === 'eigrp') {
            removeLine(sec, baseText);
            setLine(sec, text);
          } else if (pat.id === 'no_auto' || pat.id === 'no_sync') {
            removeLine(sec, baseText);
            setLine(sec, text);
          } else {
            removeLine(sec, baseText);
          }
        } else {
          setLine(sec, text, subLineKey);
        }
      }
    }
    return '';
  }
}

function globalKey(t) {
  if (t.startsWith('spanning-tree mode ')) return 'stp-mode';
  if (t.startsWith('ip default-gateway ')) return 'ip-default-gw';
  if (t.startsWith('ip domain-name ')) return 'ip-domain-name';
  return t;
}

function ifLineKey(t) {
  if (t.startsWith('ip address ') && !t.endsWith('secondary')) return 'ip-address';
  if (t.startsWith('description ')) return 'description';
  if (t.startsWith('switchport mode ')) return 'sw-mode';
  if (t.startsWith('switchport access vlan ')) return 'sw-access';
  if (t.startsWith('switchport trunk native vlan ')) return 'sw-native';
  if (t.startsWith('switchport trunk encapsulation ')) return 'sw-encap';
  if (t.startsWith('encapsulation dot1Q ')) return 'dot1q';
  if (t.startsWith('vrf forwarding ') || t.startsWith('ip vrf forwarding ')) return 'vrf-fwd';
  if (t.startsWith('ip ospf network ')) return 'ospf-net';
  if (t.startsWith('ip ospf cost ')) return 'ospf-cost';
  if (t.startsWith('ip ospf priority ')) return 'ospf-prio';
  if (t.startsWith('ip ospf hello-interval ')) return 'ospf-hello';
  if (t.startsWith('ip ospf dead-interval ')) return 'ospf-dead';
  if (t.startsWith('bandwidth ')) return 'bw';
  if (t.startsWith('delay ')) return 'delay';
  if (t.startsWith('tunnel source ')) return 'tun-src';
  if (t.startsWith('tunnel destination ')) return 'tun-dst';
  if (t.startsWith('channel-group ')) return 'chan-grp';
  if (/^standby \d+ ip /.test(t)) return t.split(' ').slice(0, 3).join('-');
  if (/^standby \d+ priority /.test(t)) return t.split(' ').slice(0, 3).join('-');
  return t;
}

function subLineKey(t) {
  if (t.startsWith('router-id ')) return 'router-id';
  if (t.startsWith('eigrp router-id ')) return 'eigrp-router-id';
  if (t.startsWith('bgp router-id ')) return 'bgp-router-id';
  if (t.startsWith('auto-cost reference-bandwidth ')) return 'ospf-refbw';
  if (t.startsWith('metric weights ')) return 'eigrp-k';
  if (t.startsWith('name ')) return 'vlan-name';
  return t;
}

function expandIfRange(expr) {
  const out = [];
  for (const part of expr.split(',')) {
    const p = part.trim();
    const m = /^([a-zA-Z-]+\s*\d+\/)(\d+)\s*-\s*(\d+)$/.exec(p);
    if (m) {
      const base = m[1].replace(/\s+/g, '');
      const a = +m[2];
      const b = +m[3];
      for (let i = a; i <= b; i++) {
        const n = normalizeIf(base + i);
        if (n) out.push(n);
      }
    } else {
      const n = normalizeIf(p);
      if (n) out.push(n);
    }
  }
  return out;
}

function applyPipe(text, pipe) {
  const m = /^(include|inc|i|exclude|exc|e|begin|b|section|sec|s)\s+(.+)$/i.exec(pipe);
  if (!m) return text;
  const op = m[1][0].toLowerCase();
  let re;
  try {
    re = new RegExp(m[2], 'i');
  } catch {
    return text;
  }
  const lines = text.split('\n');
  if (op === 'i') return lines.filter((l) => re.test(l)).join('\n');
  if (op === 'e') return lines.filter((l) => !re.test(l)).join('\n');
  if (op === 'b') {
    const idx = lines.findIndex((l) => re.test(l));
    return idx >= 0 ? lines.slice(idx).join('\n') : '';
  }
  // section
  const out = [];
  let inSec = false;
  for (const l of lines) {
    if (!/^\s/.test(l)) inSec = re.test(l);
    if (inSec) out.push(l);
  }
  return out.join('\n');
}

// ---------------- Show formatters ----------------
function fmtIpIntBrief(st) {
  const lines = [pad('Interface', 24) + pad('IP-Address', 17) + pad('OK?', 5) + pad('Method', 8) + pad('Status', 22) + 'Protocol'];
  const names = [...st.model.interfaces.keys()].sort(compareIf);
  for (const n of names) {
    const iface = st.model.interfaces.get(n);
    const s = st.ifStatus.get(n) || 'down';
    const stCol = s === 'admin-down' ? 'administratively down' : s;
    const prCol = s === 'up' ? 'up' : 'down';
    lines.push(pad(n, 24) + pad(iface.ip || 'unassigned', 17) + pad('YES', 5) + pad(iface.ip ? 'manual' : 'unset', 8) + pad(stCol, 22) + prCol);
  }
  return lines.join('\n');
}

function fmtIntDetail(st, filterIf) {
  const names = filterIf ? [filterIf] : [...st.model.interfaces.keys()].sort(compareIf);
  const lines = [];
  for (const n of names) {
    const iface = st.model.interfaces.get(n);
    if (!iface) return `% Invalid interface ${n}`;
    const s = st.ifStatus.get(n) || 'down';
    lines.push(`${n} is ${s === 'admin-down' ? 'administratively down' : s}, line protocol is ${s === 'up' ? 'up' : 'down'}`);
    if (iface.description) lines.push(`  Description: ${iface.description}`);
    if (iface.ip) lines.push(`  Internet address is ${iface.ip}/${iface.len}`);
    if (iface.vrf !== 'default') lines.push(`  VPN Routing/Forwarding "${iface.vrf}"`);
    if (iface.switchport) lines.push(`  Switchport: ${iface.swMode === 'trunk' ? 'trunk' : `access (VLAN ${iface.accessVlan})`}`);
    lines.push(`  MTU 1500 bytes, BW ${iface.bandwidth} Kbit/sec, DLY ${iface.delay * 10} usec`);
  }
  return lines.join('\n');
}

function fmtTrunk(st) {
  if (!st.trunks.size) return 'No trunk ports active.';
  const lines = [pad('Port', 18) + pad('Mode', 10) + pad('Encapsulation', 15) + pad('Status', 12) + 'Native vlan'];
  for (const n of [...st.trunks].sort(compareIf)) {
    const iface = st.model.interfaces.get(n);
    lines.push(pad(shortIf(n), 18) + pad('on', 10) + pad('802.1q', 15) + pad('trunking', 12) + iface.nativeVlan);
  }
  lines.push('', pad('Port', 18) + 'Vlans allowed on trunk');
  for (const n of [...st.trunks].sort(compareIf)) {
    const iface = st.model.interfaces.get(n);
    const al = iface.allowedVlans ? [...iface.allowedVlans].sort((a, b) => a - b).join(',') : '1-4094';
    lines.push(pad(shortIf(n), 18) + al);
  }
  return lines.join('\n');
}

function fmtIpRoute(st, words) {
  const vrfIdx = words.indexOf('vrf');
  const vrf = vrfIdx >= 0 ? words[vrfIdx + 1] : 'default';
  const rib = st.ribs.get(vrf) || [];
  const filter = words.find((w) => ['ospf', 'eigrp', 'bgp', 'static', 'connected'].includes(w));
  const lines = [
    `Codes: L - local, C - connected, S - static, O - OSPF, IA - OSPF inter area`,
    `       E1/E2 - OSPF external, D - EIGRP, EX - EIGRP external, B - BGP, * - candidate default`,
    vrf !== 'default' ? `Routing Table: ${vrf}` : '',
    '',
  ];
  const filtered = rib.filter((r) => {
    if (!filter) return true;
    if (filter === 'connected') return r.code === 'C' || r.code === 'L';
    if (filter === 'static') return r.code.startsWith('S');
    if (filter === 'ospf') return r.code.startsWith('O');
    if (filter === 'eigrp') return r.code.startsWith('D');
    if (filter === 'bgp') return r.code === 'B';
    return true;
  });
  for (const r of filtered) {
    const pfx = `${r.net}/${r.len}`;
    if (r.code === 'C' || r.code === 'L') {
      lines.push(`${pad(r.code, 6)}${pfx} is directly connected, ${r.outIf}`);
    } else {
      const via = r.nexthop ? `via ${r.nexthop}` : `is directly connected`;
      const oif = r.outIf ? `, ${r.outIf}` : '';
      lines.push(`${pad(r.code, 6)}${pfx} [${r.ad}/${r.metric}] ${via}${oif}`);
    }
  }
  return lines.filter((x) => x !== null).join('\n');
}

function fmtOspfNei(st) {
  if (!st.ospfNeighbors.length) return 'No OSPF neighbors.';
  const lines = [pad('Neighbor ID', 16) + pad('Pri', 5) + pad('State', 14) + pad('Dead Time', 11) + pad('Address', 16) + 'Interface'];
  for (const n of st.ospfNeighbors) {
    lines.push(pad(n.routerId, 16) + pad('1', 5) + pad(n.state, 14) + pad('00:00:35', 11) + pad(n.peerIp, 16) + n.ifName);
  }
  return lines.join('\n');
}

function fmtOspfInt(st) {
  const lines = [pad('Interface', 20) + pad('PID', 6) + pad('Area', 8) + pad('IP Address/Mask', 20) + pad('Cost', 7) + 'State'];
  for (const proc of st.model.ospf) {
    for (const [n, iface] of st.model.interfaces) {
      if (!iface.ip || st.ifStatus.get(n) !== 'up') continue;
      const cost = iface.ospf?.cost ?? (n.startsWith('Loopback') ? 1 : Math.max(1, Math.floor((proc.refBw * 1000) / iface.bandwidth)));
      const area = iface.ospf?.area ?? proc.networks.find((nw) => nw)?.area;
      if (area !== undefined) lines.push(pad(shortIf(n), 20) + pad(proc.pid, 6) + pad(area, 8) + pad(`${iface.ip}/${iface.len}`, 20) + pad(cost, 7) + 'UP');
    }
  }
  return lines.join('\n');
}

function fmtOspfSummary(st) {
  if (!st.model.ospf.length) return 'OSPF is not configured.';
  return st.model.ospf.map((p) => `Routing Process "ospf ${p.pid}" with ID ${p._rid || st.ospfRid || '0.0.0.0'} (VRF ${p.vrf})\n  Reference bandwidth unit is ${p.refBw} mbps\n  Neighbors: ${st.ospfNeighbors.filter((n) => n.pid === p.pid).length}`).join('\n\n');
}

function fmtEigrpNei(st) {
  if (!st.eigrpNeighbors.length) return 'No EIGRP neighbors.';
  const lines = ['EIGRP-IPv4 Neighbors', pad('H', 4) + pad('Address', 17) + pad('Interface', 20) + pad('Hold', 6) + 'Uptime'];
  st.eigrpNeighbors.forEach((n, i) => {
    lines.push(pad(i, 4) + pad(n.peerIp, 17) + pad(shortIf(n.ifName), 20) + pad('12', 6) + '00:15:20');
  });
  return lines.join('\n');
}

function fmtEigrpTopo(st) {
  const rib = (st.ribs.get('default') || []).filter((r) => r.code.startsWith('D'));
  if (!rib.length) return 'EIGRP topology table is empty.';
  return rib.map((r) => `P ${r.net}/${r.len}, 1 successors, FD is ${r.metric}\n        via ${r.nexthop} (${r.metric}), ${r.outIf || ''}`).join('\n');
}

function fmtBgpSum(st) {
  if (!st.model.bgp) return '% BGP not active';
  const lines = [
    `BGP router identifier ${st.bgpRid}, local AS number ${st.model.bgp.as}`,
    '',
    pad('Neighbor', 17) + pad('V', 4) + pad('AS', 8) + pad('MsgRcvd', 9) + pad('MsgSent', 9) + pad('Up/Down', 10) + 'State/PfxRcd',
  ];
  for (const n of st.bgpNeighbors) {
    const col = n.state === 'Established' ? String(n.prefixes) : n.state;
    lines.push(pad(n.peerIp, 17) + pad('4', 4) + pad(n.remoteAs || '?', 8) + pad('12', 9) + pad('12', 9) + pad(n.state === 'Established' ? '00:12:04' : 'never', 10) + col);
  }
  return lines.join('\n');
}

function fmtBgpTable(st) {
  if (!st.model.bgp) return '% BGP not active';
  const lines = [
    `BGP table version is 10, local router ID is ${st.bgpRid}`,
    `Status codes: s suppressed, d damped, h history, * valid, > best, i - internal`,
    '',
    pad('   Network', 20) + pad('Next Hop', 17) + padL('Metric', 7) + ' ' + padL('LocPrf', 7) + ' ' + padL('Weight', 7) + ' Path',
  ];
  for (const p of st.bgpTable) {
    const flags = `${p.valid ? '*' : ' '}${p.best ? '>' : ' '}${p.fromIbgp ? 'i' : ' '}`;
    const path = [...p.asPath, p.origin].join(' ');
    lines.push(pad(`${flags}${p.net}/${p.len}`, 20) + pad(p.nexthop, 17) + padL(p.med, 7) + ' ' + padL(p.lp, 7) + ' ' + padL(p.weight, 7) + ' ' + path);
  }
  return lines.join('\n');
}

function fmtIpProtocols(st) {
  const out = [];
  for (const p of st.model.ospf) out.push(`Routing Protocol is "ospf ${p.pid}"\n  Router ID ${p._rid || st.ospfRid}\n  Distance: ${p.distance}`);
  for (const e of st.model.eigrp) out.push(`Routing Protocol is "eigrp ${e.as}"\n  K-values: ${e.kValues}\n  Variance: ${e.variance}\n  Distance: internal ${e.adInt} external ${e.adExt}`);
  if (st.model.bgp) out.push(`Routing Protocol is "bgp ${st.model.bgp.as}"\n  Router ID ${st.bgpRid}\n  Distance: external 20 internal 200 local 200`);
  return out.join('\n\n') || 'No dynamic routing protocols configured.';
}

function fmtVlan(st) {
  const lines = [pad('VLAN', 6) + pad('Name', 28) + pad('Status', 10) + 'Ports', '---- ---------------------------- --------- -------------------------------'];
  for (const v of [...st.model.vlans.values()].sort((a, b) => a.id - b.id)) {
    const ports = [];
    for (const [n, iface] of st.model.interfaces) {
      if (iface.switchport && !st.trunks.has(n) && iface.accessVlan === v.id) ports.push(shortIf(n));
    }
    lines.push(pad(v.id, 6) + pad(v.name, 28) + pad('active', 10) + ports.join(', '));
  }
  return lines.join('\n');
}

function fmtStp(st, vlanFilter) {
  if (!st.stp.size) return 'No spanning tree instances.';
  const lines = [];
  for (const [v, info] of [...st.stp.entries()].sort((a, b) => a[0] - b[0])) {
    if (vlanFilter && String(v) !== String(vlanFilter)) continue;
    lines.push(`VLAN${String(v).padStart(4, '0')}`);
    lines.push(`  Spanning tree enabled protocol ${st.model.stpMode}`);
    lines.push(`  Root ID    Priority    ${info.rootPrio}`);
    lines.push(`             Root Bridge ${info.rootId}${info.isRoot ? '  (This bridge is the root)' : ''}`);
    lines.push(`  Bridge ID  Priority    ${info.myPrio}`);
    lines.push('');
  }
  return lines.join('\n');
}

function fmtEtherChannel(st) {
  if (!st.portChannels.size) return 'No EtherChannels configured.';
  const lines = ['Flags:  P - bundled in port-channel, D - down, SU - Layer2 in use', pad('Group', 7) + pad('Port-channel', 15) + pad('Protocol', 10) + 'Ports'];
  for (const [g, info] of st.portChannels) {
    const flag = info.up ? 'SU' : 'SD';
    const ports = info.members.map((m) => `${shortIf(m.name)}(${m.bundled ? 'P' : 'D'})`).join(' ');
    lines.push(pad(g, 7) + pad(`Po${g}(${flag})`, 15) + pad(info.proto, 10) + ports);
  }
  return lines.join('\n');
}

function fmtStandby(st) {
  if (!st.hsrp.size) return 'No HSRP groups configured.';
  const lines = [pad('Interface', 16) + pad('Grp', 5) + pad('Pri', 5) + pad('State', 10) + pad('Active', 16) + 'Virtual IP'];
  for (const h of st.hsrp.values()) {
    lines.push(pad(shortIf(h.ifName), 16) + pad(h.group, 5) + pad(h.priority, 5) + pad(h.state, 10) + pad(h.state === 'Active' ? 'local' : h.activeIp || 'unknown', 16) + (h.ip || 'none'));
  }
  return lines.join('\n');
}

function fmtAcls(st, name) {
  if (!st.model.acls.size) return 'No access lists configured.';
  const lines = [];
  for (const [k, arr] of st.model.acls) {
    if (name && k !== name) continue;
    lines.push(`IP access list ${k}`);
    arr.forEach((e, i) => lines.push(`    ${(i + 1) * 10} ${e.raw}`));
  }
  return lines.join('\n');
}

function fmtNat(st) {
  if (!st.model.nat.rules.length) return 'No NAT rules configured.';
  return `NAT Inside interfaces: ${[...st.model.nat.insideIfs].join(', ') || 'none'}\nNAT Outside interfaces: ${[...st.model.nat.outsideIfs].join(', ') || 'none'}\nRules:\n  ${st.model.nat.rules.join('\n  ')}`;
}

function fmtVrf(st) {
  const lines = [pad('Name', 20) + 'Interfaces'];
  for (const v of st.model.vrfs) {
    if (v === 'default') continue;
    const ifs = [...st.model.interfaces.values()].filter((i) => i.vrf === v).map((i) => shortIf(i.name));
    lines.push(pad(v, 20) + (ifs.join(', ') || '(none)'));
  }
  return lines.length > 1 ? lines.join('\n') : 'No VRFs configured.';
}

function fmtCdp(net, devId) {
  const lines = [pad('Device ID', 16) + pad('Local Intrfce', 18) + pad('Holdtme', 9) + 'Port ID'];
  for (const l of net.topology.links) {
    if (l.a === devId) lines.push(pad(l.b, 16) + pad(shortIf(l.ai), 18) + pad('160', 9) + shortIf(l.bi));
    else if (l.b === devId) lines.push(pad(l.a, 16) + pad(shortIf(l.bi), 18) + pad('160', 9) + shortIf(l.ai));
  }
  return lines.join('\n');
}

function fmtRouteMap(st) {
  if (!st.model.routeMaps.size) return 'No route-maps configured.';
  const out = [];
  for (const [name, list] of st.model.routeMaps) {
    for (const e of list) {
      out.push(`route-map ${name}, ${e.action}, sequence ${e.seq}`);
      if (e.matches.length) out.push(`  Match clauses: ${e.matches.map((m) => `${m.type} ${m.name ?? m.value}`).join(', ')}`);
      if (e.sets.length) out.push(`  Set clauses: ${e.sets.map((s) => `${s.type} ${s.value ?? s.ases?.join(' ')}`).join(', ')}`);
    }
  }
  return out.join('\n');
}

function fmtPrefixList(st) {
  if (!st.model.prefixLists.size) return 'No prefix-lists configured.';
  const out = [];
  for (const [name, list] of st.model.prefixLists) {
    out.push(`ip prefix-list ${name}: ${list.length} entries`);
    for (const e of list) {
      out.push(`   seq ${e.seq} ${e.action} ${e.ip}/${e.len}${e.ge ? ' ge ' + e.ge : ''}${e.le ? ' le ' + e.le : ''}`);
    }
  }
  return out.join('\n');
}
