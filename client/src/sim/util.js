// IPv4 helpers + interface name normalisation (pure JS, no deps)

export function isIp(s) {
  if (typeof s !== 'string') return false;
  const p = s.split('.');
  if (p.length !== 4) return false;
  return p.every((x) => /^\d{1,3}$/.test(x) && +x <= 255);
}

export function ipToInt(s) {
  const p = s.split('.').map(Number);
  return (((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3]) >>> 0;
}

export function intToIp(n) {
  n >>>= 0;
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

export function lenToMaskInt(len) {
  return len === 0 ? 0 : (0xffffffff << (32 - len)) >>> 0;
}

export function lenToMask(len) {
  return intToIp(lenToMaskInt(len));
}

export function maskToLen(mask) {
  let m = ipToInt(mask);
  let len = 0;
  while (m & 0x80000000) {
    len++;
    m = (m << 1) >>> 0;
  }
  return len;
}

export function isValidMask(mask) {
  if (!isIp(mask)) return false;
  const m = ipToInt(mask);
  const inv = ~m >>> 0;
  return ((inv + 1) & inv) === 0;
}

export function networkOf(ip, len) {
  return intToIp(ipToInt(ip) & lenToMaskInt(len));
}

export function prefixStr(ip, len) {
  return `${networkOf(ip, len)}/${len}`;
}

export function parsePrefix(p) {
  const [ip, l] = p.split('/');
  const len = l === undefined ? 32 : +l;
  return { ip: networkOf(ip, len), len, net: ipToInt(ip) & lenToMaskInt(len) };
}

export function inSubnet(ip, netIp, len) {
  const m = lenToMaskInt(len);
  return ((ipToInt(ip) & m) >>> 0) === ((ipToInt(netIp) & m) >>> 0);
}

// wildcard match (ACL / network statements)
export function wildcardMatch(ip, base, wildcard) {
  const w = ipToInt(wildcard);
  return ((ipToInt(ip) & ~w) >>> 0) === ((ipToInt(base) & ~w) >>> 0);
}

export function classfulLen(ip) {
  const f = +ip.split('.')[0];
  if (f < 128) return 8;
  if (f < 192) return 16;
  return 24;
}

// ---------- interface names ----------
const IF_TYPES = [
  ['GigabitEthernet', ['gigabitethernet', 'gi', 'g', 'gig']],
  ['FastEthernet', ['fastethernet', 'fa', 'f']],
  ['TenGigabitEthernet', ['tengigabitethernet', 'te', 'ten']],
  ['Ethernet', ['ethernet', 'eth', 'e']],
  ['Loopback', ['loopback', 'lo', 'loop']],
  ['Tunnel', ['tunnel', 'tu', 'tun']],
  ['Vlan', ['vlan', 'vl']],
  ['Port-channel', ['port-channel', 'po', 'port']],
  ['Serial', ['serial', 's', 'se']],
  ['Null', ['null', 'nu']],
];

export function normalizeIf(raw) {
  if (!raw) return null;
  const m = /^([a-zA-Z-]+)\s*([\d/.:]+)$/.exec(raw.trim());
  if (!m) return null;
  const t = m[1].toLowerCase();
  for (const [full, abbrs] of IF_TYPES) {
    const fl = full.toLowerCase();
    if (abbrs.includes(t) || (t.length >= 2 && fl.startsWith(t))) {
      return full + m[2];
    }
  }
  return null;
}

export function shortIf(name) {
  return name
    .replace('GigabitEthernet', 'Gi')
    .replace('FastEthernet', 'Fa')
    .replace('TenGigabitEthernet', 'Te')
    .replace('Ethernet', 'Et')
    .replace('Loopback', 'Lo')
    .replace('Tunnel', 'Tu')
    .replace('Port-channel', 'Po')
    .replace('Vlan', 'Vl')
    .replace('Serial', 'Se');
}

export function ifSortKey(name) {
  const order = ['GigabitEthernet', 'FastEthernet', 'TenGigabitEthernet', 'Ethernet', 'Serial', 'Port-channel', 'Loopback', 'Tunnel', 'Vlan'];
  const t = order.findIndex((o) => name.startsWith(o));
  const nums = (name.match(/[\d]+/g) || []).map(Number);
  return [t < 0 ? 99 : t, ...nums];
}

export function compareIf(a, b) {
  const ka = ifSortKey(a);
  const kb = ifSortKey(b);
  for (let i = 0; i < Math.max(ka.length, kb.length); i++) {
    const x = ka[i] ?? -1;
    const y = kb[i] ?? -1;
    if (x !== y) return x - y;
  }
  return 0;
}

// parse vlan lists like "10,20-25"
export function parseVlanList(s) {
  const out = new Set();
  if (!s) return out;
  for (const part of String(s).split(',')) {
    const [a, b] = part.split('-').map((x) => parseInt(x, 10));
    if (Number.isNaN(a)) continue;
    if (b === undefined || Number.isNaN(b)) out.add(a);
    else for (let i = a; i <= b; i++) out.add(i);
  }
  return out;
}

export function pad(s, n) {
  s = String(s);
  return s.length >= n ? s + ' ' : s + ' '.repeat(n - s.length);
}

export function padL(s, n) {
  s = String(s);
  return s.length >= n ? s : ' '.repeat(n - s.length) + s;
}
