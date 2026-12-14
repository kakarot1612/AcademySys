// Control-plane & data-plane simulation: L2 (VLAN/Trunk/STP/EtherChannel),
// HSRP, L3 (Connected/Static/OSPF/EIGRP/BGP/Redistribution/VRF/GRE), ACL & Ping.
import {
  classfulLen,
  compareIf,
  inSubnet,
  intToIp,
  ipToInt,
  isIp,
  lenToMask,
  maskToLen,
  networkOf,
  normalizeIf,
  parsePrefix,
  parseVlanList,
  prefixStr,
  wildcardMatch,
} from './util.js';

function normArea(a) {
  if (isIp(a)) return String(ipToInt(a));
  return String(parseInt(a, 10) || 0);
}

// ---------------- 1. Parse running config tree into structured model ----------------
export function parseDeviceConfig(dev) {
  const root = dev.config;
  const m = {
    id: dev.id,
    type: dev.type,
    hostname: dev.hostname,
    ipRouting: dev.type !== 'pc',
    defaultGateway: null,
    interfaces: new Map(), // name -> obj
    vlans: new Map([[1, { id: 1, name: 'default', active: true }]]),
    stpMode: 'rapid-pvst',
    stpPriority: new Map(), // vlan -> priority
    vrfs: new Set(['default']),
    staticRoutes: [], // { vrf, net, len, nexthop, outIf, ad }
    ospf: [], // { pid, vrf, routerId, refBw, networks:[], passives:Set, passiveDefault, stubAreas:Map, ranges:[], defOrig, redist:[] }
    eigrp: [], // { as, vrf, routerId, networks:[], passives:Set, passiveDefault, kValues, stub, variance, redist:[] }
    bgp: null, // { as, routerId, defaultLp, networks:[], neighbors:Map, peerGroups:Map, redist:[] }
    prefixLists: new Map(), // name -> [{ seq, action, ip, len, ge, le }]
    routeMaps: new Map(), // name -> [{ seq, action, matches:[], sets:[] }]
    acls: new Map(), // name -> [{ action, proto, src, dst, raw }]
    nat: { insideIfs: new Set(), outsideIfs: new Set(), rules: [] },
    dhcpPools: [],
  };

  // Seed physical interfaces from topology links
  for (const ifName of dev.physicalIfs) {
    m.interfaces.set(ifName, defaultIf(ifName, dev.type));
  }

  function getIf(name) {
    if (!m.interfaces.has(name)) m.interfaces.set(name, defaultIf(name, dev.type));
    return m.interfaces.get(name);
  }

  for (const c of root.children) {
    const t = c.text;
    if (t === 'no ip routing') m.ipRouting = false;
    else if (t === 'ip routing') m.ipRouting = true;
    else if (t.startsWith('ip default-gateway ')) m.defaultGateway = t.split(/\s+/)[2];
    else if (t.startsWith('vrf definition ') || t.startsWith('ip vrf ')) {
      const name = t.split(/\s+/).pop();
      m.vrfs.add(name);
    } else if (t.startsWith('vlan ')) {
      const ids = parseVlanList(t.slice(5).trim());
      let vname = null;
      for (const ch of c.children) {
        if (ch.text.startsWith('name ')) vname = ch.text.slice(5).trim();
      }
      for (const id of ids) {
        m.vlans.set(id, { id, name: vname || `VLAN${String(id).padStart(4, '0')}`, active: true });
      }
    } else if (t.startsWith('spanning-tree mode ')) {
      m.stpMode = t.split(/\s+/)[2];
    } else if (t.startsWith('spanning-tree vlan ')) {
      const parts = t.split(/\s+/);
      const ids = parseVlanList(parts[2]);
      if (parts[3] === 'priority') {
        const prio = parseInt(parts[4], 10);
        for (const id of ids) m.stpPriority.set(id, prio);
      } else if (parts[3] === 'root') {
        const prio = parts[4] === 'primary' ? 24576 : 28672;
        for (const id of ids) m.stpPriority.set(id, prio);
      }
    } else if (t.startsWith('ip route ')) {
      parseStaticRoute(t, m.staticRoutes);
    } else if (t.startsWith('ip prefix-list ')) {
      parsePrefixList(t, m.prefixLists);
    } else if (t.startsWith('route-map ')) {
      parseRouteMap(c, m.routeMaps);
    } else if (t.startsWith('ip access-list ')) {
      const parts = t.split(/\s+/);
      const kind = parts[2];
      const name = parts[3];
      const entries = [];
      for (const ch of c.children) {
        const e = parseAclLine(ch.text, kind === 'extended');
        if (e) entries.push(e);
      }
      m.acls.set(name, entries);
    } else if (t.startsWith('access-list ')) {
      const parts = t.split(/\s+/);
      const num = parts[1];
      const ext = +num >= 100;
      const e = parseAclLine(parts.slice(2).join(' '), ext);
      if (e) {
        if (!m.acls.has(num)) m.acls.set(num, []);
        m.acls.get(num).push(e);
      }
    } else if (t.startsWith('ip nat ')) {
      m.nat.rules.push(t);
    } else if (t.startsWith('ip dhcp pool ')) {
      m.dhcpPools.push({ name: t.slice(13).trim(), lines: c.children.map((x) => x.text) });
    } else if (t.startsWith('interface ')) {
      const name = normalizeIf(t.slice(10).trim()) || t.slice(10).trim();
      const iface = getIf(name);
      parseInterface(c, iface, m);
    } else if (t.startsWith('router ospf ')) {
      m.ospf.push(parseOspf(c));
    } else if (t.startsWith('router eigrp ')) {
      m.eigrp.push(parseEigrp(c));
    } else if (t.startsWith('router bgp ')) {
      m.bgp = parseBgp(c);
    }
  }

  return m;
}

function defaultIf(name, devType) {
  const isLo = name.startsWith('Loopback');
  const isVlan = name.startsWith('Vlan');
  const isPo = name.startsWith('Port-channel');
  const isTu = name.startsWith('Tunnel');
  const isSub = name.includes('.');
  const isSwitchPort = devType === 'switch' && !isLo && !isVlan && !isTu && !isSub;
  return {
    name,
    adminDown: !isLo && !isVlan && !isPo && !isSub && devType !== 'switch', // routers default shutdown on Gi; switches default no shut
    description: '',
    ip: null,
    mask: null,
    len: null,
    vrf: 'default',
    bandwidth: isLo ? 8000000 : isTu ? 100 : 1000000, // kbps (1 Gbps)
    delay: isLo ? 5000 : isTu ? 50000 : 10, // tens of usec
    dot1q: isSub ? parseInt(name.split('.')[1], 10) : null,
    switchport: isSwitchPort,
    swMode: isSwitchPort ? 'access' : null,
    accessVlan: 1,
    nativeVlan: 1,
    allowedVlans: null, // null = all
    channelGroup: null,
    channelMode: null,
    ospf: null, // { pid, area, network, cost, priority, hello, dead, auth }
    hsrp: new Map(), // group -> { ip, priority, preempt, version }
    aclIn: null,
    aclOut: null,
    nat: null,
    tunnel: null, // { source, dest, mode }
    eigrpSummaries: [],
    splitHorizon: true,
    portfast: false,
    bpduguard: false,
    rootguard: false,
  };
}

