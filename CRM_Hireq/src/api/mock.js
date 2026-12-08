// Fictional demo data so every page works before the backend is ready (VITE_USE_MOCK=true).
// It follows the same rules the backend must follow (rule 6.2), so the whole M4 flow can be
// tried end to end: test builder → invite → pre-check → proctored test → report → review.
//   · random paper by difficulty, only from the test's topics, new order for every candidate
//   · correct answers never sent to the candidate's browser
//   · 3-strike rule: warn → final → freeze (or terminate, if the test says so)
//   · integrity score = 100 minus the test's points per violation
//   · score worked out on submit; pass = above the pass mark AND integrity review cleared
// Everything lives in memory: reloading the page resets the demo.
import { TOPICS } from '../modules/m4/constants';
import { buildM5Routes, createRound1Invite } from './m5Mock';
import { buildCoreRoutes, who } from './coreMock';
import { buildM6Routes } from './m6Mock';
import { buildPortalRoutes } from './portalMock';
import { candById, candByName, events, hooks, jobs as allJobs, log } from './store';
import { currentUser } from '../shared/auth';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const VIOLATION_POINTS = {
  tab_switch: 10, left_fullscreen: 10, other_voice: 15, looking_away: 5,
  multiple_faces: 25, no_face: 10, phone_detected: 25, screen_share_stopped: 10, copy_paste: 10,
};
const MARKS = { easy: 1, medium: 2, hard: 3 };

// ---------- Question bank (unique questions; correct = index into options) ----------
const questions = [];
let qid = 0;
function add(text, topic, level, options, correct) {
  qid += 1;
  questions.push({ id: qid, text, topic, level, options, correct, marks: MARKS[level], used_in: (qid * 7) % 23 });
}
// Put the right answer at a position that changes from question to question.
function addCalc(text, topic, level, answer, wrong, unit = '') {
  const opts = [...wrong.slice(0, 3)];
  const pos = (qid + 1) % 4;
  opts.splice(pos, 0, answer);
  add(text, topic, level, opts.map((o) => `${o}${unit}`), pos);
}

// The questions shown on the design board
add('A team finishes a sprint in 12 days with 6 developers. How many days would 8 developers take, working at the same rate?', 'Logical reasoning', 'medium', ['9 days', '8 days', '10 days', '16 days'], 0);
add('Which number comes next: 3, 9, 27, 81, …?', 'Numerical', 'easy', ['162', '243', '324', '108'], 1);
add('Find the odd one out: React, Vue, Svelte, MySQL', 'Technical basics', 'easy', ['React', 'Vue', 'Svelte', 'MySQL'], 3);
add('A train 240 m long crosses a pole in 12 s. Its speed is…', 'Numerical', 'medium', ['20 m/s', '24 m/s', '18 m/s', '12 m/s'], 0);
add('If all leads are reviewers and some reviewers are admins, which must be true?', 'Logical reasoning', 'hard', ['All leads are admins', 'Some admins are leads', 'All leads are reviewers', 'No reviewer is a lead'], 2);
add('Choose the sentence with correct grammar.', 'Verbal', 'easy', ['She don’t like tea.', 'She doesn’t like tea.', 'She not like tea.', 'She doesn’t likes tea.'], 1);
add('What does HTTP status 404 mean?', 'Technical basics', 'easy', ['Server error', 'Not found', 'Unauthorised', 'Redirect'], 1);
add('Pick the word closest in meaning to “concise”.', 'Verbal', 'medium', ['Brief', 'Clear', 'Exact', 'Polite'], 0);
add('A clock shows 3:15. What is the angle between the hands?', 'Numerical', 'hard', ['0°', '7.5°', '15°', '22.5°'], 1);
add('Which data structure works first-in, first-out?', 'Technical basics', 'medium', ['Stack', 'Queue', 'Tree', 'Graph'], 1);
add('If CODE is written as DPEF, how is LOGIC written?', 'Logical reasoning', 'medium', ['MPHJD', 'MPHJE', 'KNFHB', 'MOHJD'], 0);
add('Which HTML tag is used for the largest heading?', 'Technical basics', 'easy', ['<head>', '<h6>', '<h1>', '<header>'], 2);
add('Choose the correctly spelt word.', 'Verbal', 'easy', ['Recieve', 'Receive', 'Receeve', 'Riceive'], 1);
add('Pick the word opposite in meaning to “expand”.', 'Verbal', 'medium', ['Grow', 'Shrink', 'Spread', 'Extend'], 1);
add('Which of these is NOT a JavaScript data type?', 'Technical basics', 'medium', ['Boolean', 'Undefined', 'Float', 'Symbol'], 2);
add('What is the time complexity of binary search on a sorted list?', 'Technical basics', 'hard', ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], 1);
add('Book is to Reading as Fork is to…', 'Logical reasoning', 'easy', ['Drawing', 'Writing', 'Eating', 'Stirring'], 2);
add('Statements: No cats are dogs. All dogs are pets. Which follows?', 'Logical reasoning', 'hard', ['No cats are pets', 'Some pets are not cats', 'All pets are dogs', 'Some cats are pets'], 1);

