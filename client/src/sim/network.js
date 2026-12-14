// Network container: owns Devices, topology, recompute, check evaluation, persistence.
import { walk } from './config.js';
import { Device } from './device.js';
import { recomputeNetwork, tracePath } from './routing.js';
import { normalizeIf, parsePrefix } from './util.js';

export class Network {
  constructor(topology, initialConfig = {}) {
    this.topology = topology;
    this.devices = new Map();
    this.state = new Map();

    // Collect physical interfaces per node from links
    const phys = new Map();
    for (const n of topology.nodes) phys.set(n.id, new Set());
    for (const l of topology.links) {
      if (phys.has(l.a)) phys.get(l.a).add(normalizeIf(l.ai) || l.ai);
      if (phys.has(l.b)) phys.get(l.b).add(normalizeIf(l.bi) || l.bi);
    }

    for (const n of topology.nodes) {
      const dev = new Device(this, { id: n.id, type: n.type, physicalIfs: [...phys.get(n.id)] });
      this.devices.set(n.id, dev);
    }

    for (const [id, cfg] of Object.entries(initialConfig || {})) {
      if (this.devices.has(id) && cfg) this.devices.get(id).loadConfig(cfg);
    }
    this.recompute();
  }

  device(id) {
    return this.devices.get(id) || null;
  }

  recompute() {
    recomputeNetwork(this);
  }

  runningConfig(id) {
    return this.devices.get(id)?.runningConfig() || '';
  }

  loadConfig(id, text) {
    const dev = this.devices.get(id);
    if (!dev) return;
    dev.loadConfig(text);
    this.recompute();
  }