function parseInterface(c, iface, m) {
  for (const ch of c.children) {
    const t = ch.text;
    const p = t.split(/\s+/);
    if (t === 'shutdown') iface.adminDown = true;
    else if (t === 'no shutdown') iface.adminDown = false;
    else if (t.startsWith('description ')) iface.description = t.slice(12);
    else if (t.startsWith('ip address ') && isIp(p[2]) && isIp(p[3])) {
      iface.ip = p[2];
      iface.mask = p[3];
      iface.len = maskToLen(p[3]);
    } else if (t.startsWith('vrf forwarding ') || t.startsWith('ip vrf forwarding ')) {
      iface.vrf = p[p.length - 1];
      m.vrfs.add(iface.vrf);
    } else if (t.startsWith('encapsulation dot1Q ')) {
      iface.dot1q = parseInt(p[2], 10);
    } else if (t === 'no switchport') {
      iface.switchport = false;
      iface.swMode = null;
    } else if (t === 'switchport') {
      iface.switchport = true;
    } else if (t.startsWith('switchport mode ')) {
      iface.switchport = true;
      iface.swMode = p[2];
    } else if (t.startsWith('switchport access vlan ')) {
      iface.accessVlan = parseInt(p[3], 10);
      if (!m.vlans.has(iface.accessVlan)) m.vlans.set(iface.accessVlan, { id: iface.accessVlan, name: `VLAN${String(iface.accessVlan).padStart(4, '0')}`, active: true });
    } else if (t.startsWith('switchport trunk native vlan ')) {
      iface.nativeVlan = parseInt(p[4], 10);
    } else if (t.startsWith('switchport trunk allowed vlan ')) {
      const rest = p.slice(4);
      if (rest[0] === 'all') iface.allowedVlans = null;
      else if (rest[0] === 'none') iface.allowedVlans = new Set();
      else if (rest[0] === 'add') {
        const cur = iface.allowedVlans ? new Set(iface.allowedVlans) : new Set();
        for (const v of parseVlanList(rest[1])) cur.add(v);
        iface.allowedVlans = cur;
      } else if (rest[0] === 'remove') {
        const cur = iface.allowedVlans ? new Set(iface.allowedVlans) : new Set([...Array(4094).keys()].map((x) => x + 1));
        for (const v of parseVlanList(rest[1])) cur.delete(v);
        iface.allowedVlans = cur;
      } else {
        iface.allowedVlans = parseVlanList(rest[0]);
      }
    } else if (t.startsWith('channel-group ')) {
      iface.channelGroup = parseInt(p[1], 10);
      iface.channelMode = p[3];
    } else if (t.startsWith('bandwidth ')) {
      iface.bandwidth = parseInt(p[1], 10);
    } else if (t.startsWith('delay ')) {
      iface.delay = parseInt(p[1], 10);
    } else if (t.startsWith('ip ospf ')) {
      if (!iface.ospf) iface.ospf = {};
      if (p[3] === 'area') {
        iface.ospf.pid = parseInt(p[2], 10);
        iface.ospf.area = normArea(p[4]);
      } else if (p[2] === 'network') iface.ospf.network = p[3];
      else if (p[2] === 'cost') iface.ospf.cost = parseInt(p[3], 10);
      else if (p[2] === 'priority') iface.ospf.priority = parseInt(p[3], 10);
      else if (p[2] === 'hello-interval') iface.ospf.hello = parseInt(p[3], 10);
      else if (p[2] === 'dead-interval') iface.ospf.dead = parseInt(p[3], 10);
      else if (p[2] === 'authentication') iface.ospf.auth = p[3] || 'simple';
      else if (p[2] === 'message-digest-key') iface.ospf.md5Key = p[5];
    } else if (t.startsWith('standby ')) {
      if (p[1] === 'version') {
        iface.hsrpVersion = parseInt(p[2], 10);
      } else {
        const grp = parseInt(p[1], 10);
        if (!iface.hsrp.has(grp)) iface.hsrp.set(grp, { group: grp, ip: null, priority: 100, preempt: false });
        const h = iface.hsrp.get(grp);
        if (p[2] === 'ip') h.ip = p[3];
        else if (p[2] === 'priority') h.priority = parseInt(p[3], 10);
        else if (p[2] === 'preempt') h.preempt = true;
      }
    } else if (t.startsWith('ip access-group ')) {
      if (p[3] === 'in') iface.aclIn = p[2];
      else if (p[3] === 'out') iface.aclOut = p[2];
    } else if (t === 'ip nat inside') {
      iface.nat = 'inside';
      m.nat.insideIfs.add(iface.name);
    } else if (t === 'ip nat outside') {
      iface.nat = 'outside';
      m.nat.outsideIfs.add(iface.name);
    } else if (t.startsWith('tunnel ')) {
      if (!iface.tunnel) iface.tunnel = { source: null, dest: null, mode: 'gre ip' };
      if (p[1] === 'source') iface.tunnel.source = p[2];
      else if (p[1] === 'destination') iface.tunnel.dest = p[2];
      else if (p[1] === 'mode') iface.tunnel.mode = p.slice(2).join(' ');
    } else if (t.startsWith('ip summary-address eigrp ')) {
      iface.eigrpSummaries.push({ as: parseInt(p[3], 10), net: networkOf(p[4], maskToLen(p[5])), len: maskToLen(p[5]) });
    } else if (t.startsWith('no ip split-horizon')) {
      iface.splitHorizon = false;
    } else if (t.startsWith('spanning-tree portfast')) iface.portfast = true;
    else if (t === 'spanning-tree bpduguard enable') iface.bpduguard = true;
    else if (t === 'spanning-tree guard root') iface.rootguard = true;
  }
}

function parseStaticRoute(t, list) {
  const p = t.split(/\s+/);
  let idx = 2;
  let vrf = 'default';
  if (p[idx] === 'vrf') {
    vrf = p[idx + 1];
    idx += 2;
  }
  const dest = p[idx];
  const mask = p[idx + 1];
  const target = p[idx + 2];
  if (!isIp(dest) || !isIp(mask) || !target) return;
  const len = maskToLen(mask);
  let nexthop = null;
  let outIf = null;
  let ad = 1;
  if (isIp(target)) {
    nexthop = target;
    idx += 3;
  } else {
    outIf = normalizeIf(target) || target;
    idx += 3;
    if (p[idx] && isIp(p[idx])) {
      nexthop = p[idx];
      idx++;
    }
  }
  if (p[idx] && /^\d+$/.test(p[idx])) ad = parseInt(p[idx], 10);
  list.push({ vrf, net: networkOf(dest, len), len, nexthop, outIf, ad });
}

function parseOspf(c) {
  const p = c.text.split(/\s+/);
  const pid = parseInt(p[2], 10);
  const vrf = p[3] === 'vrf' ? p[4] : 'default';
  const o = {
    pid,
    vrf,
    routerId: null,
    refBw: 100, // Mbps
    networks: [],
    passives: new Set(),
    noPassives: new Set(),
    passiveDefault: false,
    stubAreas: new Map(), // area -> { type: 'stub'|'nssa', noSummary: bool }
    ranges: [],
    defOrig: null,
    redist: [],
    distance: 110,
  };
  for (const ch of c.children) {
    const t = ch.text;
    const w = t.split(/\s+/);
    if (t.startsWith('router-id ')) o.routerId = w[1];
    else if (t.startsWith('auto-cost reference-bandwidth ')) o.refBw = parseInt(w[2], 10);
    else if (t.startsWith('network ')) o.networks.push({ net: w[1], wild: w[2], area: normArea(w[4]) });
    else if (t === 'passive-interface default') o.passiveDefault = true;
    else if (t.startsWith('passive-interface ')) o.passives.add(normalizeIf(w[1]) || w[1]);
    else if (t.startsWith('no passive-interface ')) o.noPassives.add(normalizeIf(w[2]) || w[2]);
    else if (t.startsWith('area ')) {
      const area = normArea(w[1]);
      if (w[2] === 'stub') o.stubAreas.set(area, { type: 'stub', noSummary: w.includes('no-summary') });
      else if (w[2] === 'nssa') o.stubAreas.set(area, { type: 'nssa', noSummary: w.includes('no-summary') });
      else if (w[2] === 'range') o.ranges.push({ area, net: networkOf(w[3], maskToLen(w[4])), len: maskToLen(w[4]), notAdvertise: w.includes('not-advertise') });
    } else if (t.startsWith('default-information originate')) {
      o.defOrig = { always: w.includes('always'), metric: 1, metricType: 2 };
    } else if (t.startsWith('redistribute ')) {
      o.redist.push(parseRedist(w));
    } else if (t.startsWith('distance ')) {
      o.distance = parseInt(w[1], 10);
    }
  }
  return o;
}

function parseEigrp(c) {
  const p = c.text.split(/\s+/);
  const as = /^\d+$/.test(p[2]) ? parseInt(p[2], 10) : p[2];
  const e = {
    as,
    vrf: 'default',
    routerId: null,
    networks: [],
    passives: new Set(),
    noPassives: new Set(),
    passiveDefault: false,
    kValues: '0 1 0 1 0 0',
    stub: false,
    variance: 1,
    redist: [],
    defaultMetric: null,
    adInt: 90,
    adExt: 170,
  };
  for (const ch of c.children) {
    const t = ch.text;
    const w = t.split(/\s+/);
    if (t.startsWith('eigrp router-id ')) e.routerId = w[2];
    else if (t.startsWith('network ')) {
      const wild = w[2] || lenToWildcard(classfulLen(w[1]));
      e.networks.push({ net: w[1], wild });
    } else if (t === 'passive-interface default') e.passiveDefault = true;
    else if (t.startsWith('passive-interface ')) e.passives.add(normalizeIf(w[1]) || w[1]);
    else if (t.startsWith('no passive-interface ')) e.noPassives.add(normalizeIf(w[2]) || w[2]);
    else if (t.startsWith('metric weights ')) e.kValues = w.slice(2).join(' ');
    else if (t.startsWith('eigrp stub')) e.stub = true;
    else if (t.startsWith('variance ')) e.variance = parseInt(w[1], 10);
    else if (t.startsWith('redistribute ')) e.redist.push(parseRedist(w));
    else if (t.startsWith('default-metric ')) e.defaultMetric = w.slice(1).map(Number);
    else if (t.startsWith('distance eigrp ')) {
      e.adInt = parseInt(w[2], 10);
      e.adExt = parseInt(w[3], 10);
    }
  }
  return e;
}

function parseRedist(w) {
  const proto = w[1]; // connected | static | ospf | eigrp | bgp
  const id = ['ospf', 'eigrp', 'bgp'].includes(proto) ? w[2] : null;
  const rmapIdx = w.indexOf('route-map');
  const mIdx = w.indexOf('metric');
  const mtIdx = w.indexOf('metric-type');
  const tagIdx = w.indexOf('tag');
  return {
    proto,
    id,
    subnets: w.includes('subnets'),
    routeMap: rmapIdx >= 0 ? w[rmapIdx + 1] : null,
    metric: mIdx >= 0 ? parseInt(w[mIdx + 1], 10) : null,
    metricType: mtIdx >= 0 ? parseInt(w[mtIdx + 1], 10) : 2,
    tag: tagIdx >= 0 ? parseInt(w[tagIdx + 1], 10) : 0,
  };
}