// Generated numerical / reasoning questions so every difficulty has enough unique questions
[[20, 45], [25, 30], [10, 18], [40, 64], [15, 27], [30, 51]].forEach(([p, v]) =>
  addCalc(`${p}% of a number is ${v}. What is the number?`, 'Numerical', 'easy', (v * 100) / p, [(v * 100) / p + 10, (v * 100) / p - 5, v * 2]));
[[2, 4], [5, 3], [7, 2], [4, 5]].forEach(([a, r]) =>
  addCalc(`Which number comes next: ${a}, ${a * r}, ${a * r * r}, …?`, 'Numerical', 'easy', a * r ** 3, [a * r ** 3 + a, a * r ** 3 * 2, a * r ** 3 - r]));
[[180, 9], [300, 15], [150, 6], [360, 12]].forEach(([l, t]) =>
  addCalc(`A train ${l} m long crosses a pole in ${t} s. Its speed is…`, 'Numerical', 'medium', l / t, [l / t + 4, l / t - 3, l / t + 8], ' m/s'));
[[10, 4, 5], [15, 6, 9], [8, 3, 4], [20, 5, 10]].forEach(([d, n, n2]) =>
  addCalc(`${n} people finish a job in ${d} days. How many days would ${n2} people take at the same rate?`, 'Logical reasoning', 'medium', (d * n) / n2, [(d * n) / n2 + 2, d + n2 - n, d * 2], ' days'));
[[2, 30], [9, 0], [4, 40], [6, 15], [11, 30]].forEach(([h, m]) => {
  const ang = Math.abs(30 * h - 5.5 * m);
  const a = ang > 180 ? 360 - ang : ang;
  addCalc(`A clock shows ${h}:${String(m).padStart(2, '0')}. What is the angle between the hands?`, 'Numerical', 'hard', a, [a + 15, Math.abs(a - 10), a + 30], '°');
});
[[3, 7], [4, 9], [6, 11]].forEach(([x, y]) =>
  addCalc(`If ${x}x + ${y} = ${x * 5 + y}, what is x?`, 'Numerical', 'medium', 5, [4, 6, 7]));

// ---------- Jobs, tests, attempts ----------
// Jobs come from M2 (shared store); tests can be linked only to open jobs of this company
const jobs = () => allJobs.filter((j) => j.company_id === 1 && ['open', 'pending', 'draft'].includes(j.status)).map((j) => ({ id: j.id, title: j.title, client: j.client || 'Internal' }));
const jobTitle = (id) => allJobs.find((j) => j.id === Number(id))?.title || 'Unknown job';
const allPoints = () => ({ ...VIOLATION_POINTS });

