import React from 'react';
import { Link } from 'react-router-dom';
import { examBadgeClass, examLabel, exams, getTopicsByExam } from '../content/topics/index.js';
import { labs } from '../content/labs/index.js';

export default function Dashboard({ progress, eveStatus }) {
  const labsDone = labs.filter((l) => progress.labsDone[l.id]).length;

  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">Lộ trình tự học CCNP Enterprise &amp; Security+</h1>
          <p className="page-desc">
            Học lý thuyết theo blueprint chính thức của Cisco ENCOR (350-401), ENARSI (300-410) và CompTIA Security+ (SY0-701), làm trắc nghiệm có giải thích chi tiết và thực hành lab CLI trực tiếp trên trình duyệt hoặc đẩy sang EVE-NG Community.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/labs" className="btn btn-primary">
            Mở phòng Lab ({labs.length})
          </Link>
          <Link to="/eve" className="btn">
            {eveStatus?.connected ? 'EVE-NG đã kết nối' : 'Kết nối EVE-NG'}
          </Link>
        </div>
      </div>

      {/* Exam Tracks */}
      <div className="grid-3">
        {exams.map((ex) => {
          const list = getTopicsByExam(ex.id);
          const done = list.filter((t) => progress.topicsDone[t.id]).length;
          const examLabs = labs.filter((l) => l.exam === ex.id);
          const examLabsDone = examLabs.filter((l) => progress.labsDone[l.id]).length;
          const accent = ex.id === 'ENARSI' ? 'enarsi' : ex.id === 'SECPLUS' ? 'secplus' : '';
          const btnAccent = ex.id === 'ENARSI' ? 'btn-enarsi' : ex.id === 'SECPLUS' ? 'btn-secplus' : 'btn-primary';

          return (
            <div className="panel" key={ex.id} style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className={`badge ${examBadgeClass(ex.id)}`}>
                  {ex.label || ex.id} {ex.code}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-subtle)' }}>
                  {done}/{list.length} chủ đề ({pct(done, list.length)}%)
                </span>
              </div>
              <h2 style={{ margin: '6px 0', fontSize: 16 }}>{ex.title}</h2>
              <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-muted)' }}>{ex.shortDesc}</p>

              <div className="progress-track" style={{ marginBottom: 14 }}>
                <div className={`progress-fill ${accent}`} style={{ width: `${pct(done, list.length)}%` }} />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                {ex.domains.map((d) => (
                  <span key={d.name} className="badge badge-neutral">
                    {d.name} ({d.weight}%)
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, marginTop: 'auto', borderTop: '1px solid var(--border)' }}>
                <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  Lab: <strong>{examLabsDone}/{examLabs.length}</strong> hoàn thành
                </span>
                <Link to={`/exam/${ex.id.toLowerCase()}`} className={`btn btn-sm ${btnAccent}`}>
                  Vào học {ex.label || ex.id}
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Hands-on Labs quick pick */}
      <div className="section-heading">
        <span>Bài Lab thực chiến nổi bật</span>
        <span className="badge badge-ok">
          {labsDone}/{labs.length} hoàn thành
        </span>
      </div>

      <div className="grid-3">
        {labs.slice(0, 6).map((lab) => (
          <Link key={lab.id} to={`/labs/${lab.id}`} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 8, color: 'inherit', textDecoration: 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
              <span className={`badge ${examBadgeClass(lab.exam)}`}>{examLabel(lab.exam)}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {lab.kind === 'troubleshoot' && <span className="badge badge-warn">Troubleshoot</span>}
                {progress.labsDone[lab.id] && <span className="badge badge-ok">Hoàn thành</span>}
              </div>
            </div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{lab.title}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-subtle)', marginTop: 'auto' }}>
              {lab.topology.nodes.length} thiết bị &bull; {lab.tasks.length} nhiệm vụ &bull; ~{lab.minutes} phút
            </div>
          </Link>
        ))}
      </div>

      {/* EVE-NG bridge banner */}
      <div className="panel" style={{ marginTop: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>
            Tích hợp EVE-NG Community {eveStatus?.connected ? `— Đã kết nối (${eveStatus.url})` : '— Chưa kết nối'}
          </div>
          <div style={{ fontSize: 13, color: 'var(--ink-muted)', maxWidth: '68ch' }}>
            Bạn có thể thực hành ngay bằng Cisco IOS Simulator có sẵn trên trình duyệt với chấm điểm tự động. Khi có máy chủ EVE-NG, chỉ cần 1 bấm để tạo topology `.unl`, nạp startup-config, khởi động router/switch và mở console trực tiếp ngay trên web.
          </div>
        </div>
        <Link to="/eve" className="btn">
          Cấu hình EVE-NG
        </Link>
      </div>
    </div>
  );
}