function parseBgp(c) {
  const as = parseInt(c.text.split(/\s+/)[2], 10);
  const b = {
    as,
    routerId: null,
    defaultLp: 100,
    networks: [],
    neighbors: new Map(), // ip -> { ip, remoteAs, updateSource, multihop, nextHopSelf, rrc, rmapIn, rmapOut, pfxIn, pfxOut, weight, defOrig, shutdown, peerGroup }
    peerGroups: new Map(),
    redist: [],
  };
  function getTarget(key) {
    if (isIp(key)) {
      if (!b.neighbors.has(key)) b.neighbors.set(key, { ip: key });
      return b.neighbors.get(key);
    }
    if (!b.peerGroups.has(key)) b.peerGroups.set(key, { name: key });
    return b.peerGroups.get(key);
  }
  for (const ch of c.children) {
    const t = ch.text;
    const w = t.split(/\s+/);
    if (t.startsWith('bgp router-id ')) b.routerId = w[2];
    else if (t.startsWith('bgp default local-preference ')) b.defaultLp = parseInt(w[3], 10);
    else if (t.startsWith('network ')) {
      const mIdx = w.indexOf('mask');
      const len = mIdx >= 0 ? maskToLen(w[mIdx + 1]) : classfulLen(w[1]);
      const rmIdx = w.indexOf('route-map');
      b.networks.push({ net: networkOf(w[1], len), len, routeMap: rmIdx >= 0 ? w[rmIdx + 1] : null });
    } else if (t.startsWith('redistribute ')) {
      b.redist.push(parseRedist(w));
    } else if (t.startsWith('neighbor ')) {
      const key = w[1];
      if (w[2] === 'peer-group' && !w[3]) {
        getTarget(key);
        continue;
      }
      const n = getTarget(key);
      if (w[2] === 'remote-as') n.remoteAs = parseInt(w[3], 10);
      else if (w[2] === 'update-source') n.updateSource = normalizeIf(w[3]) || w[3];
      else if (w[2] === 'ebgp-multihop') n.multihop = parseInt(w[3] || '255', 10);
      else if (w[2] === 'next-hop-self') n.nextHopSelf = true;
      else if (w[2] === 'route-reflector-client') n.rrc = true;
      else if (w[2] === 'route-map') {
        if (w[4] === 'in') n.rmapIn = w[3];
        else if (w[4] === 'out') n.rmapOut = w[3];
      } else if (w[2] === 'prefix-list') {
        if (w[4] === 'in') n.pfxIn = w[3];
        else if (w[4] === 'out') n.pfxOut = w[3];
      } else if (w[2] === 'weight') n.weight = parseInt(w[3], 10);
      else if (w[2] === 'default-originate') n.defOrig = true;
      else if (w[2] === 'shutdown') n.shutdown = true;
      else if (w[2] === 'peer-group' && w[3]) n.peerGroup = w[3];
    }
  }
  // inherit peer-group attributes
  for (const n of b.neighbors.values()) {
    if (n.peerGroup && b.peerGroups.has(n.peerGroup)) {
      const pg = b.peerGroups.get(n.peerGroup);
      for (const [k, v] of Object.entries(pg)) {
        if (k !== 'name' && n[k] === undefined) n[k] = v;
      }
    }
  }
  return b;
}

function parsePrefixList(t, map) {
  const w = t.split(/\s+/);
  const name = w[2];
  let idx = 3;
  let seq = (map.get(name)?.length || 0) * 5 + 5;
  if (w[idx] === 'seq') {
    seq = parseInt(w[idx + 1], 10);
    idx += 2;
  }
  const action = w[idx];
  const pfx = w[idx + 1];
  if (!pfx || !pfx.includes('/')) return;
  const { ip, len } = parsePrefix(pfx);
  let ge = null;
  let le = null;
  const gIdx = w.indexOf('ge');
  if (gIdx >= 0) ge = parseInt(w[gIdx + 1], 10);
  const lIdx = w.indexOf('le');
  if (lIdx >= 0) le = parseInt(w[lIdx + 1], 10);
  if (!map.has(name)) map.set(name, []);
  map.get(name).push({ seq, action, ip, len, ge, le });
  map.get(name).sort((a, b) => a.seq - b.seq);
}

function parseRouteMap(c, map) {
  const w = c.text.split(/\s+/);
  const name = w[1];
  const action = w[2] || 'permit';
  const seq = parseInt(w[3] || '10', 10);
  const entry = { seq, action, matches: [], sets: [] };
  for (const ch of c.children) {
    const t = ch.text;
    const p = t.split(/\s+/);
    if (t.startsWith('match ip address prefix-list ')) entry.matches.push({ type: 'pfx', name: p[4] });
    else if (t.startsWith('match ip address ')) entry.matches.push({ type: 'acl', name: p[3] });
    else if (t.startsWith('match tag ')) entry.matches.push({ type: 'tag', value: parseInt(p[2], 10) });
    else if (t.startsWith('set local-preference ')) entry.sets.push({ type: 'lp', value: parseInt(p[2], 10) });
    else if (t.startsWith('set metric ')) entry.sets.push({ type: 'med', value: parseInt(p[2], 10) });
    else if (t.startsWith('set weight ')) entry.sets.push({ type: 'weight', value: parseInt(p[2], 10) });
    else if (t.startsWith('set as-path prepend ')) entry.sets.push({ type: 'prepend', ases: p.slice(3).map(Number) });
    else if (t.startsWith('set tag ')) entry.sets.push({ type: 'tag', value: parseInt(p[2], 10) });
    else if (t.startsWith('set metric-type ')) entry.sets.push({ type: 'mtype', value: p[2] === 'type-1' ? 1 : 2 });
    else if (t.startsWith('set ip next-hop ')) entry.sets.push({ type: 'nh', value: p[3] });
  }
  if (!map.has(name)) map.set(name, []);
  const arr = map.get(name).filter((x) => x.seq !== seq);
  arr.push(entry);
  arr.sort((a, b) => a.seq - b.seq);
  map.set(name, arr);
}

function parseAclLine(line, extended) {
  const w = line.trim().split(/\s+/);
  let idx = 0;
  if (/^\d+$/.test(w[0])) idx = 1;
  const action = w[idx];
  if (action !== 'permit' && action !== 'deny') return null;
  idx++;
  let proto = 'ip';
  if (extended) {
    proto = w[idx] || 'ip';
    idx++;
  }
  const parseAddr = () => {
    if (w[idx] === 'any') {
      idx++;
      return { any: true };
    }
    if (w[idx] === 'host' && isIp(w[idx + 1])) {
      const ip = w[idx + 1];
      idx += 2;
      return { ip, wild: '0.0.0.0' };
    }
    if (isIp(w[idx])) {
      const ip = w[idx];
      if (isIp(w[idx + 1])) {
        const wild = w[idx + 1];
        idx += 2;
        return { ip, wild };
      }
      idx++;
      return { ip, wild: '0.0.0.0' };
    }
    return { any: true };
  };
  const src = parseAddr();
  const dst = extended ? parseAddr() : { any: true };
  return { action, proto, src, dst, raw: line.trim() };
}

function lenToWildcard(len) {
  const m = len === 0 ? 0 : (0xffffffff << (32 - len)) >>> 0;
  return intToIp(~m >>> 0);
}

// ---------------- Policy helpers (prefix-list, ACL, route-map) ----------------
export function matchPrefixList(model, name, net, len) {
  const entries = model.prefixLists.get(name);
  if (!entries) return true;
  for (const e of entries) {
    const matchNet = inSubnet(net, e.ip, e.len);
    const minLen = e.ge ?? e.len;
    const maxLen = e.le ?? (e.ge ? 32 : e.len);
    if (matchNet && len >= minLen && len <= maxLen) return e.action === 'permit';
  }
  return false;
}

export function matchAclIp(model, name, srcIp, dstIp = '0.0.0.0', proto = 'icmp') {
  const entries = model.acls.get(name);
  if (!entries || !entries.length) return true;
  const hitAddr = (spec, ip) => spec.any || wildcardMatch(ip, spec.ip, spec.wild);
  for (const e of entries) {
    const pOk = e.proto === 'ip' || e.proto === proto;
    if (pOk && hitAddr(e.src, srcIp) && hitAddr(e.dst, dstIp)) return e.action === 'permit';
  }
  return false; // implicit deny any
}

function applyRouteMap(model, name, route) {
  if (!name) return { permit: true, route };
  const entries = model.routeMaps.get(name);
  if (!entries) return { permit: true, route };
  for (const e of entries) {
    let matched = true;
    for (const m of e.matches) {
      if (m.type === 'pfx' && !matchPrefixList(model, m.name, route.net, route.len)) matched = false;
      else if (m.type === 'acl' && !matchAclIp(model, m.name, route.net)) matched = false;
      else if (m.type === 'tag' && (route.tag || 0) !== m.value) matched = false;
    }
    if (matched) {
      if (e.action === 'deny') return { permit: false };
      const out = { ...route, asPath: route.asPath ? [...route.asPath] : undefined };
      for (const s of e.sets) {
        if (s.type === 'lp') out.lp = s.value;
        else if (s.type === 'med') out.med = s.value;
        else if (s.type === 'weight') out.weight = s.value;
        else if (s.type === 'prepend') out.asPath = [...s.ases, ...(out.asPath || [])];
        else if (s.type === 'tag') out.tag = s.value;
        else if (s.type === 'mtype') out.metricType = s.value;
        else if (s.type === 'nh') out.nexthop = s.value;
      }
      return { permit: true, route: out };
    }
  }
  return { permit: false };
}

