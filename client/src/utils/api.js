// Backend REST API client for EVE-NG Community bridge.

async function req(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
  }
  return data;
}

export const eveApi = {
  health: () => req('/api/health'),
  status: () => req('/api/eve/status'),
  connect: (body) => req('/api/eve/connect', { method: 'POST', body: JSON.stringify(body) }),
  disconnect: () => req('/api/eve/disconnect', { method: 'POST' }),
  templates: () => req('/api/eve/templates'),
  images: (template) => req(`/api/eve/images?template=${encodeURIComponent(template)}`),
  getSettings: () => req('/api/eve/settings'),
  saveSettings: (body) => req('/api/eve/settings', { method: 'PUT', body: JSON.stringify(body) }),
  listLabs: (folder) => req(`/api/eve/labs/list${folder ? `?folder=${encodeURIComponent(folder)}` : ''}`),
  deployLab: (lab, opts = { start: true, overwrite: true }) =>
    req('/api/eve/labs/deploy', {
      method: 'POST',
      body: JSON.stringify({
        lab: {
          id: lab.id,
          title: lab.title,
          description: lab.description,
          topology: lab.topology,
          initialConfig: lab.initialConfig,
        },
        ...opts,
      }),
    }),
  getNodes: (labPath) => req(`/api/eve/labs/nodes?lab=${encodeURIComponent(labPath)}`),
  start: (lab, node) => req('/api/eve/labs/start', { method: 'POST', body: JSON.stringify({ lab, node }) }),
  stop: (lab, node) => req('/api/eve/labs/stop', { method: 'POST', body: JSON.stringify({ lab, node }) }),
  wipe: (lab, node) => req('/api/eve/labs/wipe', { method: 'POST', body: JSON.stringify({ lab, node }) }),
  deleteLab: (labPath) => req(`/api/eve/labs?lab=${encodeURIComponent(labPath)}`, { method: 'DELETE' }),
  getConfig: (labPath, node) => req(`/api/eve/labs/config?lab=${encodeURIComponent(labPath)}&node=${encodeURIComponent(node)}`),
  pushConfig: (lab, node, commands) => req('/api/eve/labs/push', { method: 'POST', body: JSON.stringify({ lab, node, commands }) }),
};
