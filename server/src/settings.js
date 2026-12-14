// Persistent settings stored in server/data/settings.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.CCNP_DATA_DIR || path.resolve(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'settings.json');

export const DEFAULT_SETTINGS = {
  eve: { url: '', username: '', password: '', remember: false },
  folder: '/CCNP',
  routerTemplate: 'vios',
  routerImage: '',
  switchTemplate: 'viosl2',
  switchImage: '',
  pcTemplate: 'vpcs',
  pcImage: '',
};

export const LAB_SETTING_KEYS = [
  'folder', 'routerTemplate', 'routerImage', 'switchTemplate', 'switchImage', 'pcTemplate', 'pcImage',
];

let cache = null;

export function loadSettings() {
  if (cache) return cache;
  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    data = {};
  }
  cache = {
    ...DEFAULT_SETTINGS,
    ...data,
    eve: { ...DEFAULT_SETTINGS.eve, ...(data.eve || {}) },
  };
  if (!fs.existsSync(FILE)) saveSettings(cache);
  return cache;
}

export function saveSettings(next) {
  cache = next;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(next, null, 2), 'utf8');
  return cache;
}

export function updateSettings(patch) {
  const cur = loadSettings();
  const next = { ...cur, ...patch, eve: { ...cur.eve, ...(patch.eve || {}) } };
  return saveSettings(next);
}

/** Normalize an EVE folder path: '/CCNP', no trailing slash, '/' for root. */
export function normalizeFolder(folder) {
  let f = String(folder || '/').trim().replace(/\\/g, '/');
  if (!f.startsWith('/')) f = '/' + f;
  f = f.replace(/\/+/g, '/');
  if (f.length > 1) f = f.replace(/\/$/, '');
  return f;
}

/** Lab-related settings only (for GET /api/eve/settings). */
export function labSettings() {
  const s = loadSettings();
  const out = {};
  for (const k of LAB_SETTING_KEYS) out[k] = s[k];
  return out;
}
