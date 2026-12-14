import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { labs } from '../content/labs/index.js';
import { examBadgeClass, examLabel } from '../content/topics/index.js';
import { Network } from '../sim/index.js';
import { eveApi } from '../utils/api.js';
import {
  clearLabSnapshot,
  getEveDeployment,
  loadLabSnapshot,
  saveEveDeployment,
  saveLabSnapshot,
} from '../utils/storage.js';
import Markdown from '../components/Markdown.jsx';
import TopologyCanvas from '../components/TopologyCanvas.jsx';
import SimTerminal from '../components/SimTerminal.jsx';
import EveTerminal from '../components/EveTerminal.jsx';

export default function LabWorkspace({ eveStatus, onLabDone }) {
  const { labId } = useParams();
  const lab = useMemo(() => labs.find((l) => l.id === labId) || null, [labId]);

  const netRef = useRef(null);
  const [tick, setTick] = useState(0);
  const [activeDev, setActiveDev] = useState('');
  const [consoleMode, setConsoleMode] = useState('sim'); // 'sim' | 'eve'
  const [openHints, setOpenHints] = useState({});
  const [showSolution, setShowSolution] = useState(false);

  // EVE-NG deployment state
  const [eveDeploy, setEveDeploy] = useState(null);
  const [eveBusy, setEveBusy] = useState(false);
  const [eveMsg, setEveMsg] = useState(null); // { type: 'ok'|'err'|'info', text }

  useEffect(() => {
    if (!lab) return;
    const saved = loadLabSnapshot(lab.id);
    netRef.current = saved ? Network.fromJSON(saved) : new Network(lab.topology, lab.initialConfig);
    setActiveDev(lab.topology.nodes[0]?.id || '');
    setEveDeploy(getEveDeployment(lab.id));
    setConsoleMode('sim');
    setOpenHints({});
    setShowSolution(false);
    setEveMsg(null);
    setTick((t) => t + 1);
  }, [lab]);

  const results = useMemo(() => {
    if (!lab || !netRef.current) return [];
    return lab.tasks.map((task) => {
      const checks = task.checks.map((c) => netRef.current.evaluate(c));
      return { task, checks, pass: checks.every((c) => c.pass) };
    });
  }, [lab, tick]);

  const passedTasks = results.filter((r) => r.pass).length;
  const allPassed = results.length > 0 && passedTasks === results.length;

  useEffect(() => {
    if (lab && allPassed) onLabDone?.(lab.id, true);
  }, [lab, allPassed, onLabDone]);

  if (!lab) {
    return (
      <div className="page-wrap">
        <p>Không tìm thấy bài Lab.</p>
        <Link to="/labs" className="btn">Quay lại danh sách Lab</Link>
      </div>
    );
  }

  function handleCommand() {
    if (netRef.current) saveLabSnapshot(lab.id, netRef.current.toJSON());
    setTick((t) => t + 1);
  }

  function handleReset() {
    clearLabSnapshot(lab.id);
    netRef.current = new Network(lab.topology, lab.initialConfig);
    setTick((t) => t + 1);
    setEveMsg({ type: 'info', text: 'Đã đặt lại cấu hình ban đầu trong trình giả lập.' });
  }

  function handleApplySolution() {
    if (!netRef.current) return;
    for (const [devId, cfg] of Object.entries(lab.solution || {})) {
      netRef.current.loadConfig(devId, cfg);
    }
    saveLabSnapshot(lab.id, netRef.current.toJSON());
    setTick((t) => t + 1);
    setEveMsg({ type: 'ok', text: 'Đã áp dụng cấu hình đáp án vào trình giả lập để bạn đối chiếu.' });
  }

  // ---- EVE-NG Actions ----
  async function handleDeployEve() {
    setEveBusy(true);
    setEveMsg(null);
    try {
      const res = await eveApi.deployLab(lab, { start: true, overwrite: true });
      const info = { labPath: res.labPath, nodes: res.nodes };
      setEveDeploy(info);
      saveEveDeployment(lab.id, info);
      setEveMsg({ type: 'ok', text: `Đã tạo và khởi động lab trên EVE-NG: ${res.labPath}. Chờ thiết bị boot ~30-60s rồi chuyển sang tab "EVE-NG Console".` });
    } catch (e) {
      setEveMsg({ type: 'err', text: e.message });
    } finally {
      setEveBusy(false);
    }
  }

  async function handleEvePower(action) {
    if (!eveDeploy?.labPath) return;
    setEveBusy(true);
    setEveMsg(null);
    try {
      if (action === 'start') await eveApi.start(eveDeploy.labPath);
      else await eveApi.stop(eveDeploy.labPath);
      const res = await eveApi.getNodes(eveDeploy.labPath);
      const info = { labPath: eveDeploy.labPath, nodes: res.nodes };
      setEveDeploy(info);
      saveEveDeployment(lab.id, info);
      setEveMsg({ type: 'ok', text: action === 'start' ? 'Đã gửi lệnh Start tất cả node trên EVE-NG.' : 'Đã dừng tất cả node trên EVE-NG.' });
    } catch (e) {
      setEveMsg({ type: 'err', text: e.message });
    } finally {
      setEveBusy(false);
    }
  }

  async function handlePullEveGrade() {
    if (!eveDeploy?.labPath) return;
    setEveBusy(true);
    setEveMsg({ type: 'info', text: 'Đang lấy show running-config từ các thiết bị trên EVE-NG về chấm điểm...' });
    try {
      const freshNet = new Network(lab.topology, {});
      for (const n of lab.topology.nodes) {
        if (n.type === 'pc') continue;
        const r = await eveApi.getConfig(eveDeploy.labPath, n.id);
        if (r.config) freshNet.loadConfig(n.id, r.config);
      }
      netRef.current = freshNet;
      setTick((t) => t + 1);
      setEveMsg({ type: 'ok', text: 'Đã đồng bộ running-config từ EVE-NG và cập nhật kết quả chấm điểm!' });
    } catch (e) {
      setEveMsg({ type: 'err', text: `Không kéo được config từ EVE-NG: ${e.message}` });
    } finally {
      setEveBusy(false);
    }
  }

  return (
    <div className="lab-shell">
      {/* Top Bar */}
      <div className="lab-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/labs" className="btn btn-sm">← Danh sách Lab</Link>
          <span className={`badge ${examBadgeClass(lab.exam)}`}>{examLabel(lab.exam)}</span>
          <strong style={{ fontSize: 15 }}>{lab.title}</strong>
          <span className={`badge ${allPassed ? 'badge-ok' : 'badge-neutral'}`}>
            {passedTasks}/{results.length} nhiệm vụ đạt
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={handleReset}>
            Reset Lab
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setShowSolution((s) => !s)}>
            {showSolution ? 'Ẩn đáp án' : 'Xem đáp án'}
          </button>
          {eveStatus?.connected ? (
            <>
              <button type="button" className="btn btn-sm btn-primary" disabled={eveBusy} onClick={handleDeployEve}>
                {eveBusy ? 'Đang xử lý...' : eveDeploy ? 'Tạo lại trên EVE-NG' : 'Đẩy Lab sang EVE-NG'}
              </button>
              {eveDeploy && (
                <>
                  <button type="button" className="btn btn-sm" disabled={eveBusy} onClick={() => handleEvePower('start')}>
                    Start EVE
                  </button>
                  <button type="button" className="btn btn-sm" disabled={eveBusy} onClick={() => handleEvePower('stop')}>
                    Stop EVE
                  </button>
                  <button type="button" className="btn btn-sm btn-enarsi" disabled={eveBusy} onClick={handlePullEveGrade}>
                    Chấm điểm từ EVE-NG
                  </button>
                </>
              )}
            </>
          ) : (
            <Link to="/eve" className="btn btn-sm">
              Kết nối EVE-NG
            </Link>
          )}
        </div>
      </div>

      {/* Main Split Workbench */}
      <div className="lab-grid">
        {/* Left: Topology + Scenario + Tasks */}
        <div className="lab-left">
          <TopologyCanvas
            topology={lab.topology}
            activeDevice={activeDev}
            onSelectDevice={setActiveDev}
            eveNodes={eveDeploy?.nodes}
          />

          <div className="lab-tasks">
            {eveMsg && (
              <div className={`alert ${eveMsg.type === 'ok' ? 'alert-ok' : eveMsg.type === 'err' ? 'alert-err' : 'alert-info'}`}>
                {eveMsg.text}
              </div>
            )}

            <div className="panel" style={{ marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>Kịch bản bài Lab</div>
              <Markdown text={lab.description} />
            </div>

            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>
              Nhiệm vụ &amp; Chấm điểm tự động ({passedTasks}/{results.length})
            </div>

            {results.map(({ task, checks, pass }, idx) => (
              <div key={task.id} className={`task-item ${pass ? 'pass' : 'fail'}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                    {idx + 1}. {task.text}
                  </div>
                  <span className={`badge ${pass ? 'badge-ok' : 'badge-neutral'}`} style={{ flexShrink: 0 }}>
                    {pass ? 'Đạt' : 'Chưa đạt'}
                  </span>
                </div>

                <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {checks.map((c, ci) => (
                    <div key={ci} style={{ fontSize: 12, color: c.pass ? 'var(--ok)' : 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
                      {c.pass ? '✓' : '○'} {c.detail}
                    </div>
                  ))}
                </div>

                {task.hint && (
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ padding: '2px 8px', fontSize: 11.5 }}
                      onClick={() => setOpenHints((p) => ({ ...p, [task.id]: !p[task.id] }))}
                    >
                      {openHints[task.id] ? 'Ẩn gợi ý' : 'Xem gợi ý'}
                    </button>
                    {openHints[task.id] && (
                      <div style={{ marginTop: 6, padding: '8px 10px', background: 'var(--surface-alt)', borderRadius: 4, fontSize: 12.5 }}>
                        {task.hint}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {showSolution && (
              <div className="panel" style={{ marginTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>Cấu hình đáp án tham khảo</strong>
                  <button type="button" className="btn btn-sm btn-primary" onClick={handleApplySolution}>
                    Áp dụng vào trình giả lập
                  </button>
                </div>
                {Object.entries(lab.solution || {}).map(([devId, cfg]) => (
                  <div key={devId} style={{ marginBottom: 10 }}>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{devId}</div>
                    <pre style={{ background: 'var(--term-bg)', color: 'var(--term-fg)', padding: '10px 12px', borderRadius: 5, fontSize: 12, overflowX: 'auto', margin: 0 }}>
                      <code>{cfg}</code>
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: CLI Terminal (Sim or EVE-NG) */}
        <div className="lab-right">
          <div className="term-header">
            <div className="dev-tabs">
              {lab.topology.nodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`dev-tab ${activeDev === n.id ? 'active' : ''}`}
                  onClick={() => setActiveDev(n.id)}
                >
                  {n.id}
                </button>
              ))}
            </div>

            <div className="mode-switch">
              <button type="button" className={consoleMode === 'sim' ? 'active' : ''} onClick={() => setConsoleMode('sim')}>
                Giả lập CLI
              </button>
              <button
                type="button"
                className={consoleMode === 'eve' ? 'active' : ''}
                disabled={!eveDeploy}
                title={eveDeploy ? 'Mở console EVE-NG thật qua WebSocket' : 'Hãy bấm "Đẩy Lab sang EVE-NG" trước'}
                onClick={() => setConsoleMode('eve')}
              >
                EVE-NG Console
              </button>
            </div>
          </div>

          {consoleMode === 'sim' ? (
            <SimTerminal net={netRef.current} deviceId={activeDev} onCommandExecuted={handleCommand} />
          ) : (
            <EveTerminal labPath={eveDeploy?.labPath} nodeName={activeDev} />
          )}
        </div>
      </div>
    </div>
  );
}