const tests = {
  7: {
    id: 7, name: 'React developer aptitude · v3', job_id: 1, duration_min: 45, pass_mark: 50,
    mix: { easy: 12, medium: 12, hard: 6 }, topics: [...TOPICS],
    proctoring: { media_required: true, face_match_required: true, after_third: 'freeze' },
    points: allPoints(), status: 'published', saved_at: new Date(Date.now() - 120000).toISOString(),
  },
  8: {
    id: 8, name: 'Full stack aptitude', job_id: 7, duration_min: 45, pass_mark: 50,
    mix: { easy: 12, medium: 12, hard: 6 }, topics: [...TOPICS],
    proctoring: { media_required: true, face_match_required: true, after_third: 'freeze' },
    points: allPoints(), status: 'published', saved_at: '2026-11-30T10:00:00+05:30',
  },
  9: {
    id: 9, name: 'Python aptitude · draft', job_id: 8, duration_min: 30, pass_mark: 50,
    mix: { easy: 8, medium: 6, hard: 2 }, topics: ['Numerical', 'Technical basics'],
    proctoring: { media_required: true, face_match_required: true, after_third: 'freeze' },
    points: allPoints(), status: 'draft', saved_at: '2026-12-01T16:20:00+05:30',
  },
};
let testSeq = 9;

// Invite tokens (sent by the backend when a candidate is shortlisted): token → test + candidate
const invites = {
  'demo-token': { test_id: 7, candidate: { name: 'Aisha Khan', initials: 'AK' }, valid_until: new Date(Date.now() + 6 * 86400000).toISOString() },
  'demo-2': { test_id: 7, candidate: { name: 'Ravi Nair', initials: 'RN' }, valid_until: new Date(Date.now() + 6 * 86400000).toISOString() },
  'demo-terminate': { test_id: 7, candidate: { name: 'Anil Kumar', initials: 'AK' }, valid_until: new Date(Date.now() + 6 * 86400000).toISOString(), after_third: 'terminate' },
};

// The test opens only for the signed-in candidate it was sent to (section 3A)
const mine = (inv) => {
  const u = currentUser();
  if (u.kind !== 'candidate') throw httpError(401, 'Sign in to your candidate portal to open the test.');
  // by email: one person can have several applications
  if (inv.candidate_id ? candById(inv.candidate_id)?.email !== u.email : inv.candidate.name !== u.name) throw httpError(403, 'This test link belongs to another candidate. Sign in with your own account.');
};

const attempts = {};
let attemptSeq = 40;
let violationSeq = 900;

const perQ = (secs, wrong = [], skipped = []) => secs.map((s, i) => ({ n: i + 1, seconds: s, correct: !wrong.includes(i) && !skipped.includes(i), skipped: skipped.includes(i) }));
// Finished attempts for the results list, report and review pages
attempts[31] = {
  id: 31, candidate: { name: 'Rahul Verma', initials: 'RV' }, job: 'Full Stack Developer', test_id: 8, test_name: 'Full stack aptitude',
  started_at: '2026-12-02T11:04:00+05:30', duration_sec: 2700, time_taken_sec: 1307, status: 'frozen',
  score_pct: 72, correct: 20, wrong: 6, skipped: 4, total: 30, pass_mark: 50, integrity: 50, review: null,
  violations: [
    { id: 1, type: 'tab_switch', at_sec: 492, points: 10, action: 'warn', clip_url: null },
    { id: 2, type: 'other_voice', at_sec: 940, points: 15, action: 'final', clip_url: null },
    { id: 3, type: 'multiple_faces', at_sec: 1307, points: 25, action: 'freeze', clip_url: null },
  ],
  per_question: perQ([34, 52, 41, 88, 30, 61, 47, 95, 38, 44, 70, 58], [2, 5, 10]),
};
attempts[30] = {
  id: 30, candidate: { name: 'Sameer Khan', initials: 'SK' }, job: 'Senior React Developer', test_id: 7, test_name: 'React developer aptitude · v3',
  started_at: '2026-12-02T15:30:00+05:30', duration_sec: 2700, time_taken_sec: 2290, status: 'submitted',
  score_pct: 66, correct: 19, wrong: 9, skipped: 2, total: 30, pass_mark: 50, integrity: 95, review: null,
  violations: [{ id: 4, type: 'looking_away', at_sec: 1210, points: 5, action: 'warn', clip_url: null }],
  per_question: perQ([40, 66, 52, 70, 31, 49, 80, 62, 45, 38, 59, 71], [1, 7], [11]),
};
attempts[29] = {
  id: 29, candidate: { name: 'Kavya Iyer', initials: 'KI' }, job: 'Senior React Developer', test_id: 7, test_name: 'React developer aptitude · v3',
  started_at: '2026-12-01T10:15:00+05:30', duration_sec: 2700, time_taken_sec: 2700, status: 'submitted',
  score_pct: 44, correct: 13, wrong: 12, skipped: 5, total: 30, pass_mark: 50, integrity: 100, review: null, violations: [],
  per_question: perQ([90, 85, 110, 60, 75, 95, 120, 80, 70, 65, 100, 88], [0, 2, 4, 6, 8], [9]),
};
attempts[28] = {
  id: 28, candidate: { name: 'Arjun Mehta', initials: 'AM' }, job: 'Senior React Developer', test_id: 7, test_name: 'React developer aptitude · v3',
  started_at: '2026-12-01T09:40:00+05:30', duration_sec: 2700, time_taken_sec: 1985, status: 'submitted',
  score_pct: 81, correct: 24, wrong: 5, skipped: 1, total: 30, pass_mark: 50, integrity: 100, review: null, violations: [],
  per_question: perQ([30, 45, 38, 52, 29, 41, 60, 35, 47, 33, 55, 40], [3, 9]),
};

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

