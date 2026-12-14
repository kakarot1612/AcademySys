// Mock EVE-NG Community Edition server (Express on :3999 + fake Telnet console on :32769)
// Usage: node scripts/mock-eve.js
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const IAC = 255;
const WILL = 251;
const DO = 253;
const OPT_ECHO = 1;
const OPT_SGA = 3;
const OPT_NAWS = 31;

export function startMockEve({
  httpPort = Number(process.env.MOCK_EVE_PORT || 3999),
  telnetPort = Number(process.env.MOCK_TELNET_PORT || 32769),
  username = 'admin',
  password = 'eve',
} = {}) {
  const SESSION_TOKEN = 'mock-session-12345';

  // In-memory EVE state
  const folders = new Set(['/']);
  const labs = new Map(); // labPath -> { path, name, file, networks: Map, nodes: Map, nextNetId, nextNodeId }
  let pushedConfigLines = [];

  // -------------------------------------------------------------------------
  // Fake Telnet console server
  // -------------------------------------------------------------------------
  const telnetServer = net.createServer((socket) => {
    let mode = 'exec'; // 'exec' | 'config'
    let lineBuf = '';

    // Send standard IAC negotiation (including DO NAWS which client should refuse)
    socket.write(
      Buffer.from([
        IAC, WILL, OPT_ECHO,
        IAC, WILL, OPT_SGA,
        IAC, DO, OPT_SGA,
        IAC, DO, OPT_NAWS,
      ]),
    );
    socket.write('\r\nPress RETURN to get started!\r\n');

    const prompt = () => (mode === 'config' ? 'R1(config)#' : 'R1#');

    function handleCommand(cmd) {
      const c = cmd.trim();
      if (!c) {
        socket.write(`\r\n${prompt()}`);
        return;
      }
      if (mode === 'exec') {
        if (/^terminal length 0$/i.test(c)) {
          socket.write(`\r\n${prompt()}`);
        } else if (/^sh(?:ow)?\s+run(?:ning-config)?$/i.test(c)) {
          const extra = pushedConfigLines.length ? pushedConfigLines.join('\r\n') + '\r\n!\r\n' : '';
          const cfg = [
            'Building configuration...',
            '',
            'Current configuration : 512 bytes',
            '!',
            'hostname R1',
            '!',
            'interface GigabitEthernet0/0',
            ' ip address 10.0.12.1 255.255.255.0',
            ' no shutdown',
            '!',
            extra + 'end',
          ].join('\r\n');
          socket.write(`\r\n${cfg}\r\n\r\n${prompt()}`);
        } else if (/^conf(?:ig(?:ure)?)?\s+t(?:erm(?:inal)?)?$/i.test(c)) {
          mode = 'config';
          socket.write(`\r\nEnter configuration commands, one per line.  End with CNTL/Z.\r\n${prompt()}`);
        } else {
          socket.write(`\r\n% Mock output for: ${c}\r\n${prompt()}`);
        }
      } else {
        if (/^end$/i.test(c) || /^exit$/i.test(c)) {
          mode = 'exec';
          socket.write(`\r\n${prompt()}`);
        } else {
          pushedConfigLines.push(c);
          socket.write(`\r\n${prompt()}`);
        }
      }
    }

    socket.on('data', (chunk) => {
      // Strip incoming IAC 3-byte negotiation replies
      const clean = [];
      for (let i = 0; i < chunk.length; i++) {
        if (chunk[i] === IAC) {
          i += 2; // skip cmd + opt
          continue;
        }
        clean.push(chunk[i]);
      }
      const str = Buffer.from(clean).toString('utf8');
      for (const ch of str) {
        if (ch === '\r' || ch === '\n') {
          if (ch === '\n' && lineBuf === '') continue;
          const cmd = lineBuf;
          lineBuf = '';
          handleCommand(cmd);
        } else {
          lineBuf += ch;
          socket.write(ch); // echo
        }
      }
    });
  });

  // -------------------------------------------------------------------------
  // Mock EVE-NG REST API
  // -------------------------------------------------------------------------
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const ok = (res, data = {}, message = 'ok') => res.json({ code: 200, status: 'success', message, data });
  const fail = (res, code, message) => res.status(code).json({ code, status: 'fail', message });

  function requireAuth(req, res, next) {
    const cookie = String(req.headers.cookie || '');
    if (!cookie.includes(`unetlab_session=${SESSION_TOKEN}`)) {
      return fail(res, 412, 'User is not logged in');
    }
    next();
  }

  app.post('/api/auth/login', (req, res) => {
    const { username: u, password: p } = req.body || {};
    if (u !== username || p !== password) {
      return fail(res, 400, 'Invalid username or password');
    }
    res.setHeader('Set-Cookie', `unetlab_session=${SESSION_TOKEN}; Path=/; HttpOnly`);
    return ok(res, {}, 'User logged in');
  });

  app.get('/api/auth/logout', (_req, res) => {
    res.setHeader('Set-Cookie', 'unetlab_session=deleted; Path=/; Max-Age=0');
    return ok(res, {}, 'User logged out');
  });

  app.get('/api/status', requireAuth, (_req, res) => {
    return ok(res, { version: '5.0.1-19-mock', qemu_version: '5.2.0' });
  });

  app.get('/api/list/templates/', requireAuth, (_req, res) => {
    return ok(res, {
      vios: 'Cisco vIOS Router',
      viosl2: 'Cisco vIOS Switch',
      vpcs: 'Virtual PC (VPCS)',
      csr1000v: 'Cisco CSR 1000V.missing',
    });
  });

  app.get('/api/list/templates/:tpl', requireAuth, (req, res) => {
    const tpl = req.params.tpl;
    const defs = {
      vios: {
        options: {
          type: { value: 'qemu' },
          image: {
            value: 'vios-adventerprisek9-m.SPA.159-3.M6',
            list: { 'vios-adventerprisek9-m.SPA.159-3.M6': 'vios-adventerprisek9-m.SPA.159-3.M6' },
          },
          ram: { value: 512 },
          cpu: { value: 1 },
          ethernet: { value: 4 },
          icon: { value: 'Router.png' },
        },
      },
      viosl2: {
        options: {
          type: { value: 'qemu' },
          image: {
            value: 'viosl2-adventerprisek9-m.SSA.high_iron_20200929',
            list: { 'viosl2-adventerprisek9-m.SSA.high_iron_20200929': 'viosl2-adventerprisek9-m.SSA.high_iron_20200929' },
          },
          ram: { value: 768 },
          cpu: { value: 1 },
          ethernet: { value: 8 },
          icon: { value: 'Switch L3.png' },
        },
      },
      vpcs: {
        options: {
          type: { value: 'vpcs' },
          icon: { value: 'Desktop.png' },
        },
      },
    };
    if (!defs[tpl]) return fail(res, 404, `Template ${tpl} not found`);
    return ok(res, defs[tpl]);
  });

  // Folders
  app.get('/api/folders/*', requireAuth, (req, res) => {
    let f = '/' + (req.params[0] || '').replace(/\/+$/, '');
    if (f !== '/' && !folders.has(f)) return fail(res, 404, `Folder ${f} not found`);
    const subFolders = [];
    for (const candidate of folders) {
      if (candidate === f) continue;
      const parent = candidate.replace(/\/[^/]+$/, '') || '/';
      if (parent === f) {
        subFolders.push({ name: candidate.split('/').pop(), path: candidate });
      }
    }
    const folderLabs = [];
    for (const lab of labs.values()) {
      const parent = lab.path.replace(/\/[^/]+$/, '') || '/';
      if (parent === f) {
        folderLabs.push({ file: lab.file, path: lab.path, mtime: lab.mtime });
      }
    }
    return ok(res, { folders: subFolders, labs: folderLabs });
  });

  app.post('/api/folders', requireAuth, (req, res) => {
    const { path: parent = '/', name } = req.body || {};
    if (!name) return fail(res, 400, 'Missing folder name');
    const normParent = parent === '/' ? '' : String(parent).replace(/\/+$/, '');
    const full = `${normParent}/${name}`;
    folders.add(full);
    return ok(res, { path: full }, 'Folder created');
  });

  // Create lab
  app.post('/api/labs', requireAuth, (req, res) => {
    const { path: folder = '/', name } = req.body || {};
    if (!name) return fail(res, 400, 'Missing lab name');
    const normFolder = folder === '/' ? '' : String(folder).replace(/\/+$/, '');
    const file = name.endsWith('.unl') ? name : `${name}.unl`;
    const labPath = `${normFolder}/${file}`;
    labs.set(labPath, {
      path: labPath,
      name,
      file,
      mtime: new Date().toISOString(),
      networks: new Map(),
      nodes: new Map(),
      configs: new Map(),
      nextNetId: 1,
      nextNodeId: 1,
    });
    return ok(res, { path: labPath }, 'Lab created');
  });

  // Lab sub-routes (Express regex to handle nested paths with .unl)
  app.all(/^\/api\/labs(\/.+\.unl)(?:\/(.*))?$/, requireAuth, (req, res) => {
    const labPath = decodeURIComponent(req.params[0]);
    const rest = req.params[1] || '';
    const lab = labs.get(labPath);

    if (!lab) return fail(res, 404, `Lab ${labPath} not found`);

    // DELETE /api/labs/<labPath>
    if (req.method === 'DELETE' && !rest) {
      labs.delete(labPath);
      return ok(res, {}, 'Lab deleted');
    }

    // POST /api/labs/<labPath>/networks
    if (req.method === 'POST' && rest === 'networks') {
      const id = lab.nextNetId++;
      lab.networks.set(id, { id, ...req.body });
      return ok(res, { id }, 'Network added');
    }

    // GET /api/labs/<labPath>/nodes
    if (req.method === 'GET' && rest === 'nodes') {
      const out = {};
      for (const [id, n] of lab.nodes.entries()) {
        out[String(id)] = n;
      }
      return ok(res, out);
    }

    // POST /api/labs/<labPath>/nodes
    if (req.method === 'POST' && rest === 'nodes') {
      const id = lab.nextNodeId++;
      const node = {
        id,
        name: req.body?.name || `Node${id}`,
        type: req.body?.type || 'qemu',
        template: req.body?.template || 'vios',
        status: 0,
        // Intentionally return 127.0.0.1 to verify host substitution
        url: `telnet://127.0.0.1:${telnetPort}`,
        interfaces: {},
      };
      lab.nodes.set(id, node);
      return ok(res, { id }, 'Node added');
    }

    // GET /api/labs/<labPath>/nodes/(start|stop|wipe)
    let m;
    if (req.method === 'GET' && (m = rest.match(/^nodes\/(start|stop|wipe)$/))) {
      const action = m[1];
      for (const n of lab.nodes.values()) {
        n.status = action === 'start' ? 2 : 0;
      }
      return ok(res, {}, `All nodes ${action}`);
    }

    // GET /api/labs/<labPath>/nodes/:id/(start|stop|wipe)
    if (req.method === 'GET' && (m = rest.match(/^nodes\/(\d+)\/(start|stop|wipe)$/))) {
      const node = lab.nodes.get(Number(m[1]));
      if (!node) return fail(res, 404, 'Node not found');
      node.status = m[2] === 'start' ? 2 : 0;
      return ok(res, {}, `Node ${m[2]}`);
    }

    // PUT /api/labs/<labPath>/nodes/:id/interfaces
    if (req.method === 'PUT' && (m = rest.match(/^nodes\/(\d+)\/interfaces$/))) {
      const node = lab.nodes.get(Number(m[1]));
      if (!node) return fail(res, 404, 'Node not found');
      Object.assign(node.interfaces, req.body || {});
      return ok(res, {}, 'Interfaces updated');
    }

    // PUT /api/labs/<labPath>/nodes/:id
    if (req.method === 'PUT' && (m = rest.match(/^nodes\/(\d+)$/))) {
      const node = lab.nodes.get(Number(m[1]));
      if (!node) return fail(res, 404, 'Node not found');
      Object.assign(node, req.body || {});
      return ok(res, {}, 'Node updated');
    }

    // PUT /api/labs/<labPath>/configs/:id
    if (req.method === 'PUT' && (m = rest.match(/^configs\/(\d+)$/))) {
      lab.configs.set(Number(m[1]), req.body?.data || '');
      return ok(res, {}, 'Config saved');
    }

    return fail(res, 404, `Unknown mock EVE route: ${req.method} ${req.path}`);
  });

  const httpServer = http.createServer(app);

  return new Promise((resolve, reject) => {
    telnetServer.on('error', reject);
    httpServer.on('error', reject);

    telnetServer.listen(telnetPort, '127.0.0.1', () => {
      httpServer.listen(httpPort, '127.0.0.1', () => {
        resolve({
          httpPort,
          telnetPort,
          url: `http://127.0.0.1:${httpPort}`,
          async close() {
            await new Promise((r) => httpServer.close(r));
            await new Promise((r) => telnetServer.close(r));
          },
        });
      });
    });
  });
}

// Run standalone when invoked directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const mock = await startMockEve();
  console.log(`[mock-eve] HTTP API listening on ${mock.url}`);
  console.log(`[mock-eve] Fake Telnet console listening on 127.0.0.1:${mock.telnetPort}`);
}
