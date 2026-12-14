// EVE-NG Community Edition REST API client
//
// Reference (EVE-NG CE "unetlab" API):
//   POST   /api/auth/login              {username,password,html5:"-1"} -> cookie unetlab_session
//   GET    /api/auth/logout
//   GET    /api/status                  -> data.version
//   GET    /api/list/templates/         -> data {id: "Name" | "Name.missing"}
//   GET    /api/list/templates/{tpl}    -> data.options.{image.list, ram.value, cpu.value, ethernet.value, icon.value...}
//   GET    /api/folders/{path}          -> data.folders [{name,path}], data.labs [{file,path}]
//   POST   /api/folders                 {path,name}
//   POST   /api/labs                    {path,name,version,author,description,body}
//   DELETE /api/labs/{path}.unl
//   POST   /api/labs/{lab}/networks     {type,name,left,top,visibility} -> data.id
//   POST   /api/labs/{lab}/nodes        {type,template,image,name,...}  -> data.id
//   PUT    /api/labs/{lab}/nodes/{id}   {id, config:"1", ...}
//   PUT    /api/labs/{lab}/nodes/{id}/interfaces {"<ethIndex>": networkId}
//   PUT    /api/labs/{lab}/configs/{id} {id,data}
//   GET    /api/labs/{lab}/nodes        -> data {id: {id,name,status,url,template,type,...}}
//   GET    /api/labs/{lab}/nodes/{id}/start|stop|wipe ,  /api/labs/{lab}/nodes/start|stop|wipe
import { normalizeFolder } from './settings.js';

// ---------------------------------------------------------------------------
// fetch implementation: allow self-signed HTTPS for EVE requests only
// ---------------------------------------------------------------------------
let fetchImpl = globalThis.fetch;
let insecureDispatcher = null;
let tlsFallbackWarned = false;
try {
  const undici = await import('undici');
  insecureDispatcher = new undici.Agent({ connect: { rejectUnauthorized: false } });
  if (typeof undici.fetch === 'function') fetchImpl = undici.fetch; // matching dispatcher version
} catch {
  insecureDispatcher = null;
}

function enableTlsFallback() {
  if (insecureDispatcher || tlsFallbackWarned) return;
  tlsFallbackWarned = true;
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  console.warn(
    '[eve] Gói "undici" không có sẵn: đặt NODE_TLS_REJECT_UNAUTHORIZED=0 để chấp nhận chứng chỉ tự ký của EVE-NG ' +
      '(áp dụng cho toàn bộ process). Cài "undici" để giới hạn chỉ cho EVE-NG.',
  );
}

export class EveError extends Error {
  constructor(message, status = 502, extra = {}) {
    super(message);
    this.name = 'EveError';
    this.status = status;
    Object.assign(this, extra);
  }
}

