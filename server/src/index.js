// CCNP Lab Academy — Express backend + EVE-NG proxy + Telnet<->WebSocket console bridge
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { EveClient, EveError, normalizeEveUrl } from './eve.js';
import { LAB_SETTING_KEYS, labSettings, loadSettings, normalizeFolder, updateSettings } from './settings.js';
import { getRunningConfig, pushConfig } from './telnet.js';
import { attachConsoleWs } from './console-ws.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'package.json'), 'utf8').replace(/^\uFEFF/, ''));

export function createServerApp() {
  const app = express();
  const eve = new EveClient();

  app.use(express.json({ limit: '5mb' }));

  const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  // ---- Health ----
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, version: pkg.version });
  });

  // ---- EVE-NG Auth & Status ----
  app.get('/api/eve/status', (_req, res) => {
    const saved = loadSettings();
    res.json({
      ok: true,
      connected: eve.connected,
      url: eve.connected ? eve.url : saved.eve.url || '',
      username: eve.connected ? eve.username : saved.eve.username || '',
      eveVersion: eve.connected ? eve.eveVersion : '',
      remember: Boolean(saved.eve.remember),
      hasSavedPassword: Boolean(saved.eve.password),
    });
  });

  app.post(
    '/api/eve/connect',
    asyncRoute(async (req, res) => {
      const { url, username, password, remember = false } = req.body || {};
      const saved = loadSettings();
      let effectivePassword = password;
      if (!effectivePassword && saved.eve.password && url && username) {
        try {
          if (normalizeEveUrl(url) === saved.eve.url && username === saved.eve.username) {
            effectivePassword = saved.eve.password;
          }
        } catch {
          // Let eve.connect report the invalid URL error
        }
      }

      const info = await eve.connect(url, username, effectivePassword || '');
      updateSettings({
        eve: {
          url: info.url,
          username: info.username,
          password: remember ? effectivePassword || '' : '',
          remember: Boolean(remember),
        },
      });
      res.json({ ok: true, connected: true, ...info });
    }),
  );

  app.post(
    '/api/eve/disconnect',
    asyncRoute(async (_req, res) => {
      await eve.logout();
      res.json({ ok: true, connected: false });
    }),
  );

  // ---- Templates, Images & Settings ----
  app.get(
    '/api/eve/templates',
    asyncRoute(async (_req, res) => {
      const templates = await eve.listTemplates();
      res.json({ ok: true, templates });
    }),
  );

  app.get(
    '/api/eve/images',
    asyncRoute(async (req, res) => {
      const template = String(req.query.template || '').trim();
      if (!template) throw new EveError('Thiếu tham số template', 400);
      const images = await eve.listImages(template);
      res.json({ ok: true, template, images });
    }),
  );

  app.get('/api/eve/settings', (_req, res) => {
    res.json({ ok: true, ...labSettings() });
  });

  app.put('/api/eve/settings', (req, res) => {
    const body = req.body || {};
    const patch = {};
    for (const k of LAB_SETTING_KEYS) {
      if (body[k] !== undefined) {
        patch[k] = k === 'folder' ? normalizeFolder(body[k]) : String(body[k]);
      }
    }
    updateSettings(patch);
    res.json({ ok: true, ...labSettings() });
  });

  // ---- Labs ----
  app.get(
    '/api/eve/labs/list',
    asyncRoute(async (req, res) => {
      const folder = normalizeFolder(req.query.folder || loadSettings().folder || '/CCNP');
      const labs = await eve.listLabs(folder);
      res.json({ ok: true, folder, labs });
    }),
  );

  app.post(
    '/api/eve/labs/deploy',
    asyncRoute(async (req, res) => {
      const { lab, start = true, overwrite = true } = req.body || {};
      const result = await eve.deployLab(lab, labSettings(), { start, overwrite });
      res.json({ ok: true, ...result });
    }),
  );

  app.get(
    '/api/eve/labs/nodes',
    asyncRoute(async (req, res) => {
      const lab = String(req.query.lab || '').trim();
      if (!lab) throw new EveError('Thiếu tham số lab', 400);
      const nodes = await eve.getNodes(lab);
      res.json({ ok: true, lab, nodes });
    }),
  );

  for (const action of ['start', 'stop', 'wipe']) {
    app.post(
      `/api/eve/labs/${action}`,
      asyncRoute(async (req, res) => {
        const { lab, node } = req.body || {};
        if (!lab) throw new EveError('Thiếu tham số lab', 400);
        const nodes = await eve.nodeAction(lab, action, node);
        res.json({ ok: true, lab, nodes });
      }),
    );
  }

  app.delete(
    '/api/eve/labs',
    asyncRoute(async (req, res) => {
      const lab = String(req.query.lab || req.body?.lab || '').trim();
      if (!lab) throw new EveError('Thiếu tham số lab', 400);
      await eve.deleteLab(lab);
      res.json({ ok: true, lab });
    }),
  );

  // ---- Telnet Config Fetch & Push ----
  app.get(
    '/api/eve/labs/config',
    asyncRoute(async (req, res) => {
      const lab = String(req.query.lab || '').trim();
      const node = String(req.query.node || '').trim();
      if (!lab || !node) throw new EveError('Thiếu tham số lab hoặc node', 400);
      const { host, port } = await eve.resolveConsole(lab, node);
      try {
        const config = await getRunningConfig(host, port);
        res.json({ ok: true, lab, node, config });
      } catch (err) {
        throw new EveError(`Không lấy được running-config của ${node}: ${err.message}`, 502);
      }
    }),
  );

  app.post(
    '/api/eve/labs/push',
    asyncRoute(async (req, res) => {
      const { lab, node, commands } = req.body || {};
      if (!lab || !node) throw new EveError('Thiếu tham số lab hoặc node', 400);
      if (commands === undefined || commands === null || (Array.isArray(commands) && !commands.length)) {
        throw new EveError('Thiếu danh sách lệnh cấu hình (commands)', 400);
      }
      const { host, port } = await eve.resolveConsole(lab, node);
      try {
        const result = await pushConfig(host, port, commands);
        res.json({ ok: true, lab, node, ...result });
      } catch (err) {
        throw new EveError(`Không đẩy được cấu hình tới ${node}: ${err.message}`, 502);
      }
    }),
  );

  // Unknown API endpoints -> JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Không tìm thấy endpoint API' });
  });

  // Static client bundle (production build) + SPA fallback
  const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
  const indexHtml = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
      res.sendFile(indexHtml);
    });
  }

  // Centralized JSON error handler
  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ ok: false, error: 'Dữ liệu JSON không hợp lệ' });
    }
    const status = err instanceof EveError ? err.status : err?.status || 500;
    const message = err?.message || 'Lỗi nội bộ máy chủ';
    res.status(status).json({ ok: false, error: message });
  });

  const server = http.createServer(app);
  const wss = attachConsoleWs(server, eve);

  return { app, server, wss, eve };
}

// Start server when run directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 3001);
  const { server } = createServerApp();
  server.listen(port, () => {
    console.log(`[server] CCNP Lab Academy backend đang chạy tại http://localhost:${port}`);
  });
}
