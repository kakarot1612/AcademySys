// LocalStorage persistence for study progress, quiz scores, and lab simulator states.

const KEY = 'ccnp-academy-progress-v1';

function loadAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

function saveAll(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function getProgress() {
  const d = loadAll();
  return {
    topicsDone: d.topicsDone || {}, // topicId -> true
    quizScores: d.quizScores || {}, // topicId -> { best, total }
    labsDone: d.labsDone || {}, // labId -> true
    eveLabs: d.eveLabs || {}, // labId -> { labPath, nodes }
  };
}

export function toggleTopicDone(topicId, done) {
  const d = loadAll();
  d.topicsDone = d.topicsDone || {};
  if (done) d.topicsDone[topicId] = true;
  else delete d.topicsDone[topicId];
  saveAll(d);
  return getProgress();
}

export function saveQuizScore(topicId, score, total) {
  const d = loadAll();
  d.quizScores = d.quizScores || {};
  const prev = d.quizScores[topicId]?.best || 0;
  d.quizScores[topicId] = { best: Math.max(prev, score), last: score, total };
  if (total > 0 && score / total >= 0.7) {
    d.topicsDone = d.topicsDone || {};
    d.topicsDone[topicId] = true;
  }
  saveAll(d);
  return getProgress();
}

export function markLabDone(labId, done = true) {
  const d = loadAll();
  d.labsDone = d.labsDone || {};
  if (done) d.labsDone[labId] = true;
  else delete d.labsDone[labId];
  saveAll(d);
  return getProgress();
}

export function saveEveDeployment(labId, info) {
  const d = loadAll();
  d.eveLabs = d.eveLabs || {};
  if (info) d.eveLabs[labId] = info;
  else delete d.eveLabs[labId];
  saveAll(d);
}

export function getEveDeployment(labId) {
  return loadAll().eveLabs?.[labId] || null;
}

export function saveLabSnapshot(labId, jsonObj) {
  try {
    localStorage.setItem(`ccnp-lab-state-${labId}`, JSON.stringify(jsonObj));
  } catch {
    // ignore
  }
}

export function loadLabSnapshot(labId) {
  try {
    const raw = localStorage.getItem(`ccnp-lab-state-${labId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLabSnapshot(labId) {
  try {
    localStorage.removeItem(`ccnp-lab-state-${labId}`);
  } catch {
    // ignore
  }
}