function available(topics) {
  const c = { easy: 0, medium: 0, hard: 0 };
  questions.forEach((q) => { if (!topics || topics.includes(q.topic)) c[q.level] += 1; });
  return c;
}

function summary() {
  const c = available();
  const byTopic = {};
  TOPICS.forEach((t) => { byTopic[t] = available([t]); });
  const list = Object.values(tests);
  return { total: questions.length, ...c, by_topic: byTopic, tests_using_bank: list.length, drafts: list.filter((t) => t.status === 'draft').length };
}

function checkTest(t) {
  const have = available(t.topics);
  for (const lvl of ['easy', 'medium', 'hard']) {
    if (t.mix[lvl] > have[lvl]) throw httpError(400, `The bank has only ${have[lvl]} ${lvl} questions in the chosen topics; this test needs ${t.mix[lvl]}.`);
  }
}

function score(a) {
  let earned = 0; let max = 0; let correct = 0; let wrong = 0; let skipped = 0;
  const per = a.paper.map((q, i) => {
    const full = questions.find((x) => x.id === q.id);
    const ans = a.answers[q.id];
    const marks = full?.marks ?? 1;
    max += marks;
    let ok = false; let skip = false;
    if (!ans || ans.option == null) { skipped += 1; skip = true; } else if (full && ans.option === full.correct) { correct += 1; earned += marks; ok = true; } else wrong += 1;
    return { n: i + 1, seconds: ans?.time_spent_sec ?? 0, correct: ok, skipped: skip };
  });
  Object.assign(a, { score_pct: max ? Math.round((earned / max) * 100) : 0, correct, wrong, skipped, total: a.paper.length, per_question: per });
}

function row(a) {
  return { id: a.id, candidate: a.candidate, job: a.job, test_name: a.test_name, score_pct: a.score_pct, pass_mark: a.pass_mark, integrity: a.integrity,
    violation_count: a.violations.length, status: a.status, review: a.review, started_at: a.started_at };
}

const body = (cfg) => (typeof cfg.data === 'string' ? JSON.parse(cfg.data) : cfg.data || {});
const attemptOr404 = (id) => { const a = attempts[id]; if (!a) throw httpError(404, 'This test attempt was not found.'); return a; };
const openOr409 = (a) => { if (a.status !== 'in_progress') throw httpError(409, 'This test is closed. Answers can no longer be changed.'); };

