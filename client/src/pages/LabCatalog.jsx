import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { labs } from '../content/labs/index.js';
import { examBadgeClass, examLabel, getTopic } from '../content/topics/index.js';

export default function LabCatalog({ progress }) {
  const [examFilter, setExamFilter] = useState('ALL');
  const [kindFilter, setKindFilter] = useState('ALL');
  const [diffFilter, setDiffFilter] = useState('ALL');

  const filtered = useMemo(() => {
    return labs.filter((l) => {
      if (examFilter !== 'ALL' && l.exam !== examFilter) return false;
      if (kindFilter !== 'ALL' && l.kind !== kindFilter) return false;
      if (diffFilter !== 'ALL' && l.difficulty !== diffFilter) return false;
      return true;
    });
  }, [examFilter, kindFilter, diffFilter]);

  const diffLabel = { basic: 'Cơ bản', intermediate: 'Trung bình', advanced: 'Nâng cao' };

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <h1 className="page-title">Phòng Lab thực chiến</h1>
          <p className="page-desc">
            Thực hành ngay trên trình duyệt với Cisco IOS Simulator (chấm điểm tự động từng nhiệm vụ) hoặc đẩy nguyên topology sang máy chủ EVE-NG Community của bạn.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="form-select" style={{ width: 'auto' }} value={examFilter} onChange={(e) => setExamFilter(e.target.value)}>
            <option value="ALL">Tất cả chứng chỉ</option>
            <option value="ENCOR">ENCOR (350-401)</option>
            <option value="ENARSI">ENARSI (300-410)</option>
            <option value="SECPLUS">Security+ (SY0-701)</option>
          </select>
          <select className="form-select" style={{ width: 'auto' }} value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
            <option value="ALL">Mọi loại bài</option>
            <option value="config">Cấu hình (Build)</option>
            <option value="troubleshoot">Troubleshooting</option>
          </select>
          <select className="form-select" style={{ width: 'auto' }} value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)}>
            <option value="ALL">Mọi độ khó</option>
            <option value="basic">Cơ bản</option>
            <option value="intermediate">Trung bình</option>
            <option value="advanced">Nâng cao</option>
          </select>
        </div>
      </div>

      <div className="grid-2">
        {filtered.map((lab) => {
          const topic = getTopic(lab.topicId);
          const done = !!progress.labsDone[lab.id];
          return (
            <div className="panel" key={lab.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <span className={`badge ${examBadgeClass(lab.exam)}`}>{examLabel(lab.exam)}</span>
                  <span className={`badge ${lab.kind === 'troubleshoot' ? 'badge-warn' : 'badge-neutral'}`}>
                    {lab.kind === 'troubleshoot' ? 'Troubleshoot' : 'Cấu hình'}
                  </span>
                  <span className="badge badge-neutral">{diffLabel[lab.difficulty] || lab.difficulty}</span>
                </div>
                {done && <span className="badge badge-ok">✓ Hoàn thành</span>}
              </div>

              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: 16 }}>{lab.title}</h2>
                {topic && (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-subtle)' }}>
                    Chủ đề: <Link to={`/topic/${topic.id}`}>{topic.title}</Link>
                  </div>
                )}
              </div>

              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <span>
                  {lab.topology.nodes.length} thiết bị &bull; {lab.tasks.length} nhiệm vụ &bull; ~{lab.minutes} phút
                </span>
                <Link to={`/labs/${lab.id}`} className="btn btn-sm btn-primary">
                  Bắt đầu Lab
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