// ---------------- 2. Network-wide convergence ----------------
export function recomputeNetwork(net) {
  const models = new Map();
  for (const [id, dev] of net.devices) models.set(id, parseDeviceConfig(dev));

  // Build adjacency map for physical links: `${dev}:${if}` -> { peerDev, peerIf }
  const physLink = new Map();
  for (const l of net.topology.links) {
    const ai = normalizeIf(l.ai) || l.ai;
    const bi = normalizeIf(l.bi) || l.bi;
    physLink.set(`${l.a}:${ai}`, { peerDev: l.b, peerIf: bi });
    physLink.set(`${l.b}:${bi}`, { peerDev: l.a, peerIf: ai });
  }

  // Operational state container per device
  const state = new Map();
  for (const [id, m] of models) {
    state.set(id, {
      model: m,
      ifStatus: new Map(), // name -> 'up' | 'down' | 'admin-down'
      trunks: new Set(),
      portChannels: new Map(), // poId -> { members:[], up:bool, proto }
      stp: new Map(), // vlan -> { rootId, rootPrio, isRoot, myPrio }
      hsrp: new Map(), // `${ifName}:${grp}` -> { group, ifName, ip, priority, state: 'Active'|'Standby'|'Init', activeIp }
      ospfNeighbors: [], // { pid, vrf, routerId, state, peerIp, ifName, area, peerDev }
      eigrpNeighbors: [], // { as, vrf, peerIp, ifName, peerDev }
      bgpNeighbors: [], // { peerIp, remoteAs, state, prefixes, peerDev }
      bgpTable: [], // { prefix, net, len, nexthop, metric, lp, weight, asPath, best, valid, origin, peerDev }
      ribs: new Map(), // vrf -> Route[]
      ospfRid: null,
      bgpRid: null,
    });
  }

  // ---- Step A: Interface status & EtherChannel ----
  for (const [id, m] of models) {
    const st = state.get(id);
    for (const [name, iface] of m.interfaces) {
      if (iface.adminDown) {
        st.ifStatus.set(name, 'admin-down');
      } else if (name.startsWith('Loopback')) {
        st.ifStatus.set(name, 'up');
      } else if (name.startsWith('Vlan')) {
        const vid = parseInt(name.slice(4), 10);
        st.ifStatus.set(name, m.vlans.has(vid) ? 'up' : 'down');
      } else if (name.startsWith('Tunnel')) {
        st.ifStatus.set(name, 'down'); // resolved after underlay
      } else if (name.startsWith('Port-channel')) {
        st.ifStatus.set(name, 'down'); // resolved below
      } else if (name.includes('.')) {
        const parent = name.split('.')[0];
        const link = physLink.get(`${id}:${parent}`);
        const parentIf = m.interfaces.get(parent);
        const peerIf = link ? models.get(link.peerDev)?.interfaces.get(link.peerIf) : null;
        const ok = parentIf && !parentIf.adminDown && peerIf && !peerIf.adminDown;
        st.ifStatus.set(name, ok ? 'up' : 'down');
      } else {
        const link = physLink.get(`${id}:${name}`);
        if (!link) st.ifStatus.set(name, 'down');
        else {
          const peerIf = models.get(link.peerDev)?.interfaces.get(link.peerIf);
          st.ifStatus.set(name, peerIf && !peerIf.adminDown ? 'up' : 'down');
        }
      }
    }
  }

  // EtherChannel compatibility
  const channelCompat = (a, b) => {
    if (!a || !b) return false;
    if (a === 'on' && b === 'on') return true;
    if ((a === 'active' && (b === 'active' || b === 'passive')) || (a === 'passive' && b === 'active')) return true;
    if ((a === 'desirable' && (b === 'desirable' || b === 'auto')) || (a === 'auto' && b === 'desirable')) return true;
    return false;
  };
  for (const [id, m] of models) {
    const st = state.get(id);
    const groups = new Map();
    for (const [name, iface] of m.interfaces) {
      if (!iface.channelGroup) continue;
      const g = iface.channelGroup;
      if (!groups.has(g)) groups.set(g, { id: g, members: [], proto: iface.channelMode === 'on' ? '-' : ['active', 'passive'].includes(iface.channelMode) ? 'LACP' : 'PAgP', up: false });
      const link = physLink.get(`${id}:${name}`);
      const peerIf = link ? models.get(link.peerDev)?.interfaces.get(link.peerIf) : null;
      const bundled = st.ifStatus.get(name) === 'up' && peerIf && channelCompat(iface.channelMode, peerIf.channelMode);
      groups.get(g).members.push({ name, bundled });
      if (bundled) groups.get(g).up = true;
    }
    st.portChannels = groups;
    for (const [g, info] of groups) {
      const poName = `Port-channel${g}`;
      if (!m.interfaces.has(poName)) m.interfaces.set(poName, defaultIf(poName, m.type));
      const poIf = m.interfaces.get(poName);
      st.ifStatus.set(poName, !poIf.adminDown && info.up ? 'up' : poIf.adminDown ? 'admin-down' : 'down');
    }
  }

  // ---- Step B: Operational Trunks ----
  for (const [id, m] of models) {
    const st = state.get(id);
    for (const [name, iface] of m.interfaces) {
      if (st.ifStatus.get(name) !== 'up') continue;
      if (!iface.switchport) continue;
      let mode = iface.swMode;
      // inherit from Port-channel if member
      if (iface.channelGroup) {
        const po = m.interfaces.get(`Port-channel${iface.channelGroup}`);
        if (po?.swMode) mode = po.swMode;
      }
      if (mode === 'trunk') st.trunks.add(name);
    }
  }

  // ---- Step C: Spanning Tree Root Election per VLAN ----
  const allVlans = new Set([1]);
  for (const m of models.values()) for (const v of m.vlans.keys()) allVlans.add(v);
  const devOrder = [...models.keys()];
  for (const v of allVlans) {
    let best = null;
    for (const [id, m] of models) {
      if (m.type !== 'switch' || !m.vlans.has(v)) continue;
      const prio = (m.stpPriority.get(v) ?? 32768) + v;
      const macIdx = devOrder.indexOf(id);
      if (!best || prio < best.prio || (prio === best.prio && macIdx < best.macIdx)) {
        best = { id, prio, macIdx };
      }
    }
    if (best) {
      for (const [id, m] of models) {
        if (m.type !== 'switch' || !m.vlans.has(v)) continue;
        const myPrio = (m.stpPriority.get(v) ?? 32768) + v;
        state.get(id).stp.set(v, { rootId: best.id, rootPrio: best.prio, isRoot: best.id === id, myPrio });
      }
    }
  }

  // ---- Step D: L2 Segment / Peer Discovery ----
  // Returns list of { peerDev, peerIf } reachable at L2 from (devId, ifName)
  function getL2Peers(devId, ifName) {
    const m = models.get(devId);
    const iface = m.interfaces.get(ifName);
    if (!iface || state.get(devId).ifStatus.get(ifName) !== 'up') return [];

    // Determine starting physical port(s) & vlan tag
    const queue = [];
    const visited = new Set();
    const peers = [];

    if (ifName.startsWith('Vlan')) {
      const vid = parseInt(ifName.slice(4), 10);
      // Enter switch fabric on VLAN vid
      for (const [pn, pif] of m.interfaces) {
        if (!pif.switchport || state.get(devId).ifStatus.get(pn) !== 'up') continue;
        if (pn.startsWith('Port-channel')) continue;
        if (portCarriesVlan(m, state.get(devId), pif, vid)) {
          queue.push({ dev: devId, port: pn, vlan: vid });
        }
      }
    } else if (ifName.includes('.')) {
      const parent = ifName.split('.')[0];
      const vid = iface.dot1q;
      queue.push({ dev: devId, port: parent, vlan: vid });
    } else if (ifName.startsWith('Tunnel')) {
      // GRE tunnel peers resolved separately
      return [];
    } else {
      queue.push({ dev: devId, port: ifName, vlan: null });
    }

    while (queue.length) {
      const { dev, port, vlan } = queue.shift();
      const link = physLink.get(`${dev}:${port}`);
      if (!link) continue;
      const key = `${link.peerDev}:${link.peerIf}:${vlan ?? 'u'}`;
      if (visited.has(key)) continue;
      visited.add(key);

      const pm = models.get(link.peerDev);
      const pst = state.get(link.peerDev);
      const pif = pm.interfaces.get(link.peerIf);
      if (!pif || pst.ifStatus.get(link.peerIf) !== 'up') continue;

      if (pif.switchport) {
        // Determine VLAN inside switch
        const isTrunk = pst.trunks.has(link.peerIf);
        let swVlan = vlan;
        if (isTrunk) {
          if (swVlan === null) swVlan = pif.nativeVlan;
          if (!portCarriesVlan(pm, pst, pif, swVlan)) continue;
        } else {
          if (vlan !== null && vlan !== pif.accessVlan) continue;
          swVlan = pif.accessVlan;
        }
        // Check peer switch's SVI for swVlan
        const sviName = `Vlan${swVlan}`;
        if (pm.interfaces.has(sviName) && pst.ifStatus.get(sviName) === 'up' && !(link.peerDev === devId && sviName === ifName)) {
          peers.push({ peerDev: link.peerDev, peerIf: sviName });
        }
        // Flood to other switchports carrying swVlan
        for (const [opn, opif] of pm.interfaces) {
          if (opn === link.peerIf || !opif.switchport || opn.startsWith('Port-channel')) continue;
          if (pst.ifStatus.get(opn) !== 'up') continue;
          if (portCarriesVlan(pm, pst, opif, swVlan)) {
            const outVlan = pst.trunks.has(opn) ? (swVlan === opif.nativeVlan ? null : swVlan) : null;
            queue.push({ dev: link.peerDev, port: opn, vlan: outVlan });
          }
        }
      } else {
        // Routed interface or router with subinterfaces
        if (vlan !== null) {
          // look for matching subinterface
          for (const [subName, subIf] of pm.interfaces) {
            if (subName.startsWith(link.peerIf + '.') && subIf.dot1q === vlan && pst.ifStatus.get(subName) === 'up') {
              if (!(link.peerDev === devId && subName === ifName)) peers.push({ peerDev: link.peerDev, peerIf: subName });
            }
          }
        } else {
          if (!(link.peerDev === devId && link.peerIf === ifName)) peers.push({ peerDev: link.peerDev, peerIf: link.peerIf });
        }
      }
    }
    return peers;
  }

  function portCarriesVlan(m, st, pif, vid) {
    if (st.trunks.has(pif.name)) {
      let allowed = pif.allowedVlans;
      if (pif.channelGroup) {
        const po = m.interfaces.get(`Port-channel${pif.channelGroup}`);
        if (po?.allowedVlans) allowed = po.allowedVlans;
      }
      return !allowed || allowed.has(vid);
    }
    return pif.accessVlan === vid;
  }

  // ---- Step E: HSRP Election ----
  const hsrpSeen = new Set();
  for (const [id, m] of models) {
    const st = state.get(id);
    for (const [ifName, iface] of m.interfaces) {
      if (st.ifStatus.get(ifName) !== 'up' || !iface.hsrp.size) continue;
      const peers = getL2Peers(id, ifName);
      for (const [grp, h] of iface.hsrp) {
        const segKey = `${grp}:${[id + ':' + ifName, ...peers.map((p) => p.peerDev + ':' + p.peerIf)].sort().join(',')}`;
        if (hsrpSeen.has(segKey)) continue;
        hsrpSeen.add(segKey);
        const members = [{ dev: id, ifName, ip: iface.ip, priority: h.priority, vip: h.ip }];
        for (const p of peers) {
          const pif = models.get(p.peerDev).interfaces.get(p.peerIf);
          if (pif?.hsrp.has(grp)) {
            const ph = pif.hsrp.get(grp);
            members.push({ dev: p.peerDev, ifName: p.peerIf, ip: pif.ip, priority: ph.priority, vip: ph.ip });
          }
        }
        members.sort((a, b) => b.priority - a.priority || ipToInt(b.ip || '0.0.0.0') - ipToInt(a.ip || '0.0.0.0'));
        members.forEach((mb, idx) => {
          state.get(mb.dev).hsrp.set(`${mb.ifName}:${grp}`, {
            group: grp,
            ifName: mb.ifName,
            ip: mb.vip,
            priority: mb.priority,
            state: idx === 0 ? 'Active' : idx === 1 ? 'Standby' : 'Listen',
            activeIp: members[0].ip,
            activeDev: members[0].dev,
          });
        });
      }
    }
  }

  // Helper: pick router-id
  function pickRouterId(m, st, explicit) {
    if (explicit) return explicit;
    let bestLo = null;
    let bestPhys = null;
    for (const [name, iface] of m.interfaces) {
      if (st.ifStatus.get(name) !== 'up' || !iface.ip) continue;
      if (name.startsWith('Loopback')) {
        if (!bestLo || ipToInt(iface.ip) > ipToInt(bestLo)) bestLo = iface.ip;
      } else {
        if (!bestPhys || ipToInt(iface.ip) > ipToInt(bestPhys)) bestPhys = iface.ip;
      }
    }
    return bestLo || bestPhys || '0.0.0.0';
  }

  // ---- Step F: Multi-pass L3 Convergence (Connected + Static + OSPF + EIGRP + GRE + BGP) ----
  const addRoute = (ribMap, vrf, route) => {
    if (!ribMap.has(vrf)) ribMap.set(vrf, new Map());
    const tbl = ribMap.get(vrf);
    const key = `${route.net}/${route.len}`;
    const cur = tbl.get(key);
    if (!cur || route.ad < cur.ad || (route.ad === cur.ad && route.metric < cur.metric)) {
      tbl.set(key, route);
    }
  };

  for (const st of state.values()) st.ribs = new Map();

  for (let pass = 0; pass < 3; pass++) {
    // 1. Seed Connected, Local & Static
    for (const [id, m] of models) {
      const st = state.get(id);
      for (const [name, iface] of m.interfaces) {
        if (st.ifStatus.get(name) !== 'up' || !iface.ip) continue;
        const netIp = networkOf(iface.ip, iface.len);
        addRoute(st.ribs, iface.vrf, { code: 'C', net: netIp, len: iface.len, ad: 0, metric: 0, nexthop: null, outIf: name, vrf: iface.vrf });
        if (iface.len < 32) {
          addRoute(st.ribs, iface.vrf, { code: 'L', net: iface.ip, len: 32, ad: 0, metric: 0, nexthop: null, outIf: name, vrf: iface.vrf });
        }
      }
      // default-gateway for hosts / L2 switches
      if (!m.ipRouting && m.defaultGateway) {
        addRoute(st.ribs, 'default', { code: 'S*', net: '0.0.0.0', len: 0, ad: 1, metric: 0, nexthop: m.defaultGateway, outIf: null, vrf: 'default' });
      }
      // static routes
      if (m.ipRouting) {
        for (const sr of m.staticRoutes) {
          if (sr.outIf && st.ifStatus.get(sr.outIf) !== 'up' && sr.outIf !== 'Null0') continue;
          addRoute(st.ribs, sr.vrf, {
            code: sr.net === '0.0.0.0' && sr.len === 0 ? 'S*' : 'S',
            net: sr.net,
            len: sr.len,
            ad: sr.ad,
            metric: 0,
            nexthop: sr.nexthop,
            outIf: sr.outIf,
            vrf: sr.vrf,
          });
        }
      }
    }

    // 2. OSPF
    computeOspf(models, state, getL2Peers, pickRouterId, addRoute);

    // 3. EIGRP
    computeEigrp(models, state, getL2Peers, pickRouterId, addRoute);

    // 4. Bring up GRE Tunnels if destination is reachable in underlay
    for (const [id, m] of models) {
      const st = state.get(id);
      for (const [name, iface] of m.interfaces) {
        if (!name.startsWith('Tunnel') || iface.adminDown || !iface.tunnel?.source || !iface.tunnel?.dest) continue;
        const r = lookupRib(st.ribs.get('default'), iface.tunnel.dest);
        st.ifStatus.set(name, r ? 'up' : 'down');
      }
    }

    // 5. BGP
    computeBgp(models, state, getL2Peers, pickRouterId, addRoute);
  }

  // Finalize RIB arrays sorted by prefix
  for (const st of state.values()) {
    const out = new Map();
    for (const [vrf, tbl] of st.ribs) {
      out.set(
        vrf,
        [...tbl.values()].sort((a, b) => ipToInt(a.net) - ipToInt(b.net) || a.len - b.len)
      );
    }
    st.ribs = out;
  }

  net.state = state;
  net._getL2Peers = getL2Peers;
}