const routes = [
  // ---- question bank ----
  ['get', /^\/m4\/questions\/summary\/$/, () => summary()],
  ['get', /^\/m4\/questions\/$/, (_, cfg) => {
    const { topic, level, search } = cfg.params || {};
    return questions.filter((q) => (!topic || q.topic === topic) && (!level || q.level === level) && (!search || q.text.toLowerCase().includes(String(search).toLowerCase())));
  }],
  ['post', /^\/m4\/questions\/import\/$/, () => ({ added: 24, skipped: 2, message: '24 questions added · 2 duplicates skipped' })],
  ['post', /^\/m4\/questions\/$/, (_, cfg) => { const b = body(cfg); qid += 1; const q = { id: qid, used_in: 0, ...b }; questions.unshift(q); return q; }],
  ['put', /^\/m4\/questions\/(\d+)\/$/, (m, cfg) => { const q = questions.find((x) => x.id === +m[1]); if (!q) throw httpError(404, 'Question not found.'); Object.assign(q, body(cfg)); return q; }],
  ['delete', /^\/m4\/questions\/(\d+)\/$/, (m) => { const i = questions.findIndex((x) => x.id === +m[1]); if (i < 0) throw httpError(404, 'Question not found.'); questions.splice(i, 1); return { ok: true }; }],

  // ---- tests ----
  ['get', /^\/m4\/jobs\/$/, () => jobs()],
  ['get', /^\/m4\/tests\/$/, () => Object.values(tests).sort((a, b) => b.id - a.id).map((t) => ({
    id: t.id, name: t.name, job: jobTitle(t.job_id), questions: t.mix.easy + t.mix.medium + t.mix.hard,
    duration_min: t.duration_min, pass_mark: t.pass_mark, status: t.status, saved_at: t.saved_at,
  }))],
  ['get', /^\/m4\/tests\/(\d+)\/$/, (m) => { if (!tests[m[1]]) throw httpError(404, 'This test was not found.'); return tests[m[1]]; }],
  ['post', /^\/m4\/tests\/$/, (_, cfg) => { testSeq += 1; tests[testSeq] = { ...body(cfg), id: testSeq, status: 'draft', saved_at: new Date().toISOString() }; return tests[testSeq]; }],
  ['put', /^\/m4\/tests\/(\d+)\/$/, (m, cfg) => {
    const t = tests[m[1]]; if (!t) throw httpError(404, 'This test was not found.');
    const b = body(cfg);
    if (t.status === 'published') checkTest({ ...t, ...b });
    Object.assign(t, b, { id: t.id, status: t.status, saved_at: new Date().toISOString() });
    return t;
  }],
  ['post', /^\/m4\/tests\/(\d+)\/publish\/$/, (m) => { const t = tests[m[1]]; checkTest(t); t.status = 'published'; return t; }],

  // ---- candidate test ----
  ['get', /^\/m4\/attempts\/invite\/([\w-]+)\/$/, (m) => {
    if (m[1] === 'expired') throw httpError(410, 'This test link has expired. Ask your recruiter for a new one.');
    const inv = invites[m[1]];
    if (!inv) throw httpError(404, 'This test link is not valid. Open the test from your candidate portal.');
    mine(inv);
    const prev = inv.attempt_id && attempts[inv.attempt_id];
    if (prev && prev.status !== 'in_progress') throw httpError(409, 'You have already taken this test. Check your portal for the result.');
    const t = tests[inv.test_id];
    return { token: m[1], candidate: inv.candidate, job: jobTitle(t.job_id), company: 'Zenith Tech',
      duration_min: t.duration_min, questions: t.mix.easy + t.mix.medium + t.mix.hard, valid_until: inv.valid_until, id_photo: true, retention_days: 90 };
  }],
  ['post', /^\/m4\/attempts\/invite\/([\w-]+)\/face-match\/$/, async () => { await wait(900); return { match: true, score: 96 }; }],
  ['post', /^\/m4\/attempts\/invite\/([\w-]+)\/start\/$/, (m, cfg) => {
    const inv = invites[m[1]];
    if (!inv) throw httpError(404, 'This test link is not valid.');
    mine(inv);
    if (!body(cfg).consent) throw httpError(400, 'Consent is required to start the test.');
    const t = tests[inv.test_id];
    const after = inv.after_third || t.proctoring.after_third;
    const prev = inv.attempt_id && attempts[inv.attempt_id];
    if (prev) {
      if (prev.status !== 'in_progress') throw httpError(409, 'You have already taken this test.');
      // Resume: same attempt, remaining time, saved answers (backend must do the same)
      const left = Math.max(0, prev.duration_sec - Math.round((Date.now() - prev.started) / 1000));
      return { attempt_id: prev.id, duration_sec: left, questions: prev.paper, after_third: after, answers: prev.answers };
    }
    const pick = (lvl, n) => shuffle(questions.filter((q) => q.level === lvl && t.topics.includes(q.topic))).slice(0, n);
    const paper = shuffle([...pick('easy', t.mix.easy), ...pick('medium', t.mix.medium), ...pick('hard', t.mix.hard)])
      .map(({ correct: _correct, used_in: _usedIn, ...q }) => q); // never send answers to the browser
    attemptSeq += 1;
    attempts[attemptSeq] = {
      id: attemptSeq, candidate: inv.candidate, candidate_id: inv.candidate_id, job: jobTitle(t.job_id), test_id: t.id, test_name: t.name, pass_mark: t.pass_mark,
      points: t.points, after_third: after, answers: {}, violations: [], integrity: 100, paper, status: 'in_progress',
      started: Date.now(), started_at: new Date().toISOString(), duration_sec: t.duration_min * 60, time_taken_sec: 0,
      score_pct: 0, correct: 0, wrong: 0, skipped: 0, total: paper.length, per_question: [], review: null,
    };
    inv.attempt_id = attemptSeq;
    return { attempt_id: attemptSeq, duration_sec: t.duration_min * 60, questions: paper, after_third: after };
  }],
  ['put', /^\/m4\/attempts\/(\d+)\/answer\/$/, (m, cfg) => { const a = attemptOr404(m[1]); openOr409(a); const b = body(cfg); a.answers[b.question_id] = b; return { saved: true }; }],
  ['post', /^\/m4\/attempts\/(\d+)\/violations\/$/, (m, cfg) => {
    const a = attemptOr404(m[1]); openOr409(a);
    const b = body(cfg);
    violationSeq += 1;
    const n = a.violations.length + 1;
    const action = n === 1 ? 'warn' : n === 2 ? 'final' : a.after_third === 'terminate' ? 'terminate' : 'freeze';
    const points = a.points?.[b.type] ?? VIOLATION_POINTS[b.type] ?? 10;
    a.integrity = Math.max(0, a.integrity - points);
    a.violations.push({ id: violationSeq, type: b.type, at_sec: b.at_sec, detail: b.detail, points, action, clip_url: null });
    if (action === 'freeze') a.status = 'frozen';
    if (action === 'terminate') a.status = 'terminated';
    if (n >= 3) { a.time_taken_sec = b.at_sec; score(a); events.aptitude(a); }
    return { violation_id: violationSeq, count: n, action, points, integrity: a.integrity };
  }],
  ['post', /^\/m4\/attempts\/(\d+)\/violations\/(\d+)\/clip\/$/, (m, cfg) => {
    const a = attemptOr404(m[1]);
    const v = a.violations.find((x) => x.id === +m[2]);
    const clip = cfg.data?.get?.('clip');
    const shot = cfg.data?.get?.('screenshot');
    if (v && clip) v.clip_url = URL.createObjectURL(clip);
    if (v && shot) v.screenshot_url = URL.createObjectURL(shot);
    return { uploaded: true };
  }],
  ['post', /^\/m4\/attempts\/(\d+)\/submit\/$/, (m) => {
    const a = attemptOr404(m[1]);
    if (a.status === 'in_progress') {
      a.status = 'submitted';
      a.time_taken_sec = Math.min(a.duration_sec, Math.round((Date.now() - a.started) / 1000));
    }
    score(a);
    // Above the pass mark with no flags → Round 1 invite (flagged tests wait for the integrity review)
    if (a.status === 'submitted' && !a.violations.length && a.score_pct > a.pass_mark) createRound1Invite(a);
    events.aptitude(a); // candidate status: Aptitude passed / Integrity review / Rejected
    return { answered: Object.values(a.answers).filter((x) => x.option != null).length, total: a.paper.length,
      time_taken_sec: a.time_taken_sec, warnings: a.violations.length, status: a.status, submitted_at: new Date().toISOString() };
  }],

  // ---- results, report, review ----
  ['get', /^\/m4\/attempts\/$/, () => Object.values(attempts).sort((x, y) => y.id - x.id).map(row)],
  ['get', /^\/m4\/attempts\/(\d+)\/report\/$/, (m) => {
    const a = attemptOr404(m[1]);
    if (a.status === 'in_progress') throw httpError(409, 'This candidate is still taking the test. The report is ready when they finish.');
    const { paper: _p, answers: _a, points: _pt, started: _s, ...rep } = a;
    return rep;
  }],
  // Signed, short-lived clip address; the backend saves who watched it and when (rule 6.5 audit)
  ['get', /^\/m4\/attempts\/(\d+)\/violations\/(\d+)\/clip\/$/, (m) => {
    const a = attemptOr404(m[1]);
    const v = a.violations.find((x) => x.id === +m[2]);
    if (!v) throw httpError(404, 'Clip not found.');
    log(currentUser().name, 'recordings.read', `Proctoring clip · ${a.candidate.name}`);
    return { url: v.clip_url, screenshot_url: v.screenshot_url || null };
  }],
  ['get', /^\/m4\/reviews\/$/, () => Object.values(attempts).filter((a) => a.violations.length && !a.review && a.status !== 'in_progress').map(row)],
  ['post', /^\/m4\/attempts\/(\d+)\/review\/$/, (m, cfg) => {
    const a = attemptOr404(m[1]);
    const b = body(cfg);
    if (!['hr_manager', 'recruiter'].includes(currentUser().role)) throw httpError(403, 'Only HR and recruiters can review flagged tests.');
    if (a.review) throw httpError(409, 'This test has already been reviewed.');
    if (!['valid', 'malpractice'].includes(b.decision)) throw httpError(400, 'Choose Valid or Malpractice.');
    if (!b.reason || b.reason.trim().length < 10) throw httpError(400, 'Write a reason of at least 10 characters.');
    if (b.decision === 'malpractice' && a.violations.every((v) => v.type === 'looking_away')) throw httpError(400, 'Eye movement alone can’t be marked as malpractice.');
    a.review = { ...b, by: currentUser().name, at: new Date().toISOString() };
    log(currentUser().name, 'proctoring.review', `${a.candidate.name} · ${b.decision === 'valid' ? 'Valid' : 'Malpractice'}`, { reason: b.reason.trim() });
    if (b.decision === 'valid' && a.score_pct > a.pass_mark && a.status !== 'in_progress') createRound1Invite(a);
    events.aptitude(a);
    return a.review;
  }],
];

