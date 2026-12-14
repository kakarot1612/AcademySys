# CCNP Lab Academy — Architecture & Contracts

Self-study web app for CCNP Enterprise: **ENCOR (350-401)** and **ENARSI (300-410)**.
UI language: **Vietnamese** (technical terms/commands stay in English).

```
CCNP/
  package.json            npm workspaces: client, server ; `npm run dev` runs both
  client/                 React + Vite (port 5173, proxies /api and /ws to :3001)
    src/sim/              Cisco IOS CLI simulator (pure ESM JS, NO browser/React deps, runnable in Node)
    src/content/topics/   Theory + quiz per topic (pure ESM data files)
    src/content/labs/     Labs (pure ESM data files)
    src/...               React UI
  server/                 Express (port 3001) – EVE-NG proxy + telnet<->WebSocket console bridge
  tests/                  node --test (validates labs against simulator)
  docs/
```

All content and simulator files must be **plain ESM JavaScript** (no JSX, no Vite-only imports)
so that `node` can import them for automated validation.

---

## 1. Topic schema — `client/src/content/topics/<exam>/<id>.js`

```js
export default {
  id: 'encor-ospf',              // kebab-case, prefix encor- / enarsi-
  exam: 'ENCOR',                 // 'ENCOR' | 'ENARSI'
  domain: 'Infrastructure',      // exam blueprint domain (English name)
  title: 'OSPFv2',
  summary: 'Một câu mô tả ngắn (tiếng Việt)',
  order: 7,                      // ordering within the exam
  sections: [                    // theory, Markdown (GFM). Tables, code blocks ok.
    { heading: 'Khái niệm', body: `markdown...` },
  ],
  keyCommands: [ { cmd: 'show ip ospf neighbor', desc: 'Xem trạng thái neighbor' } ],
  quiz: [
    { q: 'Câu hỏi?', options: ['A', 'B', 'C', 'D'], answer: 1, explain: 'Giải thích' },
    // multi-answer allowed: answer: [0, 2]
  ],
};
```
Index: `client/src/content/topics/index.js` exports `topics` (array) and `exams` metadata:
```js
export const exams = [
  { id: 'ENCOR', code: '350-401', title: 'Implementing and Operating Cisco Enterprise Network Core Technologies',
    domains: [ { name: 'Architecture', weight: 15 }, ... ] },
  { id: 'ENARSI', code: '300-410', ... },
];
```

## 2. Lab schema — `client/src/content/labs/<id>.js`

```js
export default {
  id: 'lab-ospf-multiarea',
  exam: 'ENCOR',                 // or 'ENARSI'
  topicId: 'encor-ospf',
  title: 'OSPF multi-area cơ bản',
  difficulty: 'basic',           // 'basic' | 'intermediate' | 'advanced'
  minutes: 30,
  kind: 'config',                // 'config' (build) | 'troubleshoot' (fix broken network)
  description: `markdown scenario`,
  topology: {
    nodes: [ { id: 'R1', type: 'router', x: 100, y: 120 },   // type: 'router' | 'switch' | 'pc'
             { id: 'SW1', type: 'switch', x: 300, y: 120 } ],
    links: [ { a: 'R1', ai: 'GigabitEthernet0/0', b: 'R2', bi: 'GigabitEthernet0/0' } ],
    notes: [ { x: 200, y: 40, text: 'Area 0' } ],            // optional labels
  },
  initialConfig: { R1: `hostname R1\n!\ninterface GigabitEthernet0/0\n ip address 10.0.12.1 255.255.255.0\n no shutdown\n` },
  tasks: [
    { id: 't1', text: 'Markdown task', checks: [ /* check objects */ ], hint: 'gợi ý' },
  ],
  solution: { R1: `router ospf 1\n network 10.0.12.0 0.0.0.255 area 0\n` },   // commands typed in global config
};
```

Interface naming (IOSv / IOSvL2 in EVE-NG):
* router: `GigabitEthernet0/0` … `GigabitEthernet0/3` (EVE ethernet index 0..3)
* switch: `GigabitEthernet0/0`…`0/3`, `GigabitEthernet1/0`…`1/3` (EVE index 0..7)
* pc: modelled as a router with one interface `GigabitEthernet0/0` (EVE: VPCS `eth0` or vIOS)

