import React from 'react';
import { Link } from 'react-router-dom';
import { examBadgeClass, exams, getTopicsByExam } from '../content/topics/index.js';
import { labs } from '../content/labs/index.js';

export default function ExamTrack({ examId, progress }) {
  const exam = exams.find((e) => e.id === examId);
  const examTopics = getTopicsByExam(examId);
  const doneCount = examTopics.filter((t) => progress.topicsDone[t.id]).length;
  const accent = examId === 'ENARSI' ? 'enarsi' : examId === 'SECPLUS' ? 'secplus' : '';

  if (!exam) return <div className="page-wrap">Không tìm thấy chứng chỉ.</div>;

  return (
    <div className="page-wrap">
      <div className="page-header">
        <div>
          <span className={`badge ${examBadgeClass(exam.id)}`} style={{ marginBottom: 8 }}>
            {exam.vendor || 'Cisco'} {exam.label || exam.id} {exam.code}
          </span>
          <h1 className="page-title">{exam.title}</h1>
          <p className="page-desc">{exam.shortDesc}</p>
        </div>
        <div style={{ minWidth: 180 }}>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 4, textAlign: 'right' }}>
            Tiến độ: <strong>{doneCount}/{examTopics.length}</strong> chủ đề
          </div>
          <div className="progress-track">
            <div
              className={`progress-fill ${accent}`}
              style={{ width: `${examTopics.length ? Math.round((doneCount / examTopics.length) * 100) : 0}%` }}
            />
          </div>
        </div>
      </div>

      {exam.domains.map((domain) => {
        const domainTopics = examTopics.filter((t) => t.domain === domain.name);
        if (!domainTopics.length) return null;

        return (
          <div className="domain-group" key={domain.name}>
            <div className="domain-header">
              <span>{domain.name}</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-subtle)' }}>
                Trọng số đề thi: {domain.weight}%
              </span>
            </div>
            <div className="topic-list">
              {domainTopics.map((topic) => {
                const done = !!progress.topicsDone[topic.id];
                const qScore = progress.quizScores[topic.id];
                const linkedLabs = labs.filter((l) => l.topicId === topic.id);

                return (
                  <div className="topic-row" key={topic.id}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Link to={`/topic/${topic.id}`} className="topic-row-title" style={{ color: 'var(--ink)' }}>
                        {topic.title}
                      </Link>
                      <div className="topic-row-summary">{topic.summary}</div>
                      {linkedLabs.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                          {linkedLabs.map((l) => (
                            <Link key={l.id} to={`/labs/${l.id}`} className="badge badge-neutral" style={{ textDecoration: 'none' }}>
                              Lab: {l.title}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      {qScore && (
                        <span className="badge badge-neutral" title="Điểm trắc nghiệm cao nhất">
                          Quiz {qScore.best}/{qScore.total}
                        </span>
                      )}
                      {done && <span className="badge badge-ok">Đã học</span>}
                      <Link to={`/topic/${topic.id}`} className="btn btn-sm">
                        Học bài
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
