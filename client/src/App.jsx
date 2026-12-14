import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { getTopicsByExam } from './content/topics/index.js';
import { labs } from './content/labs/index.js';
import { eveApi } from './utils/api.js';
import { getProgress, markLabDone, saveQuizScore, toggleTopicDone } from './utils/storage.js';
import Dashboard from './pages/Dashboard.jsx';
import ExamTrack from './pages/ExamTrack.jsx';
import TopicDetail from './pages/TopicDetail.jsx';
import LabCatalog from './pages/LabCatalog.jsx';
import LabWorkspace from './pages/LabWorkspace.jsx';
import EveSettings from './pages/EveSettings.jsx';

function Shell() {
  const location = useLocation();
  const isLabWorkspace = /^\/labs\/.+/.test(location.pathname);

  const [progress, setProgress] = useState(() => getProgress());
  const [eveStatus, setEveStatus] = useState({ connected: false });

  const refreshEve = useCallback(async () => {
    try {
      const s = await eveApi.status();
      setEveStatus(s);
    } catch {
      setEveStatus({ connected: false });
    }
  }, []);

  useEffect(() => {
    refreshEve();
  }, [refreshEve]);

  const handleToggleTopic = useCallback((id, done) => {
    setProgress(toggleTopicDone(id, done));
  }, []);

  const handleSaveQuiz = useCallback((id, score, total) => {
    setProgress(saveQuizScore(id, score, total));
  }, []);

  const handleLabDone = useCallback((id, done) => {
    setProgress(markLabDone(id, done));
  }, []);

  const encorCount = getTopicsByExam('ENCOR').length;
  const enarsiCount = getTopicsByExam('ENARSI').length;
  const secplusCount = getTopicsByExam('SECPLUS').length;

  // Fullscreen workbench for active lab
  if (isLabWorkspace) {
    return (
      <Routes>
        <Route path="/labs/:labId" element={<LabWorkspace eveStatus={eveStatus} onLabDone={handleLabDone} />} />
      </Routes>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">CCNP</div>
          <div>
            <div className="brand-title">CCNP &amp; Sec+ Academy</div>
            <div className="brand-sub">ENCOR &bull; ENARSI &bull; Security+</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span>Tổng quan</span>
          </NavLink>
          <NavLink to="/exam/encor" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span>ENCOR 350-401</span>
            <span className="nav-count">{encorCount}</span>
          </NavLink>
          <NavLink to="/exam/enarsi" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span>ENARSI 300-410</span>
            <span className="nav-count">{enarsiCount}</span>
          </NavLink>
          <NavLink to="/exam/secplus" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span>Security+ SY0-701</span>
            <span className="nav-count">{secplusCount}</span>
          </NavLink>
          <NavLink to="/labs" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span>Phòng Lab thực chiến</span>
            <span className="nav-count">{labs.length}</span>
          </NavLink>
          <NavLink to="/eve" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span>Kết nối EVE-NG</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <NavLink to="/eve" className="eve-pill">
            <span className={`status-dot ${eveStatus?.connected ? 'on' : ''}`} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: 12 }}>
                {eveStatus?.connected ? 'EVE-NG Đã kết nối' : 'EVE-NG Chưa kết nối'}
              </div>
              <div style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {eveStatus?.connected ? eveStatus.url : 'Bấm để cấu hình'}
              </div>
            </div>
          </NavLink>
        </div>
      </aside>

      <main className="main-area">
        <Routes>
          <Route path="/" element={<Dashboard progress={progress} eveStatus={eveStatus} />} />
          <Route path="/exam/encor" element={<ExamTrack examId="ENCOR" progress={progress} />} />
          <Route path="/exam/enarsi" element={<ExamTrack examId="ENARSI" progress={progress} />} />
          <Route path="/exam/secplus" element={<ExamTrack examId="SECPLUS" progress={progress} />} />
          <Route
            path="/topic/:topicId"
            element={<TopicDetail progress={progress} onToggleDone={handleToggleTopic} onSaveQuiz={handleSaveQuiz} />}
          />
          <Route path="/labs" element={<LabCatalog progress={progress} />} />
          <Route path="/eve" element={<EveSettings eveStatus={eveStatus} onRefreshStatus={refreshEve} />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
