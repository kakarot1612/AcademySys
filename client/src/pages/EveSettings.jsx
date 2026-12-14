import React, { useEffect, useState } from 'react';
import { eveApi } from '../utils/api.js';

export default function EveSettings({ eveStatus, onRefreshStatus }) {
  const [url, setUrl] = useState('http://192.168.1.100');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('eve');
  const [remember, setRemember] = useState(true);

  const [settings, setSettings] = useState({
    folder: '/CCNP',
    routerTemplate: 'vios',
    routerImage: '',
    switchTemplate: 'viosl2',
    switchImage: '',
    pcTemplate: 'vpcs',
    pcImage: '',
  });
  const [routerImages, setRouterImages] = useState([]);
  const [switchImages, setSwitchImages] = useState([]);
  const [deployedLabs, setDeployedLabs] = useState([]);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    eveApi.getSettings().then((r) => {
      if (r.settings) setSettings((s) => ({ ...s, ...r.settings }));
      if (r.url) setUrl(r.url);
      if (r.username) setUsername(r.username);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!eveStatus?.connected) return;
    loadEveResources();
  }, [eveStatus?.connected]);

  async function loadEveResources() {
    try {
      const [ri, si, ll] = await Promise.all([
        eveApi.images(settings.routerTemplate || 'vios').catch(() => ({ images: [] })),
        eveApi.images(settings.switchTemplate || 'viosl2').catch(() => ({ images: [] })),
        eveApi.listLabs(settings.folder || '/CCNP').catch(() => ({ labs: [] })),
      ]);
      setRouterImages(ri.images || []);
      setSwitchImages(si.images || []);
      setDeployedLabs(ll.labs || []);
    } catch {
      // ignore
    }
  }

  async function handleConnect(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await eveApi.connect({ url: url.trim(), username: username.trim(), password, remember });
      await onRefreshStatus();
      setMsg({ type: 'ok', text: 'Kết nối EVE-NG Community thành công!' });
      setTimeout(loadEveResources, 200);
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    setBusy(true);
    try {
      await eveApi.disconnect();
      await onRefreshStatus();
      setDeployedLabs([]);
      setMsg({ type: 'info', text: 'Đã ngắt kết nối EVE-NG.' });
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await eveApi.saveSettings(settings);
      setMsg({ type: 'ok', text: 'Đã lưu cấu hình image & thư mục lab EVE-NG.' });
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteLab(labPath) {
    setBusy(true);
    try {
      await eveApi.deleteLab(labPath);
      setDeployedLabs((prev) => prev.filter((l) => l.path !== labPath));
      setMsg({ type: 'ok', text: `Đã xóa lab ${labPath} trên EVE-NG.` });
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">Kết nối EVE-NG Community</h1>
          <p className="page-desc">
            Kết nối ứng dụng tới máy chủ EVE-NG Community của bạn để tự động dựng topology `.unl`, nạp sẵn startup-config và mở console telnet trực tiếp trên trình duyệt.
          </p>
        </div>
        <span className={`badge ${eveStatus?.connected ? 'badge-ok' : 'badge-neutral'}`}>
          {eveStatus?.connected ? `Đã kết nối (${eveStatus.eveVersion || 'EVE-NG'})` : 'Chưa kết nối'}
        </span>
      </div>

      {msg && (
        <div className={`alert ${msg.type === 'ok' ? 'alert-ok' : msg.type === 'err' ? 'alert-err' : 'alert-info'}`}>
          {msg.text}
        </div>
      )}

      <div className="grid-2">
        {/* Connection form */}
        <form className="panel" onSubmit={handleConnect}>
          <h2 style={{ margin: '0 0 14px', fontSize: 16 }}>Thông tin máy chủ EVE-NG</h2>
          <div className="form-row">
            <label className="form-label">URL EVE-NG</label>
            <input className="form-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://192.168.1.100" required />
            <div className="form-help">Hỗ trợ cả HTTP và HTTPS (kể cả chứng chỉ self-signed).</div>
          </div>
          <div className="form-row">
            <label className="form-label">Tên đăng nhập</label>
            <input className="form-input" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div className="form-row">
            <label className="form-label">Mật khẩu</label>
            <input className="form-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <div className="form-row">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <span>Lưu thông tin đăng nhập cho lần sau (lưu cục bộ trên máy này)</span>
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Đang kết nối...' : eveStatus?.connected ? 'Kết nối lại' : 'Kết nối EVE-NG'}
            </button>
            {eveStatus?.connected && (
              <button type="button" className="btn btn-danger" disabled={busy} onClick={handleDisconnect}>
                Ngắt kết nối
              </button>
            )}
          </div>
        </form>

        {/* Image mapping */}
        <form className="panel" onSubmit={handleSaveSettings}>
          <h2 style={{ margin: '0 0 14px', fontSize: 16 }}>Cấu hình Image &amp; Thư mục Lab</h2>
          <div className="form-row">
            <label className="form-label">Thư mục chứa lab trên EVE-NG</label>
            <input
              className="form-input"
              value={settings.folder}
              onChange={(e) => setSettings({ ...settings, folder: e.target.value })}
              placeholder="/CCNP"
            />
          </div>
          <div className="form-row">
            <label className="form-label">Image Router (template: {settings.routerTemplate})</label>
            {routerImages.length > 0 ? (
              <select
                className="form-select"
                value={settings.routerImage}
                onChange={(e) => setSettings({ ...settings, routerImage: e.target.value })}
              >
                <option value="">-- Tự chọn image đầu tiên --</option>
                {routerImages.map((img) => (
                  <option key={img} value={img}>{img}</option>
                ))}
              </select>
            ) : (
              <input
                className="form-input"
                value={settings.routerImage}
                onChange={(e) => setSettings({ ...settings, routerImage: e.target.value })}
                placeholder="vd: vios-adventerprisek9-m.SPA.159-3.M6"
              />
            )}
          </div>
          <div className="form-row">
            <label className="form-label">Image Switch L2/L3 (template: {settings.switchTemplate})</label>
            {switchImages.length > 0 ? (
              <select
                className="form-select"
                value={settings.switchImage}
                onChange={(e) => setSettings({ ...settings, switchImage: e.target.value })}
              >
                <option value="">-- Tự chọn image đầu tiên --</option>
                {switchImages.map((img) => (
                  <option key={img} value={img}>{img}</option>
                ))}
              </select>
            ) : (
              <input
                className="form-input"
                value={settings.switchImage}
                onChange={(e) => setSettings({ ...settings, switchImage: e.target.value })}
                placeholder="vd: viosl2-adventerprisek9-m.SSA.high_iron_20200929"
              />
            )}
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Lưu cấu hình Image
          </button>
        </form>
      </div>

      {/* Deployed labs list */}
      {eveStatus?.connected && (
        <div className="panel" style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Bài Lab hiện có trong thư mục {settings.folder}</h2>
            <button type="button" className="btn btn-sm" onClick={loadEveResources}>Làm mới</button>
          </div>
          {deployedLabs.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', margin: 0 }}>Chưa có file `.unl` nào trong thư mục này. Hãy vào Phòng Lab và bấm "Đẩy Lab sang EVE-NG".</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {deployedLabs.map((l) => (
                <div key={l.path} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: 'var(--surface-alt)', borderRadius: 5 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>{l.path}</span>
                  <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={() => handleDeleteLab(l.path)}>
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick setup tips */}
      <div className="panel" style={{ marginTop: 18 }}>
        <h2 style={{ margin: '0 0 8px', fontSize: 15 }}>Yêu cầu nhanh trên EVE-NG Community</h2>
        <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--ink-muted)', fontSize: 13 }}>
          <li>Đã cài đặt image Cisco IOSv (<code>vios</code>) và IOSvL2 (<code>viosl2</code>) trong <code>/opt/unetlab/addons/qemu/</code> và chạy <code>/opt/unetlab/wrappers/unl_wrapper -a fixpermissions</code>.</li>
          <li>Máy chạy ứng dụng web cần truy cập được cổng Web (80/443) và dải cổng Telnet console (32768–65535) của máy chủ EVE-NG.</li>
          <li>Xem hướng dẫn chi tiết từng bước trong file <code>docs/EVE-NG.md</code>.</li>
        </ul>
      </div>
    </div>
  );
}