// ---------------- OSPF engine ----------------
function computeOspf(models, state, getL2Peers, pickRouterId, addRoute) {
  // Collect OSPF interfaces per device
  const ospfIfs = new Map(); // `${dev}:${ifName}` -> { dev, ifName, proc, area, cost, hello, dead, passive, netType, auth }
  for (const [id, m] of models) {
    const st = state.get(id);
    st.ospfNeighbors = [];
    if (!m.ipRouting || !m.ospf.length) continue;
    for (const proc of m.ospf) {
      const rid = pickRouterId(m, st, proc.routerId);
      if (!st.ospfRid) st.ospfRid = rid;
      proc._rid = rid;
      for (const [ifName, iface] of m.interfaces) {
        if (st.ifStatus.get(ifName) !== 'up' || !iface.ip || iface.vrf !== proc.vrf) continue;
        let area = null;
        if (iface.ospf?.pid === proc.pid && iface.ospf.area !== undefined) area = iface.ospf.area;
        else {
          for (const nw of proc.networks) {
            if (wildcardMatch(iface.ip, nw.net, nw.wild)) {
              area = nw.area;
              break;
            }
          }
        }
        if (area === null) continue;
        const passive = proc.passiveDefault ? !proc.noPassives.has(ifName) : proc.passives.has(ifName);
        const netType = iface.ospf?.network || (ifName.startsWith('Loopback') ? 'loopback' : 'broadcast');
        const defHello = netType === 'non-broadcast' || netType === 'point-to-multipoint' ? 30 : 10;
        const hello = iface.ospf?.hello ?? defHello;
        const dead = iface.ospf?.dead ?? hello * 4;
        const cost = iface.ospf?.cost ?? (ifName.startsWith('Loopback') ? 1 : Math.max(1, Math.floor((proc.refBw * 1000) / iface.bandwidth)));
        ospfIfs.set(`${id}:${ifName}`, {
          dev: id,
          ifName,
          iface,
          proc,
          area,
          cost,
          hello,
          dead,
          passive,
          netType,
          auth: iface.ospf?.auth || null,
          md5Key: iface.ospf?.md5Key || null,
        });
      }
    }
  }

  // Form adjacencies
  const adj = new Map(); // dev -> [{ to, outIf, peerIp, cost, area, proc, netTypeMatch }]
  for (const [key, oi] of ospfIfs) {
    if (oi.passive || oi.ifName.startsWith('Loopback')) continue;
    const peers = getL2Peers(oi.dev, oi.ifName);
    for (const p of peers) {
      const poi = ospfIfs.get(`${p.peerDev}:${p.peerIf}`);
      if (!poi || poi.passive) continue;
      if (oi.area !== poi.area) continue;
      if (oi.hello !== poi.hello || oi.dead !== poi.dead) continue;
      if (!inSubnet(oi.iface.ip, poi.iface.ip, Math.min(oi.iface.len, poi.iface.len))) continue;
      const stubA = oi.proc.stubAreas.get(oi.area)?.type || 'normal';
      const stubB = poi.proc.stubAreas.get(poi.area)?.type || 'normal';
      if (stubA !== stubB) continue;
      if (oi.auth !== poi.auth || (oi.auth && oi.md5Key !== poi.md5Key)) continue;

      state.get(oi.dev).ospfNeighbors.push({
        pid: oi.proc.pid,
        vrf: oi.proc.vrf,
        routerId: poi.proc._rid,
        state: 'FULL/DR',
        peerIp: poi.iface.ip,
        ifName: oi.ifName,
        area: oi.area,
        peerDev: p.peerDev,
      });
      if (!adj.has(oi.dev)) adj.set(oi.dev, []);
      // Note: p2p vs broadcast forms FULL in IOS but breaks SPF route installation!
      const p2pMismatch = (oi.netType === 'point-to-point') !== (poi.netType === 'point-to-point');
      if (!p2pMismatch) {
        adj.get(oi.dev).push({ to: p.peerDev, outIf: oi.ifName, peerIp: poi.iface.ip, cost: oi.cost, area: oi.area, proc: oi.proc });
      }
    }
  }

  // Identify ABRs (routers with OSPF interfaces in area 0 and another area)
  const devAreas = new Map();
  for (const oi of ospfIfs.values()) {
    if (!devAreas.has(oi.dev)) devAreas.set(oi.dev, new Set());
    devAreas.get(oi.dev).add(oi.area);
  }

  // Seed OSPF LSAs (routes) per device
  const lsdb = new Map(); // dev -> Map(key -> { net, len, cost, area, type:'O'|'O IA'|'O E2'|'O E1'|'O*IA'|'O*E2', nexthop, outIf, vrf, ad, tag })
  for (const [id, m] of models) {
    lsdb.set(id, new Map());
    const st = state.get(id);
    for (const proc of m.ospf) {
      // own OSPF interfaces
      for (const oi of ospfIfs.values()) {
        if (oi.dev !== id || oi.proc !== proc) continue;
        const len = oi.ifName.startsWith('Loopback') && oi.netType === 'loopback' ? 32 : oi.iface.len;
        const net = networkOf(oi.iface.ip, len);
        lsdb.get(id).set(`${proc.vrf}:${net}/${len}`, {
          net,
          len,
          cost: oi.cost,
          area: oi.area,
          type: 'O',
          nexthop: null,
          outIf: oi.ifName,
          vrf: proc.vrf,
          ad: proc.distance,
          local: true,
        });
      }
      // default-information originate
      if (proc.defOrig) {
        const hasDef = st.ribs.get(proc.vrf)?.has('0.0.0.0/0');
        if (proc.defOrig.always || hasDef) {
          lsdb.get(id).set(`${proc.vrf}:0.0.0.0/0`, {
            net: '0.0.0.0',
            len: 0,
            cost: proc.defOrig.metric,
            area: '0',
            type: 'O*E2',
            nexthop: null,
            outIf: null,
            vrf: proc.vrf,
            ad: proc.distance,
            local: true,
          });
        }
      }
      // redistribution
      for (const red of proc.redist) {
        const rib = st.ribs.get(proc.vrf);
        if (!rib) continue;
        for (const r of rib.values()) {
          if (!matchesRedistProto(r.code, red.proto)) continue;
          const res = applyRouteMap(m, red.routeMap, { ...r, metricType: red.metricType, tag: red.tag });
          if (!res.permit) continue;
          const mt = res.route.metricType === 1 ? 'O E1' : 'O E2';
          lsdb.get(id).set(`${proc.vrf}:${r.net}/${r.len}`, {
            net: r.net,
            len: r.len,
            cost: red.metric ?? 20,
            area: 'ext',
            type: mt,
            nexthop: null,
            outIf: r.outIf,
            vrf: proc.vrf,
            ad: proc.distance,
            tag: res.route.tag || 0,
            local: true,
          });
        }
      }
    }
  }

  // Propagate Bellman-Ford across OSPF adjacencies
  const maxIter = Math.max(4, models.size + 2);
  for (let iter = 0; iter < maxIter; iter++) {
    for (const [dev, edges] of adj) {
      const m = models.get(dev);
      const myMap = lsdb.get(dev);
      for (const edge of edges) {
        const peerMap = lsdb.get(edge.to);
        const stubInfo = edge.proc.stubAreas.get(edge.area);
        for (const [k, pr] of peerMap) {
          if (pr.vrf !== edge.proc.vrf) continue;
          // Stub area filtering
          const isExt = pr.type === 'O E1' || pr.type === 'O E2' || pr.type === 'O*E2';
          if (stubInfo && stubInfo.type === 'stub' && isExt) continue;
          let type = pr.type;
          if (!isExt && pr.area !== edge.area) {
            if (stubInfo?.noSummary) continue;
            type = 'O IA';
          }
          const newCost = type === 'O E2' || type === 'O*E2' ? pr.cost : pr.cost + edge.cost;
          const cur = myMap.get(k);
          if (!cur || (!cur.local && newCost < cur.cost)) {
            myMap.set(k, {
              ...pr,
              type,
              area: edge.area,
              cost: newCost,
              nexthop: edge.peerIp,
              outIf: edge.outIf,
              local: false,
            });
          }
        }
        // If peer is an ABR for a stub/totally-stub area, inject O*IA 0.0.0.0/0
        if (stubInfo && devAreas.get(edge.to)?.has('0') && !devAreas.get(dev)?.has('0')) {
          const dk = `${edge.proc.vrf}:0.0.0.0/0`;
          const cur = myMap.get(dk);
          const c = edge.cost + 1;
          if (!cur || (!cur.local && c < cur.cost)) {
            myMap.set(dk, { net: '0.0.0.0', len: 0, cost: c, area: edge.area, type: 'O*IA', nexthop: edge.peerIp, outIf: edge.outIf, vrf: edge.proc.vrf, ad: edge.proc.distance, local: false });
          }
        }
      }
    }
  }

  // Install OSPF routes into RIB
  for (const [id, map] of lsdb) {
    const st = state.get(id);
    for (const r of map.values()) {
      if (r.local) continue;
      addRoute(st.ribs, r.vrf, { code: r.type, net: r.net, len: r.len, ad: r.ad, metric: r.cost, nexthop: r.nexthop, outIf: r.outIf, vrf: r.vrf, tag: r.tag });
    }
  }
}

