// End-to-end verification of the backend REST API + Telnet + WS console bridge against mock-eve
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

// Isolate settings.json in a temporary directory before importing settings/index
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ccnp-e2e-'));
process.env.CCNP_DATA_DIR = tmpDir;

const { startMockEve } = await import('./mock-eve.js');
const { createServerApp } = await import('../src/index.js');

const mock = await startMockEve({ httpPort: 3999, telnetPort: 32769 });
const { server, wss } = createServerApp();

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}`;

async function api(method, urlPath, body) {
  const res = await fetch(BASE + urlPath, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

try {
  // 1. Health
  let r = await api('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.ok(r.json.version);
  console.log('✓ GET /api/health', r.json);

  // 2. Initial status (disconnected)
  r = await api('GET', '/api/eve/status');
  assert.equal(r.status, 200);
  assert.equal(r.json.connected, false);
  console.log('✓ GET /api/eve/status (disconnected)');

  // 3. Connect (invalid password -> JSON error)
  r = await api('POST', '/api/eve/connect', { url: mock.url, username: 'admin', password: 'wrong' });
  assert.equal(r.json.ok, false);
  assert.ok(r.json.error);
  console.log('✓ POST /api/eve/connect (rejected invalid credentials)');

  // 4. Connect (valid)
  r = await api('POST', '/api/eve/connect', {
    url: mock.url,
    username: 'admin',
    password: 'eve',
    remember: false,
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.connected, true);
  assert.equal(r.json.eveVersion, '5.0.1-19-mock');
  console.log('✓ POST /api/eve/connect', r.json);

  // 5. Templates, images, settings
  r = await api('GET', '/api/eve/templates');
  assert.equal(r.json.ok, true);
  assert.ok(r.json.templates.some((t) => t.id === 'vios'));
  console.log('✓ GET /api/eve/templates');

  r = await api('GET', '/api/eve/images?template=vios');
  assert.equal(r.json.ok, true);
  assert.ok(r.json.images.includes('vios-adventerprisek9-m.SPA.159-3.M6'));
  console.log('✓ GET /api/eve/images?template=vios');

  r = await api('PUT', '/api/eve/settings', { folder: '/CCNP', routerTemplate: 'vios' });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.folder, '/CCNP');
  console.log('✓ PUT /api/eve/settings');

  // 6. Deploy lab
  const sampleLab = {
    id: 'lab-e2e-test',
    title: 'E2E Test Lab',
    description: 'Kiểm thử triển khai lab lên EVE-NG',
    topology: {
      nodes: [
        { id: 'R1', type: 'router', x: 100, y: 120 },
        { id: 'SW1', type: 'switch', x: 300, y: 120 },
      ],
      links: [{ a: 'R1', ai: 'GigabitEthernet0/0', b: 'SW1', bi: 'GigabitEthernet0/0' }],
    },
    initialConfig: {
      R1: 'hostname R1\ninterface GigabitEthernet0/0\n ip address 10.0.12.1 255.255.255.0\n no shutdown\n',
      SW1: 'hostname SW1\n',
    },
  };
  r = await api('POST', '/api/eve/labs/deploy', { lab: sampleLab, start: true, overwrite: true });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.labPath, '/CCNP/lab-e2e-test.unl');
  assert.equal(r.json.nodes.R1.status, 2);
  console.log('✓ POST /api/eve/labs/deploy', r.json.labPath);

  const labPath = r.json.labPath;

  // 7. List labs & get nodes
  r = await api('GET', `/api/eve/labs/list?folder=${encodeURIComponent('/CCNP')}`);
  assert.equal(r.json.ok, true);
  assert.ok(r.json.labs.some((l) => l.path === labPath));
  console.log('✓ GET /api/eve/labs/list');

  r = await api('GET', `/api/eve/labs/nodes?lab=${encodeURIComponent(labPath)}`);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.nodes.R1.status, 2);
  console.log('✓ GET /api/eve/labs/nodes');

  // 8. Stop & start node
  r = await api('POST', '/api/eve/labs/stop', { lab: labPath, node: 'R1' });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.nodes.R1.status, 0);
  r = await api('POST', '/api/eve/labs/start', { lab: labPath, node: 'R1' });
  assert.equal(r.json.ok, true);
  assert.equal(r.json.nodes.R1.status, 2);
  console.log('✓ POST /api/eve/labs/stop & start');

  // 9. Fetch running-config via telnet
  r = await api('GET', `/api/eve/labs/config?lab=${encodeURIComponent(labPath)}&node=R1`);
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.ok(r.json.config.includes('hostname R1'));
  assert.ok(!r.json.config.includes('show running-config'), 'echoed command should be stripped');
  assert.ok(!r.json.config.trimEnd().endsWith('R1#'), 'trailing prompt should be stripped');
  console.log('✓ GET /api/eve/labs/config');

  // 10. Push config via telnet & verify via running-config
  r = await api('POST', '/api/eve/labs/push', {
    lab: labPath,
    node: 'R1',
    commands: 'interface Loopback0\n ip address 1.1.1.1 255.255.255.255',
  });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);

  r = await api('GET', `/api/eve/labs/config?lab=${encodeURIComponent(labPath)}&node=R1`);
  assert.equal(r.json.ok, true);
  assert.ok(r.json.config.includes('interface Loopback0'));
  assert.ok(r.json.config.includes('ip address 1.1.1.1 255.255.255.255'));
  console.log('✓ POST /api/eve/labs/push + verified in running-config');

  // 11. WebSocket console bridge (/ws/console)
  const wsUrl = `ws://127.0.0.1:${port}/ws/console?lab=${encodeURIComponent(labPath)}&node=R1`;
  const wsOutput = await new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let received = '';
    const timer = setTimeout(() => {
      ws.close();
      reject(new Error(`WS console timeout; received so far: ${JSON.stringify(received)}`));
    }, 5000);

    ws.on('open', () => {
      ws.send('\r');
      setTimeout(() => ws.send('show version\r'), 150);
    });
    ws.on('message', (data) => {
      const text = data.toString('utf8');
      assert.ok(!text.includes('\xff'), 'IAC bytes must be stripped');
      received += text;
      if (received.includes('% Mock output for: show version') && received.includes('R1#')) {
        clearTimeout(timer);
        ws.close();
        resolve(received);
      }
    });
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
  assert.ok(wsOutput.includes('R1#'));
  console.log('✓ WS /ws/console relay verified');

  // 12. Delete lab & disconnect
  r = await api('DELETE', `/api/eve/labs?lab=${encodeURIComponent(labPath)}`);
  assert.equal(r.json.ok, true);
  console.log('✓ DELETE /api/eve/labs');

  r = await api('POST', '/api/eve/disconnect');
  assert.equal(r.json.ok, true);
  assert.equal(r.json.connected, false);
  console.log('✓ POST /api/eve/disconnect');

  console.log('\nALL E2E CHECKS PASSED!');
} finally {
  for (const client of wss.clients) client.terminate();
  await new Promise((r) => wss.close(r));
  await new Promise((r) => server.close(r));
  await mock.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