  evaluate(check) {
    if (!check) return { pass: false, detail: 'Empty check' };
    if (check.type === 'custom' && typeof check.fn === 'function') {
      const pass = !!check.fn(this);
      return { pass, detail: pass ? 'Đạt' : 'Chưa đạt điều kiện kiểm tra' };
    }
    const dev = this.devices.get(check.device);
    const st = this.state.get(check.device);
    if (!dev || !st) return { pass: false, detail: `Không tìm thấy thiết bị ${check.device}` };

    switch (check.type) {
      case 'config': {
        const wantRe = typeof check.line === 'string' && check.line.startsWith('/') && check.line.endsWith('/')
          ? new RegExp(check.line.slice(1, -1), 'i')
          : null;
        let found = false;
        walk(dev.config.children, (n, path) => {
          if (check.section) {
            const secOk = path.some((p) => p.toLowerCase().startsWith(check.section.toLowerCase()));
            if (!secOk) return;
          }
          const ok = wantRe ? wantRe.test(n.text) : n.text.toLowerCase() === String(check.line).toLowerCase();
          if (ok) found = true;
        });
        const pass = check.absent ? !found : found;
        return {
          pass,
          detail: pass
            ? `${check.device}: cấu hình hợp lệ`
            : `${check.device}: ${check.absent ? 'vẫn còn' : 'thiếu'} dòng "${check.line}"${check.section ? ` trong ${check.section}` : ''}`,
        };
      }

      case 'interface': {
        const name = normalizeIf(check.name) || check.name;
        const actual = st.ifStatus.get(name) || 'missing';
        const pass = actual === check.status;
        return { pass, detail: `${check.device} ${name}: trạng thái ${actual} (cần ${check.status})` };
      }

      case 'route': {
        const vrf = check.vrf || 'default';
        const rib = st.ribs.get(vrf) || [];
        const { ip, len } = parsePrefix(check.prefix);
        const match = rib.find((r) => {
          if (r.net !== ip || r.len !== len) return false;
          if (check.protocol && r.code !== check.protocol) return false;
          if (check.nexthop && r.nexthop !== check.nexthop) return false;
          return true;
        });
        const pass = check.absent ? !match : !!match;
        return {
          pass,
          detail: pass
            ? `${check.device}: route ${check.prefix} đạt yêu cầu`
            : `${check.device}: ${check.absent ? 'vẫn có' : 'chưa có'} route ${check.prefix}${check.protocol ? ` (${check.protocol})` : ''}${check.nexthop ? ` via ${check.nexthop}` : ''}`,
        };
      }

      case 'neighbor': {
        let list = [];
        if (check.protocol === 'ospf') {
          list = st.ospfNeighbors.filter((n) => !check.neighbor || n.routerId === check.neighbor || n.peerIp === check.neighbor || n.peerDev === check.neighbor);
        } else if (check.protocol === 'eigrp') {
          list = st.eigrpNeighbors.filter((n) => !check.neighbor || n.peerIp === check.neighbor || n.peerDev === check.neighbor);
        } else if (check.protocol === 'bgp') {
          list = st.bgpNeighbors.filter((n) => n.state === (check.state || 'Established') && (!check.neighbor || n.peerIp === check.neighbor || n.peerDev === check.neighbor));
        }
        const pass = list.length > 0;
        return {
          pass,
          detail: pass
            ? `${check.device}: ${check.protocol.toUpperCase()} neighbor ${check.neighbor || ''} UP`
            : `${check.device}: chưa thấy ${check.protocol.toUpperCase()} neighbor ${check.neighbor || ''}`,
        };
      }

      case 'ping': {
        const r = tracePath(this, check.device, check.target, { source: check.source, vrf: check.vrf || 'default' });
        const want = check.expect !== false;
        const pass = r.ok === want;
        return {
          pass,
          detail: pass
            ? `${check.device} -> ${check.target}: ping ${want ? 'thành công' : 'đã bị chặn đúng yêu cầu'}`
            : `${check.device} -> ${check.target}: ping ${r.ok ? 'thành công nhưng lẽ ra phải bị chặn' : `thất bại (${r.reason}${r.at ? ' @ ' + r.at : ''})`}`,
        };
      }

      case 'stp-root': {
        const info = st.stp.get(Number(check.vlan));
        const pass = !!info?.isRoot;
        return {
          pass,
          detail: pass
            ? `${check.device} là Root Bridge của VLAN ${check.vlan}`
            : `Root của VLAN ${check.vlan} hiện là ${info?.rootId || 'chưa rõ'} (cần ${check.device})`,
        };
      }

      case 'hsrp-active': {
        const vlanIf = check.vlanIf ? normalizeIf(check.vlanIf) || check.vlanIf : null;
        let found = null;
        for (const h of st.hsrp.values()) {
          if (h.group === Number(check.group) && (!vlanIf || h.ifName === vlanIf)) {
            found = h;
            break;
          }
        }
        const pass = found?.state === 'Active';
        return {
          pass,
          detail: pass
            ? `${check.device} đang là HSRP Active (group ${check.group})`
            : `${check.device} HSRP group ${check.group}: trạng thái ${found?.state || 'chưa cấu hình'}`,
        };
      }

      case 'vlan': {
        const v = st.model.vlans.get(Number(check.vlan));
        const pass = !!v && (!check.name || v.name.toLowerCase() === check.name.toLowerCase());
        return {
          pass,
          detail: pass
            ? `${check.device}: VLAN ${check.vlan}${v?.name ? ` (${v.name})` : ''} đã tồn tại`
            : `${check.device}: thiếu VLAN ${check.vlan}${check.name ? ` tên ${check.name}` : ''}`,
        };
      }

      case 'trunk': {
        const name = normalizeIf(check.name) || check.name;
        const isTrunk = st.trunks.has(name);
        let allowOk = true;
        if (isTrunk && check.allowed) {
          const iface = st.model.interfaces.get(name);
          const want = Array.isArray(check.allowed) ? check.allowed : [check.allowed];
          allowOk = want.every((v) => !iface.allowedVlans || iface.allowedVlans.has(Number(v)));
        }
        const pass = isTrunk && allowOk;
        return {
          pass,
          detail: pass
            ? `${check.device} ${name}: trunk hoạt động`
            : `${check.device} ${name}: chưa phải trunk hoặc chưa cho phép VLAN ${check.allowed || ''}`,
        };
      }

      default:
        return { pass: false, detail: `Check type không hỗ trợ: ${check.type}` };
    }
  }

  toJSON() {
    const configs = {};
    for (const [id, dev] of this.devices) {
      configs[id] = dev.runningConfig();
    }
    return { topology: this.topology, configs };
  }

  static fromJSON(obj) {
    return new Network(obj.topology, obj.configs || {});
  }
}