// ---------------- EIGRP engine ----------------
function computeEigrp(models, state, getL2Peers, pickRouterId, addRoute) {
  const eIfs = new Map();
  for (const [id, m] of models) {
    const st = state.get(id);
    st.eigrpNeighbors = [];
    if (!m.ipRouting || !m.eigrp.length) continue;
    for (const proc of m.eigrp) {
      proc._rid = pickRouterId(m, st, proc.routerId);
      for (const [ifName, iface] of m.interfaces) {
        if (st.ifStatus.get(ifName) !== 'up' || !iface.ip || iface.vrf !== proc.vrf) continue;
        if (!proc.networks.some((nw) => wildcardMatch(iface.ip, nw.net, nw.wild))) continue;
        const passive = proc.passiveDefault ? !proc.noPassives.has(ifName) : proc.passives.has(ifName);
        eIfs.set(`${id}:${ifName}`, { dev: id, ifName, iface, proc, passive });
      }
    }
  }

  const adj = new Map();
  for (const [key, ei] of eIfs) {
    if (ei.passive || ei.ifName.startsWith('Loopback')) continue;
    for (const p of getL2Peers(ei.dev, ei.ifName)) {
      const pei = eIfs.get(`${p.peerDev}:${p.peerIf}`);
      if (!pei || pei.passive) continue;
      if (String(ei.proc.as) !== String(pei.proc.as)) continue;
      if (ei.proc.kValues !== pei.proc.kValues) continue;
      if (!inSubnet(ei.iface.ip, pei.iface.ip, Math.min(ei.iface.len, pei.iface.len))) continue;
      state.get(ei.dev).eigrpNeighbors.push({ as: ei.proc.as, vrf: ei.proc.vrf, peerIp: pei.iface.ip, ifName: ei.ifName, peerDev: p.peerDev });
      if (!adj.has(ei.dev)) adj.set(ei.dev, []);
      const linkMetric = Math.floor(10000000 / ei.iface.bandwidth + ei.iface.delay) * 256;
      adj.get(ei.dev).push({ to: p.peerDev, outIf: ei.ifName, peerIp: pei.iface.ip, metric: linkMetric, proc: ei.proc, iface: ei.iface });
    }
  }

  const topo = new Map();
  for (const [id, m] of models) {
    topo.set(id, new Map());
    const st = state.get(id);
    for (const proc of m.eigrp) {
      for (const ei of eIfs.values()) {
        if (ei.dev !== id || ei.proc !== proc) continue;
        const net = networkOf(ei.iface.ip, ei.iface.len);
        const metric = Math.floor(10000000 / ei.iface.bandwidth + ei.iface.delay) * 256;
        topo.get(id).set(`${proc.vrf}:${net}/${ei.iface.len}`, { net, len: ei.iface.len, metric, code: 'D', ad: proc.adInt, vrf: proc.vrf, local: true });
      }
      for (const red of proc.redist) {
        const rib = st.ribs.get(proc.vrf);
        if (!rib) continue;
        for (const r of rib.values()) {
          if (!matchesRedistProto(r.code, red.proto)) continue;
          const res = applyRouteMap(m, red.routeMap, { ...r });
          if (!res.permit) continue;
          topo.get(id).set(`${proc.vrf}:${r.net}/${r.len}`, { net: r.net, len: r.len, metric: 256000, code: 'D EX', ad: proc.adExt, vrf: proc.vrf, tag: res.route.tag || 0, local: true });
        }
      }
    }
  }

  for (let iter = 0; iter < Math.max(4, models.size + 2); iter++) {
    for (const [dev, edges] of adj) {
      const myMap = topo.get(dev);
      for (const edge of edges) {
        const peerMap = topo.get(edge.to);
        for (const [k, pr] of peerMap) {
          if (pr.vrf !== edge.proc.vrf) continue;
          const newMetric = pr.metric + edge.metric;
          const cur = myMap.get(k);
          if (!cur || (!cur.local && newMetric < cur.metric)) {
            myMap.set(k, { ...pr, metric: newMetric, nexthop: edge.peerIp, outIf: edge.outIf, local: false });
          }
        }
      }
    }
  }

  for (const [id, map] of topo) {
    const st = state.get(id);
    for (const r of map.values()) {
      if (r.local) continue;
      addRoute(st.ribs, r.vrf, { code: r.code, net: r.net, len: r.len, ad: r.ad, metric: r.metric, nexthop: r.nexthop, outIf: r.outIf, vrf: r.vrf, tag: r.tag });
    }
  }
}