routes.push(...buildM5Routes({ httpError, body }));
routes.push(...buildCoreRoutes({ httpError, body }));
routes.push(...buildM6Routes({ httpError, body, who }));
routes.push(...buildPortalRoutes({ httpError, body, who }));

// M3 → M4: a shortlisted candidate gets the aptitude test link of their job, valid 7 days (workflow step 6)
hooks.createTestInvite = (c) => {
  const t = Object.values(tests).find((x) => x.job_id === c.job_id && x.status === 'published');
  if (!t) return null;
  const token = `apt-${c.id}`;
  invites[token] = { test_id: t.id, candidate: { name: c.name, initials: c.initials }, candidate_id: c.id, valid_until: new Date(Date.now() + 7 * 86400000).toISOString() };
  return token;
};
// Seeded invites and attempts belong to seeded candidates
Object.values(invites).forEach((inv) => { inv.candidate_id = candByName(inv.candidate.name)?.id; });
Object.values(attempts).forEach((a) => { a.candidate_id = candByName(a.candidate.name)?.id; });
invites['t-nikhil'] = { test_id: 8, candidate: { name: 'Nikhil Joshi', initials: 'NJ' }, candidate_id: candByName('Nikhil Joshi')?.id, valid_until: new Date(Date.now() + 5 * 86400000).toISOString() };

function httpError(status, detail) {
  const e = new Error(detail); e.response = { status, data: { detail } }; return e;
}

export async function mockAdapter(config) {
  await wait(150 + Math.random() * 200);
  const base = (config.baseURL || '').replace(/\/$/, '');
  const url = (config.url || '').replace(base, '');
  const method = (config.method || 'get').toLowerCase();
  for (const [m, re, fn] of routes) {
    const match = m === method && url.match(re);
    if (match) {
      try {
        const data = await fn(match, config);
        return { data, status: 200, statusText: 'OK', headers: {}, config, request: {} };
      } catch (err) {
        err.config = config; throw err;
      }
    }
  }
  throw Object.assign(httpError(404, 'Not found'), { config });
}

export { TOPICS };