### Check objects (evaluated by the simulator, `net.evaluate(check)`)
| type | fields | passes when |
|---|---|---|
| `config` | `device`, `line` (string or `/regex/` string), optional `section` (parent line prefix, e.g. `router ospf 1`, `interface GigabitEthernet0/0`), optional `absent: true` | line present (or absent) in running-config (within section) |
| `interface` | `device`, `name`, `status`: `'up'` / `'down'` / `'admin-down'` | line protocol state |
| `route` | `device`, `prefix` (`'10.1.1.0/24'`), optional `protocol` (`C,L,S,O,O IA,O E2,D,D EX,B,...`), optional `nexthop`, optional `absent:true` | route in RIB |
| `neighbor` | `device`, `protocol` (`ospf`/`eigrp`/`bgp`), `neighbor` (router-id or IP), optional `state` | adjacency/session up |
| `ping` | `device`, `target` (IP), optional `source` (IP or interface), optional `expect:false` | ICMP reachability end-to-end |
| `stp-root` | `device` (switch expected root), `vlan` | that switch is root for vlan |
| `hsrp-active` | `device`, `group`, optional `vlanIf` | device is HSRP active |
| `vlan` | `device`, `vlan`, optional `name` | vlan exists |
| `trunk` | `device`, `name`, optional `allowed` | interface operational trunk |
| `custom` | `fn: (net) => boolean` | custom JS (avoid unless necessary) |

## 3. Simulator API — `client/src/sim/index.js`

```js
import { Network } from './sim/index.js';
const net = new Network(lab.topology, lab.initialConfig);
const dev = net.device('R1');
dev.prompt();                 // 'R1#'
dev.exec('conf t');           // -> output string (may be '')
dev.complete('sh ip ro');     // tab completion -> new line string
dev.help('show ip ?');        // '?' help text
net.runningConfig('R1');      // text
net.loadConfig('R1', text);   // merge IOS config text (as if pasted in global config)
net.evaluate(check);          // { pass: boolean, detail: string }
net.toJSON() / Network.fromJSON(obj)   // persistence
```

## 4. Backend REST contract (server, port 3001) — single-user local app

All responses JSON: success `{ ok: true, ... }`, error `{ ok: false, error: 'message (Vietnamese ok)' }`.

| Method | Path | Body / Query | Result |
|---|---|---|---|
| GET | `/api/health` | | `{ ok, version }` |
| GET | `/api/eve/status` | | `{ ok, connected, url, username, eveVersion }` |
| POST | `/api/eve/connect` | `{ url, username, password }` | login to EVE-NG, keep cookie in memory; persist url/username (and password only if `remember:true`) to `server/data/settings.json` |
| POST | `/api/eve/disconnect` | | logout |
| GET | `/api/eve/templates` | | available node templates `{ templates: [{ id, name }] }` |
| GET | `/api/eve/images?template=vios` | | `{ images: [ 'vios-adventerprisek9-m.SPA.159-3.M6' ] }` |
| GET | `/api/eve/settings` / PUT | `{ folder, routerTemplate, routerImage, switchTemplate, switchImage, pcTemplate, pcImage }` | image mapping defaults: router=vios, switch=viosl2, pc=vpcs |
| POST | `/api/eve/labs/deploy` | `{ lab: { id, title, description, topology, initialConfig }, start: true, overwrite: true }` | creates `/<folder>/<lab.id>.unl`, networks per link, nodes (with startup config), connects interfaces, starts nodes. Returns `{ ok, labPath, nodes: { R1: { id, status, console: 'telnet://host:port' } } }` |
| GET | `/api/eve/labs/nodes?lab=/CCNP/x.unl` | | `{ nodes: { R1: { id, status, console } } }` (status: 0 stopped, 2 running) |
| POST | `/api/eve/labs/start` / `stop` / `wipe` | `{ lab, node? }` (node name; all if omitted) | |
| DELETE | `/api/eve/labs?lab=...` | | delete lab file |
| GET | `/api/eve/labs/config?lab=...&node=R1` | | connects to console via telnet, sends `terminal length 0` + `show running-config`, returns `{ config }` |
| POST | `/api/eve/labs/push` | `{ lab, node, commands }` | sends config lines via telnet console (`conf t` … `end`) |

WebSocket: `ws://<host>/ws/console?lab=<labPath>&node=<name>` → server opens TCP telnet to the node console
(`host:port` from EVE node `url`), handles telnet IAC negotiation, relays raw bytes both ways.
Client uses xterm.js. Text frames from client = keystrokes.