// ---------------- BGP engine ----------------
function computeBgp(models, state, getL2Peers, pickRouterId, addRoute) {
  // Resolve local IP for a neighbor
  const findOwnerOfIp = (ip) => {
    for (const [id, m] of models) {
      const st = state.get(id);
      for (const [name, iface] of m.interfaces) {
        if (st.ifStatus.get(name) === 'up' && iface.ip === ip) return { dev: id, ifName: name };
      }
    }
    return null;
  };

  const sessions = new Map(); // dev -> [{ peerDev, peerIp, localIp, remoteAs, isIbgp, cfg }]
  for (const [id, m] of models) {
    const st = state.get(id);
    st.bgpNeighbors = [];
    st.bgpTable = [];
    if (!m.bgp) continue;
    st.bgpRid = pickRouterId(m, st, m.bgp.routerId);
    sessions.set(id, []);
    for (const [peerIp, cfg] of m.bgp.neighbors) {
      if (cfg.shutdown) {
        st.bgpNeighbors.push({ peerIp, remoteAs: cfg.remoteAs, state: 'Idle (Admin)', prefixes: 0 });
        continue;
      }
      const owner = findOwnerOfIp(peerIp);
      const peerModel = owner ? models.get(owner.dev) : null;
      if (!owner || !peerModel?.bgp || peerModel.bgp.as !== cfg.remoteAs) {
        st.bgpNeighbors.push({ peerIp, remoteAs: cfg.remoteAs, state: 'Active', prefixes: 0 });
        continue;
      }
      // Check reachability to peerIp
      const route = lookupRib(st.ribs.get('default'), peerIp);
      if (!route) {
        st.bgpNeighbors.push({ peerIp, remoteAs: cfg.remoteAs, state: 'Idle', prefixes: 0 });
        continue;
      }
      const isIbgp = cfg.remoteAs === m.bgp.as;
      // Direct check for eBGP without multihop
      if (!isIbgp && route.code !== 'C' && !cfg.multihop) {
        st.bgpNeighbors.push({ peerIp, remoteAs: cfg.remoteAs, state: 'Idle', prefixes: 0 });
        continue;
      }
      // Determine our source IP
      let localIp = null;
      if (cfg.updateSource) {
        const uif = m.interfaces.get(cfg.updateSource);
        if (uif && state.get(id).ifStatus.get(cfg.updateSource) === 'up') localIp = uif.ip;
      } else if (route.outIf) {
        localIp = m.interfaces.get(route.outIf)?.ip;
      } else {
        // pick any up interface on the same subnet as nexthop
        for (const [n, iface] of m.interfaces) {
          if (st.ifStatus.get(n) === 'up' && iface.ip && inSubnet(route.nexthop || peerIp, iface.ip, iface.len)) {
            localIp = iface.ip;
            break;
          }
        }
      }
      // Peer must have reciprocal neighbor pointing to our localIp with our AS
      const peerCfg = localIp ? peerModel.bgp.neighbors.get(localIp) : null;
      if (!peerCfg || peerCfg.shutdown || peerCfg.remoteAs !== m.bgp.as) {
        st.bgpNeighbors.push({ peerIp, remoteAs: cfg.remoteAs, state: 'Active', prefixes: 0 });
        continue;
      }
      sessions.get(id).push({ peerDev: owner.dev, peerIp, localIp, remoteAs: cfg.remoteAs, isIbgp, cfg });
      st.bgpNeighbors.push({ peerIp, remoteAs: cfg.remoteAs, state: 'Established', prefixes: 0, peerDev: owner.dev });
    }
  }

  // Originate local BGP paths
  const ribIn = new Map(); // dev -> path[]
  for (const [id, m] of models) {
    ribIn.set(id, []);
    if (!m.bgp) continue;
    const st = state.get(id);
    const rib = st.ribs.get('default');
    for (const nw of m.bgp.networks) {
      if (rib?.has(`${nw.net}/${nw.len}`)) {
        ribIn.get(id).push({
          net: nw.net,
          len: nw.len,
          nexthop: '0.0.0.0',
          weight: 32768,
          lp: m.bgp.defaultLp,
          med: 0,
          asPath: [],
          origin: 'i',
          local: true,
          fromIbgp: false,
          fromRrc: false,
          peerRid: st.bgpRid,
        });
      }
    }
    for (const red of m.bgp.redist) {
      if (!rib) continue;
      for (const r of rib.values()) {
        if (!matchesRedistProto(r.code, red.proto)) continue;
        const res = applyRouteMap(m, red.routeMap, { ...r });
        if (!res.permit) continue;
        ribIn.get(id).push({
          net: r.net,
          len: r.len,
          nexthop: '0.0.0.0',
          weight: 32768,
          lp: m.bgp.defaultLp,
          med: 0,
          asPath: [],
          origin: '?',
          local: true,
          fromIbgp: false,
          fromRrc: false,
          peerRid: st.bgpRid,
        });
      }
    }
  }

  const pickBest = (paths, st) => {
    const byPfx = new Map();
    for (const p of paths) {
      // Next-hop reachability check (0.0.0.0 is always valid)
      const valid = p.nexthop === '0.0.0.0' || !!lookupRib(st.ribs.get('default'), p.nexthop);
      p.valid = valid;
      p.best = false;
      const k = `${p.net}/${p.len}`;
      if (!byPfx.has(k)) byPfx.set(k, []);
      byPfx.get(k).push(p);
    }
    const bestList = [];
    for (const arr of byPfx.values()) {
      const valids = arr.filter((x) => x.valid);
      if (!valids.length) continue;
      valids.sort((a, b) => {
        if (b.weight !== a.weight) return b.weight - a.weight;
        if (b.lp !== a.lp) return b.lp - a.lp;
        if ((b.local ? 1 : 0) !== (a.local ? 1 : 0)) return (b.local ? 1 : 0) - (a.local ? 1 : 0);
        if (a.asPath.length !== b.asPath.length) return a.asPath.length - b.asPath.length;
        if (a.med !== b.med) return a.med - b.med;
        if ((a.fromIbgp ? 1 : 0) !== (b.fromIbgp ? 1 : 0)) return (a.fromIbgp ? 1 : 0) - (b.fromIbgp ? 1 : 0);
        return ipToInt(a.peerRid || '0.0.0.0') - ipToInt(b.peerRid || '0.0.0.0');
      });
      valids[0].best = true;
      bestList.push(valids[0]);
    }
    return bestList;
  };

  // Propagate BGP best paths
  for (let iter = 0; iter < Math.max(4, models.size + 1); iter++) {
    for (const [id, sessList] of sessions) {
      const m = models.get(id);
      const st = state.get(id);
      const bests = pickBest(ribIn.get(id), st);
      for (const s of sessList) {
        const pm = models.get(s.peerDev);
        const pList = ribIn.get(s.peerDev);
        const peerSess = sessions.get(s.peerDev)?.find((x) => x.peerDev === id);
        for (const bp of bests) {
          // iBGP split horizon (unless Route Reflector)
          if (s.isIbgp && bp.fromIbgp && !s.cfg.rrc && !bp.fromRrc) continue;
          // Outbound prefix-list & route-map
          if (s.cfg.pfxOut && !matchPrefixList(m, s.cfg.pfxOut, bp.net, bp.len)) continue;
          let adv = { ...bp, asPath: [...bp.asPath] };
          const outRes = applyRouteMap(m, s.cfg.rmapOut, adv);
          if (!outRes.permit) continue;
          adv = outRes.route;

          if (!s.isIbgp) {
            adv.asPath = [m.bgp.as, ...adv.asPath];
            adv.nexthop = s.localIp;
            adv.lp = pm.bgp.defaultLp;
          } else {
            if (adv.nexthop === '0.0.0.0' || s.cfg.nextHopSelf) adv.nexthop = s.localIp;
          }
          // Loop prevention on receiver
          if (adv.asPath.includes(pm.bgp.as)) continue;

          // Inbound policy on receiver
          if (peerSess?.cfg.pfxIn && !matchPrefixList(pm, peerSess.cfg.pfxIn, adv.net, adv.len)) continue;
          adv.weight = peerSess?.cfg.weight ?? 0;
          const inRes = applyRouteMap(pm, peerSess?.cfg.rmapIn, adv);
          if (!inRes.permit) continue;
          adv = inRes.route;

          const entry = {
            ...adv,
            local: false,
            fromIbgp: s.isIbgp,
            fromRrc: !!peerSess?.cfg.rrc,
            peerDev: id,
            peerIp: s.localIp,
            peerRid: st.bgpRid,
          };
          // Replace existing path from same peer for same prefix
          const idx = pList.findIndex((x) => !x.local && x.peerDev === id && x.net === entry.net && x.len === entry.len);
          if (idx >= 0) pList[idx] = entry;
          else pList.push(entry);
        }
      }
    }
  }

  // Final best-path selection & install into RIB
  for (const [id, m] of models) {
    if (!m.bgp) continue;
    const st = state.get(id);
    const paths = ribIn.get(id);
    const bests = pickBest(paths, st);
    st.bgpTable = paths;
    for (const n of st.bgpNeighbors) {
      if (n.state === 'Established') {
        n.prefixes = paths.filter((p) => p.peerDev === n.peerDev).length;
      }
    }
    for (const bp of bests) {
      if (bp.local) continue;
      addRoute(st.ribs, 'default', {
        code: 'B',
        net: bp.net,
        len: bp.len,
        ad: bp.fromIbgp ? 200 : 20,
        metric: bp.med || 0,
        nexthop: bp.nexthop,
        outIf: null,
        vrf: 'default',
      });
    }
  }
}