/** Encode each segment of a lab path: '/CCNP/my lab.unl' -> '/CCNP/my%20lab.unl' */
export function encodeLabPath(p) {
  let s = String(p || '').trim().replace(/\\/g, '/');
  if (!s.startsWith('/')) s = '/' + s;
  return s
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function normalizeEveUrl(url) {
  let u = String(url || '').trim();
  if (!u) throw new EveError('Thiếu địa chỉ EVE-NG', 400);
  if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
  let parsed;
  try {
    parsed = new URL(u);
  } catch {
    throw new EveError(`Địa chỉ EVE-NG không hợp lệ: ${url}`, 400);
  }
  let pathname = parsed.pathname.replace(/\/+$/, '').replace(/\/api$/i, '');
  return `${parsed.protocol}//${parsed.host}${pathname}`;
}

/** Sanitize a lab id into an EVE lab name (file name without .unl). */
export function eveLabName(id) {
  return String(id || 'lab')
    .replace(/[^A-Za-z0-9_\-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'lab';
}

export function labPathFor(folder, labId) {
  const f = normalizeFolder(folder);
  return `${f === '/' ? '' : f}/${eveLabName(labId)}.unl`;
}

// ---------------------------------------------------------------------------
// Interface / config helpers
// ---------------------------------------------------------------------------

/**
 * Map an IOS interface name to the EVE ethernet index.
 *  router (vios):   Gi0/0..0/3 -> 0..3
 *  switch (viosl2): Gi0/0..0/3 -> 0..3, Gi1/0..1/3 -> 4..7  (slot*4 + port)
 *  pc / vpcs:       anything  -> 0
 */
export function eveInterfaceIndex(nodeType, ifName, eveType = 'qemu') {
  if (nodeType === 'pc' && eveType === 'vpcs') return 0;
  const name = String(ifName || '').trim();
  const m = name.match(/(\d+)\/(\d+)$/);
  if (m) return Number(m[1]) * 4 + Number(m[2]);
  const single = name.match(/(\d+)$/); // e.g. eth0
  if (single) return Number(single[1]);
  if (nodeType === 'pc') return 0;
  throw new EveError(`Không ánh xạ được interface "${ifName}" sang EVE-NG`, 400);
}

function maskToLen(mask) {
  const parts = String(mask).split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => !(p >= 0 && p <= 255))) return null;
  let bits = 0;
  for (const p of parts) bits += (p >>> 0).toString(2).replace(/0/g, '').length;
  return bits;
}

/** Translate a Cisco-style PC config to VPCS startup syntax. */
export function toVpcsConfig(name, iosText) {
  const lines = String(iosText || '').split(/\r?\n/);
  let ip = null;
  let len = null;
  let gw = null;
  let dhcp = false;
  for (const raw of lines) {
    const l = raw.trim();
    let m;
    if ((m = l.match(/^ip address (\d+\.\d+\.\d+\.\d+) (\d+\.\d+\.\d+\.\d+)/i))) {
      if (!ip) {
        ip = m[1];
        len = maskToLen(m[2]);
      }
    } else if (/^ip address dhcp/i.test(l)) {
      dhcp = true;
    } else if ((m = l.match(/^ip default-gateway (\d+\.\d+\.\d+\.\d+)/i))) {
      gw = m[1];
    } else if (!gw && (m = l.match(/^ip route 0\.0\.0\.0 0\.0\.0\.0 (\d+\.\d+\.\d+\.\d+)/i))) {
      gw = m[1];
    }
  }
  const out = [`set pcname ${name}`];
  if (ip && len != null) out.push(`ip ${ip}/${len}${gw ? ' ' + gw : ''}`);
  else if (dhcp) out.push('ip dhcp');
  return out.join('\n') + '\n';
}

/** Ensure an IOS startup config has a hostname and ends with `end`. */
export function toIosStartupConfig(name, iosText) {
  let text = String(iosText || '').replace(/\r\n/g, '\n').trimEnd();
  if (!/^hostname\s+/m.test(text)) text = `hostname ${name}\n!\n` + text;
  if (!/(^|\n)end\s*$/.test(text)) text += '\n!\nend';
  return text + '\n';
}

function asArray(v) {
  if (!v) return [];
  return Array.isArray(v) ? v : Object.values(v);
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------
export class EveClient {
  constructor() {
    this.reset();
  }

  reset() {
    this.url = '';
    this.username = '';
    this.password = '';
    this.cookie = '';
    this.connected = false;
    this.eveVersion = '';
    this.templateCache = new Map();
  }

  /** Hostname of the EVE server (for console URL substitution). */
  get host() {
    try {
      return new URL(this.url).hostname;
    } catch {
      return '';
    }
  }

  async connect(url, username, password) {
    const normUrl = normalizeEveUrl(url);
    if (!username) throw new EveError('Thiếu tên đăng nhập EVE-NG', 400);
    const prev = { url: this.url, username: this.username, password: this.password, cookie: this.cookie };
    this.url = normUrl;
    this.username = username;
    this.password = password || '';
    this.cookie = '';
    this.templateCache = new Map();
    try {
      await this.login();
      const st = await this.status();
      this.eveVersion = st?.version || '';
      this.connected = true;
      return { url: this.url, username: this.username, eveVersion: this.eveVersion };
    } catch (err) {
      // restore previous state if any
      Object.assign(this, prev);
      if (!prev.cookie) this.connected = false;
      if (err instanceof EveError && err.status === 400) throw err;
      throw new EveError(`Không đăng nhập được EVE-NG: ${err.message}`, err.status || 502);
    }
  }

  async login() {
    const res = await this.raw('POST', '/api/auth/login', {
      username: this.username,
      password: this.password,
      html5: '-1', // native console => node.url = telnet://host:port
    });
    if (!res.ok) {
      const msg = res.json?.message || `HTTP ${res.status}`;
      throw new EveError(
        res.status === 400 || res.status === 401 || res.status === 403 ? `Sai tài khoản hoặc mật khẩu (${msg})` : msg,
        res.status === 400 || res.status === 401 || res.status === 403 ? 401 : 502,
      );
    }
    if (!this.cookie) throw new EveError('EVE-NG không trả về cookie phiên đăng nhập', 502);
  }

  async logout() {
    if (this.cookie) {
      try {
        await this.raw('GET', '/api/auth/logout', undefined, { timeoutMs: 5000 });
      } catch {
        /* ignore */
      }
    }
    this.reset();
  }

  /** Low level request: returns { ok, status, json }, never throws on HTTP errors. */
  async raw(method, apiPath, body, { timeoutMs = 20000 } = {}) {
    if (!this.url) throw new EveError('Chưa kết nối EVE-NG', 409);
    const target = this.url + apiPath;
    const headers = { Accept: 'application/json' };
    if (this.cookie) headers.Cookie = this.cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const opts = {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'manual',
    };
    if (target.startsWith('https:')) {
      if (insecureDispatcher) opts.dispatcher = insecureDispatcher;
      else enableTlsFallback();
    }
    let res;
    try {
      res = await fetchImpl(target, opts);
    } catch (err) {
      const cause = err?.cause?.code || err?.cause?.message || err?.message || String(err);
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        throw new EveError(`EVE-NG không phản hồi (quá thời gian ${Math.round(timeoutMs / 1000)}s): ${target}`, 504);
      }
      throw new EveError(`Không kết nối được tới EVE-NG tại ${this.url} (${cause})`, 502);
    }
    // session cookie
    const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const sc of setCookies) {
      const m = sc.match(/^\s*unetlab_session=([^;]*)/);
      if (m) this.cookie = m[1] && m[1] !== 'deleted' ? `unetlab_session=${m[1]}` : '';
    }
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (json === null && text && res.ok) {
      throw new EveError(`Phản hồi từ ${target} không phải JSON — địa chỉ có đúng là EVE-NG không?`, 502);
    }
    return { ok: res.ok && json?.status !== 'fail' && json?.status !== 'error', status: res.status, json };
  }

  /** Authenticated request with auto re-login on 401/412. Returns json.data. */
  async request(method, apiPath, body, { retry = true, timeoutMs } = {}) {
    if (!this.connected && !this.cookie) throw new EveError('Chưa kết nối EVE-NG', 409);
    let r = await this.raw(method, apiPath, body, { timeoutMs });
    if ((r.status === 401 || r.status === 412) && retry && this.username) {
      try {
        await this.login();
      } catch (err) {
        this.connected = false;
        throw new EveError(`Phiên EVE-NG hết hạn và không đăng nhập lại được: ${err.message}`, 401);
      }
      r = await this.raw(method, apiPath, body, { timeoutMs });
    }
    if (!r.ok) {
      const msg = r.json?.message || `HTTP ${r.status}`;
      throw new EveError(`EVE-NG báo lỗi: ${msg}`, r.status === 404 ? 404 : 502, { eveStatus: r.status });
    }
    return r.json?.data;
  }

  // ----- simple API helpers -----
  status() {
    return this.request('GET', '/api/status', undefined, { timeoutMs: 10000 });
  }

  async listTemplates() {
    const data = (await this.request('GET', '/api/list/templates/')) || {};
    const list = Object.entries(data).map(([id, name]) => {
      const missing = /\.missing$/.test(String(name));
      return { id, name: String(name).replace(/\.missing$/, ''), missing };
    });
    list.sort((a, b) => Number(a.missing) - Number(b.missing) || a.name.localeCompare(b.name));
    return list;
  }

  async templateInfo(template) {
    if (this.templateCache.has(template)) return this.templateCache.get(template);
    const data = await this.request('GET', `/api/list/templates/${encodeURIComponent(template)}`);
    this.templateCache.set(template, data || {});
    return data || {};
  }

  async listImages(template) {
    const info = await this.templateInfo(template);
    const list = info?.options?.image?.list;
    if (!list) return [];
    return Array.isArray(list) ? list.map(String) : Object.keys(list);
  }

  async listFolder(folder = '/') {
    const f = normalizeFolder(folder);
    const data = await this.request('GET', `/api/folders${f === '/' ? '/' : encodeLabPath(f)}`);
    return {
      folders: asArray(data?.folders).filter((x) => x && x.name !== '..'),
      labs: asArray(data?.labs),
    };
  }

  async ensureFolder(folder) {
    const f = normalizeFolder(folder);
    if (f === '/') return;
    const parts = f.split('/').filter(Boolean);
    let parent = '/';
    for (const name of parts) {
      const { folders } = await this.listFolder(parent);
      const exists = folders.some((x) => x.name === name);
      if (!exists) await this.request('POST', '/api/folders', { path: parent, name });
      parent = parent === '/' ? `/${name}` : `${parent}/${name}`;
    }
  }

  async listLabs(folder) {
    const f = normalizeFolder(folder);
    let labs;
    try {
      ({ labs } = await this.listFolder(f));
    } catch (err) {
      if (err.status === 404) return [];
      throw err;
    }
    return labs
      .filter((l) => /\.unl$/i.test(l.file || l.path || ''))
      .map((l) => ({
        file: l.file || String(l.path).split('/').pop(),
        path: l.path || `${f === '/' ? '' : f}/${l.file}`,
        mtime: l.mtime,
      }));
  }

  async labExists(labPath) {
    const folder = labPath.replace(/\/[^/]*$/, '') || '/';
    const file = labPath.split('/').pop();
    const labs = await this.listLabs(folder);
    return labs.some((l) => l.file === file);
  }

  createLab(folder, name, { description = '', body = '' } = {}) {
    return this.request('POST', '/api/labs', {
      path: normalizeFolder(folder),
      name,
      version: '1',
      author: 'CCNP Lab Academy',
      description: String(description).slice(0, 250),
      body: String(body).slice(0, 4000),
    });
  }

  async deleteLab(labPath) {
    try {
      await this.request('GET', `/api/labs${encodeLabPath(labPath)}/nodes/stop`, undefined, { timeoutMs: 60000 });
    } catch {
      /* lab may have no nodes / not exist */
    }
    return this.request('DELETE', `/api/labs${encodeLabPath(labPath)}`);
  }

  async addNetwork(labPath, net) {
    const data = await this.request('POST', `/api/labs${encodeLabPath(labPath)}/networks`, net);
    return data?.id;
  }

  async addNode(labPath, node) {
    const data = await this.request('POST', `/api/labs${encodeLabPath(labPath)}/nodes`, node);
    const id = data?.id ?? (Array.isArray(data?.ids) ? data.ids[0] : undefined);
    if (id === undefined) throw new EveError(`EVE-NG không trả về id cho node ${node.name}`);
    return id;
  }

  editNode(labPath, id, patch) {
    return this.request('PUT', `/api/labs${encodeLabPath(labPath)}/nodes/${id}`, { id, ...patch });
  }

  setInterfaces(labPath, id, map) {
    return this.request('PUT', `/api/labs${encodeLabPath(labPath)}/nodes/${id}/interfaces`, map);
  }

  async setStartupConfig(labPath, id, data) {
    await this.request('PUT', `/api/labs${encodeLabPath(labPath)}/configs/${id}`, { id, data });
    // boot from the exported startup-config
    await this.editNode(labPath, id, { config: '1' });
  }

  async getNodesRaw(labPath) {
    const data = await this.request('GET', `/api/labs${encodeLabPath(labPath)}/nodes`);
    return asArray(data);
  }

  /** { R1: { id, status, console, template, type } } */
  async getNodes(labPath) {
    const nodes = await this.getNodesRaw(labPath);
    const out = {};
    for (const n of nodes) {
      out[n.name] = {
        id: Number(n.id),
        status: Number(n.status ?? 0),
        console: n.url || '',
        template: n.template || '',
        type: n.type || '',
      };
    }
    return out;
  }

  async findNode(labPath, nodeName) {
    const nodes = await this.getNodes(labPath);
    const node = nodes[nodeName];
    if (!node) throw new EveError(`Không tìm thấy node "${nodeName}" trong lab ${labPath}`, 404);
    return { name: nodeName, ...node };
  }

  /** action: start | stop | wipe ; nodeName optional (all nodes). */
  async nodeAction(labPath, action, nodeName) {
    if (!['start', 'stop', 'wipe'].includes(action)) throw new EveError(`Thao tác không hợp lệ: ${action}`, 400);
    const base = `/api/labs${encodeLabPath(labPath)}/nodes`;
    if (nodeName) {
      const node = await this.findNode(labPath, nodeName);
      await this.request('GET', `${base}/${node.id}/${action}`, undefined, { timeoutMs: 60000 });
    } else {
      await this.request('GET', `${base}/${action}`, undefined, { timeoutMs: 120000 });
    }
    return this.getNodes(labPath);
  }

  /** Resolve the telnet console of a node -> { host, port, status, template } */
  async resolveConsole(labPath, nodeName, fallbackHost) {
    const node = await this.findNode(labPath, nodeName);
    if (!node.status) throw new EveError(`Node ${nodeName} đang tắt — hãy Start node trước`, 409);
    let host = '';
    let port = 0;
    try {
      const u = new URL(node.console);
      host = u.hostname;
      port = Number(u.port);
    } catch {
      const m = String(node.console).match(/([^/:]*):(\d+)\s*$/);
      if (m) {
        host = m[1];
        port = Number(m[2]);
      }
    }
    if (!port) throw new EveError(`Node ${nodeName} không có console telnet (url: "${node.console}")`, 502);
    if (!host || ['127.0.0.1', 'localhost', '0.0.0.0', '::1', '[::1]'].includes(host)) {
      host = fallbackHost || this.host;
    }
    return { host, port, status: node.status, template: node.template, type: node.type };
  }

  // -------------------------------------------------------------------------
  // Deploy a lab definition
  // -------------------------------------------------------------------------
  async deployLab(lab, settings = {}, { start = true, overwrite = true } = {}) {
    if (!lab || !lab.id) throw new EveError('Thiếu lab.id', 400);
    const topo = lab.topology || {};
    const tNodes = Array.isArray(topo.nodes) ? topo.nodes : [];
    const tLinks = Array.isArray(topo.links) ? topo.links : [];
    if (!tNodes.length) throw new EveError('Lab không có node nào trong topology', 400);

    const folder = normalizeFolder(settings.folder || '/CCNP');
    const name = eveLabName(lab.id);
    const labPath = labPathFor(folder, lab.id);

    await this.ensureFolder(folder);
    if (await this.labExists(labPath)) {
      if (!overwrite) throw new EveError(`Lab ${labPath} đã tồn tại trên EVE-NG`, 409);
      await this.deleteLab(labPath);
    }
    await this.createLab(folder, name, {
      description: lab.title || lab.id,
      body: String(lab.description || '').replace(/[`*#>]/g, ''),
    });

    const pos = (v, d) => Math.round((Number(v) || d) * 1.5 + 60);

    // --- node definitions
    const nodeDefs = {};
    for (const n of tNodes) {
      const kind = n.type === 'switch' ? 'switch' : n.type === 'pc' ? 'pc' : 'router';
      const template =
        (kind === 'router' && settings.routerTemplate) ||
        (kind === 'switch' && settings.switchTemplate) ||
        (kind === 'pc' && settings.pcTemplate) ||
        (kind === 'router' ? 'vios' : kind === 'switch' ? 'viosl2' : 'vpcs');
      const eveType = template === 'vpcs' ? 'vpcs' : 'qemu';
      const imageSetting =
        kind === 'router' ? settings.routerImage : kind === 'switch' ? settings.switchImage : settings.pcImage;
      nodeDefs[n.id] = { topo: n, kind, template, eveType, imageSetting, ifMap: {} };
    }

    // --- interface usage (to size ethernet count)
    for (const l of tLinks) {
      for (const [nid, ifn] of [
        [l.a, l.ai],
        [l.b, l.bi],
      ]) {
        const d = nodeDefs[nid];
        if (!d) throw new EveError(`Link tham chiếu node không tồn tại: ${nid}`, 400);
        d.maxIdx = Math.max(d.maxIdx ?? -1, eveInterfaceIndex(d.kind, ifn, d.eveType));
      }
    }

    // --- networks (one bridge per link, hidden => direct p2p line)
    for (const [i, l] of tLinks.entries()) {
      const a = nodeDefs[l.a].topo;
      const b = nodeDefs[l.b].topo;
      const netId = await this.addNetwork(labPath, {
        type: 'bridge',
        name: `${l.a}-${l.b}`.slice(0, 30) || `Net${i + 1}`,
        left: pos(((Number(a.x) || 0) + (Number(b.x) || 0)) / 2, 100),
        top: pos(((Number(a.y) || 0) + (Number(b.y) || 0)) / 2, 100),
        visibility: 0,
      });
      nodeDefs[l.a].ifMap[eveInterfaceIndex(nodeDefs[l.a].kind, l.ai, nodeDefs[l.a].eveType)] = netId;
      nodeDefs[l.b].ifMap[eveInterfaceIndex(nodeDefs[l.b].kind, l.bi, nodeDefs[l.b].eveType)] = netId;
    }

    // --- nodes
    const initial = lab.initialConfig || {};
    for (const [nid, d] of Object.entries(nodeDefs)) {
      const n = d.topo;
      let payload;
      if (d.eveType === 'vpcs') {
        payload = {
          type: 'vpcs',
          template: 'vpcs',
          name: nid,
          left: pos(n.x, 100),
          top: pos(n.y, 100),
          icon: 'Desktop.png',
          config: '0',
          delay: 0,
        };
      } else {
        let info;
        try {
          info = await this.templateInfo(d.template);
        } catch (err) {
          throw new EveError(`Template "${d.template}" không dùng được trên EVE-NG (${err.message})`, err.status || 502);
        }
        const o = info?.options || {};
        const images = o.image?.list ? (Array.isArray(o.image.list) ? o.image.list : Object.keys(o.image.list)) : [];
        const image = d.imageSetting || o.image?.value || images[0];
        if (!image) {
          throw new EveError(
            `EVE-NG chưa có image cho template "${d.template}" (cần thư mục /opt/unetlab/addons/qemu/${d.template}-...)`,
            400,
          );
        }
        const defEth = Number(o.ethernet?.value) || (d.kind === 'switch' ? 8 : 4);
        const ethernet = Math.max(defEth, (d.maxIdx ?? -1) + 1);
        payload = {
          type: o.type?.value || 'qemu',
          template: d.template,
          image,
          name: nid,
          left: pos(n.x, 100),
          top: pos(n.y, 100),
          ram: Number(o.ram?.value) || (d.kind === 'switch' ? 768 : 512),
          cpu: Number(o.cpu?.value) || 1,
          ethernet,
          console: 'telnet',
          config: '0',
          icon: o.icon?.value || (d.kind === 'switch' ? 'Switch L3.png' : 'Router.png'),
          delay: 0,
        };
        for (const k of ['qemu_options', 'qemu_version', 'qemu_arch', 'qemu_nic']) {
          if (o[k]?.value !== undefined && o[k]?.value !== '') payload[k] = o[k].value;
        }
      }
      d.id = await this.addNode(labPath, payload);

      if (Object.keys(d.ifMap).length) {
        const map = {};
        for (const [idx, netId] of Object.entries(d.ifMap)) map[String(idx)] = netId;
        await this.setInterfaces(labPath, d.id, map);
      }

      const cfgText = initial[nid];
      let startup = null;
      if (d.eveType === 'vpcs') startup = toVpcsConfig(nid, cfgText || '');
      else startup = toIosStartupConfig(nid, cfgText || '');
      if (startup) await this.setStartupConfig(labPath, d.id, startup);
    }

    if (start) await this.nodeAction(labPath, 'start');
    const nodes = await this.getNodes(labPath);
    return { labPath, nodes };
  }
}
