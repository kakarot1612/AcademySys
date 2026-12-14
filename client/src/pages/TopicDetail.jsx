import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { examBadgeClass, examLabel, getTopic, getTopicsByExam } from '../content/topics/index.js';
import { labs } from '../content/labs/index.js';
import Markdown from '../components/Markdown.jsx';

export default function TopicDetail({ progress, onToggleDone, onSaveQuiz }) {
  const { topicId } = useParams();
  const topic = getTopic(topicId);
  const [tab, setTab] = useState('theory'); // theory | commands | quiz
  const [answers, setAnswers] = useState({}); // qIdx -> number | number[]
  const [submitted, setSubmitted] = useState(false);

  const siblings = useMemo(() => (topic ? getTopicsByExam(topic.exam) : []), [topic]);
  const curIdx = siblings.findIndex((t) => t.id === topicId);
  const prevTopic = curIdx > 0 ? siblings[curIdx - 1] : null;
  const nextTopic = curIdx >= 0 && curIdx < siblings.length - 1 ? siblings[curIdx + 1] : null;
  const linkedLabs = useMemo(() => labs.filter((l) => l.topicId === topicId), [topicId]);

  if (!topic) {
    return (
      <div className="page-wrap">
        <p>Không tìm thấy chủ đề này.</p>
        <Link to="/" className="btn">Về trang chủ</Link>
      </div>
    );
  }

  const done = !!progress.topicsDone[topic.id];

  function toggleOpt(qIdx, optIdx, isMulti) {
    if (submitted) return;
    setAnswers((prev) => {
      if (!isMulti) return { ...prev, [qIdx]: optIdx };
      const cur = Array.isArray(prev[qIdx]) ? prev[qIdx] : [];
      const next = cur.includes(optIdx) ? cur.filter((x) => x !== optIdx) : [...cur, optIdx].sort();
      return { ...prev, [qIdx]: next };
    });
  }

  function isQuestionCorrect(q, qIdx) {
    const ans = answers[qIdx];
    if (Array.isArray(q.answer)) {
      const want = [...q.answer].sort().join(',');
      const got = Array.isArray(ans) ? [...ans].sort().join(',') : '';
      return want === got;
    }
    return ans === q.answer;
  }

  function submitQuiz() {
    let score = 0;
    topic.quiz.forEach((q, idx) => {
      if (isQuestionCorrect(q, idx)) score++;
    });
    setSubmitted(true);
    onSaveQuiz(topic.id, score, topic.quiz.length);
  }

  function resetQuiz() {
    setAnswers({});
    setSubmitted(false);
  }

  const scoreNow = submitted ? topic.quiz.filter((q, i) => isQuestionCorrect(q, i)).length : 0;

  return (
    <div className="page-wrap">
      <div style={{ marginBottom: 12, fontSize: 13 }}>
        <Link to={`/exam/${topic.exam.toLowerCase()}`}>← Quay lại lộ trình {examLabel(topic.exam)}</Link>
      </div>

      <div className="page-header">
        <div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
            <span className={`badge ${examBadgeClass(topic.exam)}`}>{examLabel(topic.exam)}</span>
            <span className="badge badge-neutral">{topic.domain}</span>
          </div>
          <h1 className="page-title">{topic.title}</h1>
          <p className="page-desc">{topic.summary}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`btn ${done ? 'btn-enarsi' : ''}`} onClick={() => onToggleDone(topic.id, !done)}>
            {done ? '✓ Đã hoàn thành' : 'Đánh dấu đã học'}
          </button>
          {linkedLabs[0] && (
            <Link to={`/labs/${linkedLabs[0].id}`} className="btn btn-primary">
              Thực hành Lab
            </Link>
          )}
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'theory' ? 'active' : ''}`} onClick={() => setTab('theory')}>
          Lý thuyết ({topic.sections.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'commands' ? 'active' : ''}`} onClick={() => setTab('commands')}>
          Lệnh IOS quan trọng ({topic.keyCommands.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'quiz' ? 'active' : ''}`} onClick={() => setTab('quiz')}>
          Trắc nghiệm ({topic.quiz.length})
        </button>
      </div>

      {tab === 'theory' && (
        <div>
          {topic.sections.map((sec, idx) => (
            <section className="panel" key={idx} style={{ marginBottom: 16 }}>
              <h2 style={{ margin: '0 0 10px', fontSize: 18 }}>{sec.heading}</h2>
              <Markdown text={sec.body} />
            </section>
          ))}

          {linkedLabs.length > 0 && (
            <div className="panel" style={{ marginTop: 20 }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>Bài Lab thực chiến liên quan</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {linkedLabs.map((l) => (
                  <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <strong>{l.title}</strong>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        {l.kind === 'troubleshoot' ? 'Troubleshooting' : 'Cấu hình'} &bull; {l.tasks.length} nhiệm vụ &bull; ~{l.minutes} phút
                      </div>
                    </div>
                    <Link to={`/labs/${l.id}`} className="btn btn-sm btn-primary">
                      Mở Lab
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
            {prevTopic ? (
              <Link to={`/topic/${prevTopic.id}`} className="btn" onClick={() => { setTab('theory'); resetQuiz(); }}>
                ← {prevTopic.title}
              </Link>
            ) : <span />}
            {nextTopic && (
              <Link to={`/topic/${nextTopic.id}`} className="btn btn-primary" onClick={() => { setTab('theory'); resetQuiz(); }}>
                {nextTopic.title} →
              </Link>
            )}
          </div>
        </div>
      )}

      {tab === 'commands' && (
        <div className="panel">
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left' }}>
                <th style={{ padding: '8px 10px', width: '44%' }}>Câu lệnh Cisco IOS</th>
                <th style={{ padding: '8px 10px' }}>Tác dụng / Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {topic.keyCommands.map((c, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '9px 10px', fontFamily: 'var(--font-mono)', fontSize: 12.5, color: '#0c4a6e' }}>{c.cmd}</td>
                  <td style={{ padding: '9px 10px', color: 'var(--ink-muted)' }}>{c.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'quiz' && (
        <div>
          {submitted && (
            <div className={`alert ${scoreNow / topic.quiz.length >= 0.7 ? 'alert-ok' : 'alert-info'}`}>
              Kết quả: <strong>{scoreNow}/{topic.quiz.length}</strong> câu đúng ({Math.round((scoreNow / topic.quiz.length) * 100)}%).{' '}
              {scoreNow / topic.quiz.length >= 0.7 ? 'Chủ đề đã được tự động đánh dấu hoàn thành!' : 'Đạt từ 70% trở lên để hoàn thành chủ đề.'}
              <button type="button" className="btn btn-sm" style={{ marginLeft: 12 }} onClick={resetQuiz}>
                Làm lại
              </button>
            </div>
          )}

          {topic.quiz.map((q, qIdx) => {
            const isMulti = Array.isArray(q.answer);
            const sel = answers[qIdx];
            const correctSet = new Set(isMulti ? q.answer : [q.answer]);

            return (
              <div className="quiz-card" key={qIdx}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>
                  Câu {qIdx + 1}: {q.q}{' '}
                  {isMulti && <span className="badge badge-neutral">Chọn {q.answer.length} đáp án</span>}
                </div>
                {q.options.map((opt, oIdx) => {
                  const isSel = isMulti ? Array.isArray(sel) && sel.includes(oIdx) : sel === oIdx;
                  let cls = 'quiz-opt';
                  if (submitted) {
                    if (correctSet.has(oIdx)) cls += ' correct';
                    else if (isSel) cls += ' wrong';
                  } else if (isSel) {
                    cls += ' selected';
                  }
                  return (
                    <button type="button" key={oIdx} className={cls} onClick={() => toggleOpt(qIdx, oIdx, isMulti)}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{String.fromCharCode(65 + oIdx)}.</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
                {submitted && (
                  <div className="quiz-explain">
                    <strong>Giải thích:</strong> {q.explain}
                  </div>
                )}
              </div>
            );
          })}

          {!submitted && (
            <button type="button" className="btn btn-primary" onClick={submitQuiz}>
              Nộp bài &amp; xem đáp án
            </button>
          )}
        </div>
      )}
    </div>
  );
}