function matchesRedistProto(code, proto) {
  if (proto === 'connected') return code === 'C';
  if (proto === 'static') return code === 'S' || code === 'S*';
  if (proto === 'ospf') return code.startsWith('O');
  if (proto === 'eigrp') return code.startsWith('D');
  if (proto === 'bgp') return code === 'B';
  return false;
}

// ---------------- RIB lookup & Data-plane forwarding (Ping / Traceroute) ----------------
export function lookupRib(rib, ip) {
  if (!rib) return null;
  const routes = Array.isArray(rib) ? rib : [...rib.values()];
  let best = null;
  for (const r of routes) {
    if (inSubnet(ip, r.net, r.len)) {
      if (!best || r.len > best.len) best = r;
    }
  }
  return best;
}

export function tracePath(net, srcDevId, dstIp, { source = null, vrf = 'default' } = {}) {
  const srcSt = net.state.get(srcDevId);
  if (!srcSt) return { ok: false, hops: [], reason: 'no-device' };

  // Pick source IP
  let srcIp = null;
  if (source) {
    if (isIp(source)) srcIp = source;
    else {
      const sIf = srcSt.model.interfaces.get(normalizeIf(source) || source);
      if (sIf && srcSt.ifStatus.get(sIf.name) === 'up') srcIp = sIf.ip;
    }
  }

  const forward = (fromDev, targetIp, fromIp, curVrf) => {
    const hops = [];
    let curDev = fromDev;
    let pktSrc = fromIp;
    for (let ttl = 0; ttl < 25; ttl++) {
      const st = net.state.get(curDev);
      const m = st.model;
      // Is targetIp on this device (in curVrf)?
      for (const [n, iface] of m.interfaces) {
        if (st.ifStatus.get(n) === 'up' && iface.vrf === curVrf && iface.ip === targetIp) {
          return { ok: true, dstDev: curDev, dstVrf: curVrf, hops };
        }
        // Or is targetIp an active HSRP VIP on this device?
        for (const h of st.hsrp.values()) {
          if (h.ifName === n && h.ip === targetIp && h.state === 'Active' && iface.vrf === curVrf) {
            return { ok: true, dstDev: curDev, dstVrf: curVrf, hops };
          }
        }
      }

      const rib = st.ribs.get(curVrf);
      const r = lookupRib(rib, targetIp);
      if (!r) return { ok: false, hops, reason: 'no-route', at: curDev };

      // Resolve recursive next-hop to an outgoing interface & immediate next-hop IP
      let outIf = r.outIf;
      let nhIp = r.nexthop;
      let depth = 0;
      while (!outIf && nhIp && depth++ < 6) {
        const rr = lookupRib(rib, nhIp);
        if (!rr) return { ok: false, hops, reason: 'unresolvable-nh', at: curDev };
        if (rr.outIf) outIf = rr.outIf;
        if (rr.code === 'C') break;
        nhIp = rr.nexthop;
      }
      if (!outIf) {
        // Fallback: find up interface in same subnet as nhIp
        for (const [n, iface] of m.interfaces) {
          if (st.ifStatus.get(n) === 'up' && iface.vrf === curVrf && iface.ip && nhIp && inSubnet(nhIp, iface.ip, iface.len)) {
            outIf = n;
            break;
          }
        }
      }
      if (!outIf || outIf === 'Null0') return { ok: false, hops, reason: 'blackhole', at: curDev };
      const oIface = m.interfaces.get(outIf);
      if (!pktSrc) pktSrc = oIface?.ip || '0.0.0.0';

      // Outbound ACL check
      if (oIface?.aclOut && !matchAclIp(m, oIface.aclOut, pktSrc, targetIp, 'icmp')) {
        return { ok: false, hops, reason: 'acl-out', at: curDev };
      }

      // If GRE tunnel, jump to tunnel destination's device
      if (outIf.startsWith('Tunnel') && oIface.tunnel?.dest) {
        const peer = findDevByIp(net, oIface.tunnel.dest);
        if (!peer) return { ok: false, hops, reason: 'tunnel-down', at: curDev };
        hops.push({ dev: peer.dev, ip: oIface.tunnel.dest });
        curDev = peer.dev;
        continue;
      }

      // Find L2 peer owning targetIp (if connected) or nhIp (if routed)
      const wantIp = r.code === 'C' ? targetIp : nhIp;
      const peers = net._getL2Peers(curDev, outIf);
      let nextHop = null;
      for (const p of peers) {
        const pst = net.state.get(p.peerDev);
        const pif = pst.model.interfaces.get(p.peerIf);
        if (pif?.ip === wantIp) {
          nextHop = { dev: p.peerDev, ifName: p.peerIf, ip: wantIp };
          break;
        }
        // Check HSRP active VIP on peer
        for (const h of pst.hsrp.values()) {
          if (h.ifName === p.peerIf && h.ip === wantIp && h.state === 'Active') {
            nextHop = { dev: p.peerDev, ifName: p.peerIf, ip: pif.ip };
            break;
          }
        }
        if (nextHop) break;
      }
      if (!nextHop) return { ok: false, hops, reason: 'arp-fail', at: curDev };

      // Inbound ACL check on nextHop
      const nhModel = net.state.get(nextHop.dev).model;
      const nhIface = nhModel.interfaces.get(nextHop.ifName);
      if (nhIface?.aclIn && !matchAclIp(nhModel, nhIface.aclIn, pktSrc, targetIp, 'icmp')) {
        return { ok: false, hops, reason: 'acl-in', at: nextHop.dev };
      }

      hops.push({ dev: nextHop.dev, ip: nextHop.ip });
      curDev = nextHop.dev;
      curVrf = nhIface?.vrf || 'default';
    }
    return { ok: false, hops, reason: 'ttl-exceeded' };
  };

  // Pick initial srcIp if not specified
  if (!srcIp) {
    const r = lookupRib(srcSt.ribs.get(vrf), dstIp);
    if (r?.outIf) srcIp = srcSt.model.interfaces.get(r.outIf)?.ip;
    if (!srcIp) {
      for (const [n, iface] of srcSt.model.interfaces) {
        if (srcSt.ifStatus.get(n) === 'up' && iface.vrf === vrf && iface.ip) {
          srcIp = iface.ip;
          break;
        }
      }
    }
  }

  const fwd = forward(srcDevId, dstIp, srcIp, vrf);
  if (!fwd.ok) return fwd;
  if (fwd.dstDev === srcDevId) return { ok: true, hops: fwd.hops, srcIp };

  // Verify return path (skip if source NAT is configured on an intermediate device, or check normal return)
  const rev = forward(fwd.dstDev, srcIp, dstIp, fwd.dstVrf || 'default');
  if (!rev.ok) {
    // Allow return if any hop had NAT overload
    const hasNat = fwd.hops.some((h) => net.state.get(h.dev)?.model.nat.rules.length > 0);
    if (!hasNat) return { ok: false, hops: fwd.hops, reason: 'no-return-route', at: rev.at };
  }
  return { ok: true, hops: fwd.hops, srcIp };
}

function findDevByIp(net, ip) {
  for (const [id, st] of net.state) {
    for (const [n, iface] of st.model.interfaces) {
      if (st.ifStatus.get(n) === 'up' && iface.ip === ip) return { dev: id, ifName: n };
    }
  }
  return null;
}
