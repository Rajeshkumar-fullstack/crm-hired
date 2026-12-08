// M5 fictional mock backend (VITE_USE_MOCK=true). It follows the rules the real backend must follow:
//   · Round 1 is booked only into open slots: a tech-panel interviewer is free (availability + calendar busy times)
//   · slots: AM 9:00–12:30 (3) and PM 2:00–6:00 (4), 45-min interview + 15-min break, IST
//   · candidate can reschedule once; a missed interview gets one reminder and one more slot, then No-show
//   · 8–12 questions from the job and the CV, a follow-up on a weak answer, 30-minute limit
//   · scorecard: technical 35 %, problem solving 25 %, practical 20 %, communication 10 %, confidence 10 %; 60 % and above → Pass
//   · every score has a reason and evidence from the answer; model version and time saved
//   · Interviewer sees only assigned interviews; Management sees scores but not recordings; every recording view logged
import { currentUser } from '../shared/auth';
import { candidates, events, jobs as allJobs, log } from './store';
import { addDays, atIST, minutesIST, mondayOf, weekday, workWeek, ymdIST } from '../shared/utils/ist';

export const SLOT_RULES = {
  am: ['09:00', '10:00', '11:00'], pm: ['14:00', '15:00', '16:00', '17:00'],
  interview_min: 45, break_min: 15, lunch: '12:30 – 2:00 PM', timezone: 'IST (UTC+5:30)',
};
export const WEIGHTS = { technical: 35, problem_solving: 25, practical: 20, communication: 10, confidence: 10 };
const PASS = 60;
const MIN_Q = 8;
const MAX_Q = 12;
const MODEL = 'gemini-2.5-pro · interview-scoring v3';

const people = [
  { id: 'km', name: 'Karthik M', initials: 'KM', role: 'Tech panel · React', panel: 'tech', calendar: 'Outlook' },
  { id: 'ar', name: 'Aditi Rao', initials: 'AR', role: 'Tech panel · Backend', panel: 'tech', calendar: 'Google Calendar' },
  { id: 'nk', name: 'Nisha Kapoor', initials: 'NK', role: 'HR Manager', panel: 'hr', calendar: 'Outlook' },
];
const person = (id) => people.find((p) => p.id === id);
// Weekly pattern from the design board (Mon … Fri); saved weeks override it
const PATTERN = { km: ['am', 'am', 'pm', 'off', 'am'], ar: ['pm', 'pm', 'am', 'am', 'off'], nk: ['am', 'off', 'am', 'pm', 'pm'] };
const saved = {}; // saved[personId][ymd] = 'am' | 'pm' | 'off'
const availability = (pid, ymd) => saved[pid]?.[ymd] ?? (weekday(ymd) >= 1 && weekday(ymd) <= 5 ? PATTERN[pid][weekday(ymd) - 1] : 'off');
// Busy times read from the interviewer's Outlook / Google calendar (blocked even inside open slots)
const busy = (pid, startIso) => pid === 'ar' && weekday(ymdIST(new Date(startIso))) === 3 && minutesIST(startIso) === 600;

const TODAY = ymdIST();
const WEEK = mondayOf(TODAY);
const day = (n) => addDays(WEEK, n); // 0 = Monday of this week
const iso = (ymd, hhmm) => atIST(ymd, hhmm).toISOString();

// ---------- interviews (calendar events) ----------
let interviewSeq = 100;
const interviews = [];
function addInterview(x) { interviewSeq += 1; const i = { id: interviewSeq, minutes: 45, reschedules: 0, status: 'booked', meeting: null, token: null, scorecard_id: null, ...x }; interviews.push(i); return i; }

// ---------- invites (candidate's Round 1 link) ----------
const invites = {};
function addInvite(token, x) {
  invites[token] = { token, kind: 'round1', company: 'Zenith Tech', status: 'pick', interview_id: null, reschedules_left: 1, extra_slot_used: false,
    invited_at: new Date(Date.now() - 86400000).toISOString(), valid_until: atIST(addDays(TODAY, 7), '23:59').toISOString(),
    reminders: ['Invite sent by email and WhatsApp'], ...x };
  return invites[token];
}

// Questions made from the job and the candidate's CV (the AI service does this in production)
const CV = {
  default: { project: 'a dashboard that loads 2 lakh rows', last: 'your last role', skills: ['React', 'REST APIs'] },
  'Mohammed Javed': { project: 'the order-tracking app with live updates', last: 'Orbit Labs', skills: ['React', 'WebSockets'] },
  'Neha Bansal': { project: 'the design-system migration to Tailwind', last: 'Brightline', skills: ['React', 'Tailwind CSS'] },
};
function makeQuestions(name, job) {
  const cv = CV[name] || CV.default;
  return [
    { text: `Welcome! To start, tell me about ${cv.project}, which you mention in your CV. What was your part in it?`, criterion: 'practical', keywords: ['built', 'team', 'users', 'performance', 'designed', 'led'], follow: 'What was the hardest technical problem in that project, and how did you solve it?' },
    { text: `For the ${job} role: how does React decide when to re-render a component, and how do you stop needless re-renders?`, criterion: 'technical', keywords: ['state', 'props', 'memo', 'usememo', 'usecallback', 'key', 'context'], follow: 'Can you give a real example where memoisation did not help, and why?' },
    { text: 'A page in production became slow after a release. Walk me through how you would find and fix the cause.', criterion: 'problem_solving', keywords: ['profile', 'profiler', 'network', 'measure', 'bundle', 'lighthouse', 'compare', 'rollback'], follow: 'How would you prove your fix worked before telling the team?' },
    { text: 'Explain the difference between server state and client state, and which tools you would use for each.', criterion: 'technical', keywords: ['cache', 'query', 'redux', 'zustand', 'server', 'fetch', 'stale'], follow: 'How do you keep the cached server data fresh?' },
    { text: `At ${cv.last} you worked with ${cv.skills.join(' and ')}. How did you handle errors and loading states across many API calls?`, criterion: 'practical', keywords: ['retry', 'error', 'loading', 'boundary', 'toast', 'timeout', 'skeleton'], follow: 'What does the user see when the network drops in the middle of a form?' },
    { text: 'How would you make a form accessible for someone using only a keyboard or a screen reader?', criterion: 'technical', keywords: ['label', 'aria', 'focus', 'tab', 'contrast', 'error', 'keyboard'], follow: 'How would you test it?' },
    { text: 'Two features you own are due on the same day and you can finish only one. How do you decide, and who do you tell?', criterion: 'problem_solving', keywords: ['priority', 'impact', 'manager', 'stakeholder', 'deadline', 'customer', 'tell'], follow: 'What would you do if your manager disagreed with your choice?' },
    { text: 'How do you write tests for a component that fetches data? What do you test and what do you leave out?', criterion: 'practical', keywords: ['mock', 'jest', 'testing library', 'msw', 'unit', 'integration', 'edge'], follow: 'How do you stop such tests from being flaky?' },
    { text: 'Last question: what would you improve first in a large React codebase you have just joined, and why?', criterion: 'problem_solving', keywords: ['read', 'tests', 'types', 'typescript', 'performance', 'document', 'refactor'], follow: 'How would you get the team to agree with that change?' },
  ].map((q, i) => ({ ...q, id: `q${i + 1}` }));
}

// ---------- scorecards ----------
let scorecardSeq = 10;
const scorecards = {};
const CRITERIA = [
  ['technical', 'Technical knowledge'], ['problem_solving', 'Problem solving'], ['practical', 'Practical understanding'],
  ['communication', 'Communication'], ['confidence', 'Confidence'],
];
const words = (t) => (t || '').trim().split(/\s+/).filter(Boolean).length;
function scoreAnswer(q, text) {
  const w = words(text);
  if (!w) return 0;
  const low = text.toLowerCase();
  const kw = q.keywords.filter((k) => low.includes(k)).length;
  return Math.min(100, Math.round(25 + Math.min(w, 60) * 0.9 + kw * 9));
}
const quote = (t, n = 22) => { const w = t.trim().split(/\s+/); return w.length > n ? `${w.slice(0, n).join(' ')}…` : t.trim(); };

function buildScorecard({ candidate, job, interviewer_id, started_at, answers, duration_sec, recording_url = null, recording_deleted = false }) {
  const per = answers.map((a) => ({ ...a, score: scoreAnswer(a.q, a.transcript) }));
  const by = (c) => per.filter((a) => a.q.criterion === c);
  const avg = (xs) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : 0);
  const best = (xs) => xs.filter((a) => words(a.transcript)).sort((x, y) => y.score - x.score)[0];
  const avgWords = avg(per.map((a) => words(a.transcript)));
  const answered = per.filter((a) => words(a.transcript)).length;
  const comm = Math.min(100, Math.round(35 + Math.min(avgWords, 70) * 0.85));
  const conf = Math.min(100, Math.round(40 + (answered / Math.max(1, per.length)) * 45 + (per.filter((a) => a.follow_up_of).length ? -5 : 5)));
  const crit = CRITERIA.map(([key, label]) => {
    const xs = key === 'communication' || key === 'confidence' ? per : by(key);
    const score = key === 'communication' ? comm : key === 'confidence' ? conf : avg(xs.map((a) => a.score));
    const b = best(xs);
    const reason = key === 'communication' ? (avgWords >= 40 ? 'Clear, complete answers with examples.' : avgWords >= 20 ? 'Answers were clear but often short.' : 'Answers were very short; ideas were hard to follow.')
      : key === 'confidence' ? (answered === per.length ? 'Answered every question without long pauses.' : `Skipped or gave no answer to ${per.length - answered} question(s).`)
        : score >= 75 ? 'Strong, specific answers with the right terms.' : score >= 60 ? 'Correct basics; some answers lacked depth.' : 'Missed key points the job needs.';
    return { key, label, weight: WEIGHTS[key], score, reason, evidence: b ? { text: quote(b.transcript), at_sec: b.from_sec, question: b.n } : null };
  });
  const total = Math.round(crit.reduce((s, c) => s + (c.score * c.weight) / 100, 0));
  scorecardSeq += 1;
  const transcript = [];
  per.forEach((a) => {
    transcript.push({ at_sec: Math.max(0, a.from_sec - 8), speaker: 'ai', text: a.q.text });
    transcript.push({ at_sec: a.from_sec, speaker: 'candidate', text: a.transcript || '(no answer)' });
  });
  scorecards[scorecardSeq] = {
    id: scorecardSeq, candidate, job, round: 'Round 1 · AI interview', interviewer: person(interviewer_id), interviewer_id, started_at, duration_sec,
    total, pass_mark: PASS, result: total >= PASS ? 'pass' : 'fail', criteria: crit,
    questions: per.map((a) => ({ n: a.n, text: a.q.text, follow_up_of: a.follow_up_of || null, answer: a.transcript || '', score: a.score, at_sec: a.from_sec, criterion: a.q.criterion })),
    transcript, model_version: MODEL, scored_at: new Date(new Date(started_at).getTime() + (duration_sec + 300) * 1000).toISOString(),
    recording: { url: recording_url, deleted: recording_deleted, retention_days: 90 }, override: null, feedback: [],
  };
  return scorecards[scorecardSeq];
}

// Seed answers for finished interviews (fictional)
// Each text answers the next base question; { f: text } answers the follow-up on the previous (weak) answer,
// exactly as a live session asks them.
function seedAnswers(name, job, texts, startSec = 30) {
  const qs = makeQuestions(name, job);
  let t = startSec; let base = 0;
  return texts.map((item, i) => {
    const fu = typeof item === 'object';
    const tx = fu ? item.f : item;
    const prev = qs[base - 1];
    const q = fu ? { id: `${prev.id}-f`, text: `Let's go a little deeper. ${prev.follow}`, criterion: prev.criterion, keywords: prev.keywords, follow: prev.follow, follow_up_of: i } : qs[base++];
    const a = { n: i + 1, q, follow_up_of: fu ? i : null, transcript: tx, from_sec: t };
    t += 95 + words(tx) * 2;
    return a;
  });
}
const GOOD = [
  'I built the dashboard with a small team of three. I designed the table virtualisation so users could scroll two lakh rows, and I led the performance work with the profiler, which cut load time from nine to two seconds.',
  'React re-renders when state or props change, or when the parent re-renders. I use memo for heavy children, useMemo and useCallback for stable props, and correct keys in lists. Context changes also re-render consumers so I split contexts.',
  'First I measure: I compare the release with the previous one in Lighthouse and the React profiler, check the network tab and bundle size. If a large library was added I code-split it. If it is serious I roll back first, then fix.',
  'Server state is data that lives on the server, like orders, and needs caching and refetching, so I use React Query. Client state is UI state like an open modal, so useState or Zustand is enough. Redux only if the team already uses it.',
  'I wrapped calls in one API client with timeout and retry, showed skeleton loading states, and used an error boundary plus a toast with a retry button so the user never lost the form.',
  'Every input has a label, errors are linked with aria-describedby, focus moves to the first error, and the tab order follows the page. I check colour contrast and test with NVDA and keyboard only.',
  'I compare impact for customers and the deadline risk, pick the one with higher impact, and tell my manager and the stakeholder of the other feature the same day with a new date.',
  'I use Testing Library with MSW to mock the API. I test loading, success, empty and error states and what the user sees, not implementation details. Edge cases like a slow network get one integration test.',
  'I would read the code and add types with TypeScript where bugs repeat, add tests around the risky parts, and document the setup, because that makes every later refactor safer.',
];
const WEAK = ['I worked on the dashboard.', 'When state changes.', 'I would check the code and fix it.', 'Server state is from the server.', 'I show a loading spinner.', 'Add labels.', 'I ask my manager.', 'I write unit tests.', 'Clean the code.'];

function seed() {
  // This week, as on the design board
  const sneha = addInterview({ kind: 'round1', candidate: { name: 'Sneha Iyer', initials: 'SI' }, job: 'Senior React Developer', start: iso(day(0), '11:00'), status: 'completed', interviewer_id: 'km' });
  sneha.scorecard_id = buildScorecard({ candidate: sneha.candidate, job: sneha.job, interviewer_id: 'km', started_at: sneha.start, duration_sec: 1420, answers: seedAnswers('Sneha Iyer', sneha.job, [WEAK[0], { f: 'It was hard to make the table fast but we fixed it.' }, ...WEAK.slice(1, 5), GOOD[5], WEAK[6], WEAK[7], WEAK[8]]) }).id;
  const arjun = addInterview({ kind: 'round1', candidate: { name: 'Arjun Mehta', initials: 'AM' }, job: 'Senior React Developer', start: iso(day(1), '10:00'), status: 'completed', interviewer_id: 'km' });
  arjun.scorecard_id = buildScorecard({ candidate: arjun.candidate, job: arjun.job, interviewer_id: 'km', started_at: arjun.start, duration_sec: 1610, answers: seedAnswers('Arjun Mehta', arjun.job, [GOOD[0], GOOD[1], WEAK[2], { f: 'I would compare the profiler and network tab before and after the fix, and check the Lighthouse score on the same device, then share the numbers with the team.' }, GOOD[3], GOOD[4], GOOD[5], GOOD[6], GOOD[7], GOOD[8]]) }).id;
  addInterview({ kind: 'client_call', candidate: { name: 'Zenith Tech', initials: 'ZT' }, job: 'Shortlist review', start: iso(day(1), '15:00'), status: 'confirmed', interviewer_id: 'nk', meeting: 'teams' });
  addInterview({ kind: 'hr', candidate: { name: 'Anita Kumar', initials: 'AK' }, job: 'Data Analyst', start: iso(day(2), '12:00'), status: 'confirmed', interviewer_id: 'nk', meeting: 'meet', reschedules: 1 });
  addInterview({ kind: 'hr', candidate: { name: 'Priya Sharma', initials: 'PS' }, job: 'Senior React Developer', start: iso(day(3), '11:00'), status: 'confirmed', interviewer_id: 'nk', meeting: 'teams' });
  const javed = addInterview({ kind: 'round1', candidate: { name: 'Mohammed Javed', initials: 'MJ' }, job: 'Senior React Developer', start: iso(day(3), '16:00'), status: 'booked', interviewer_id: 'km', token: 'r1-javed' });
  addInvite('r1-javed', { candidate: javed.candidate, job: javed.job, status: 'booked', interview_id: javed.id });
  const neha = addInterview({ kind: 'round1', candidate: { name: 'Neha Bansal', initials: 'NB' }, job: 'Senior React Developer', start: iso(day(4), '14:00'), status: 'booked', interviewer_id: 'ar', token: 'r1-neha', reschedules: 1 });
  addInvite('r1-neha', { candidate: neha.candidate, job: neha.job, status: 'booked', interview_id: neha.id, reschedules_left: 0 });

  // Last week: Priya's Round 1 (the timeline on the candidate profile shows 78 % Pass)
  const priya = addInterview({ kind: 'round1', candidate: { name: 'Priya Sharma', initials: 'PS' }, job: 'Senior React Developer', start: iso(addDays(WEEK, -3), '10:00'), status: 'completed', interviewer_id: 'km' });
  priya.scorecard_id = buildScorecard({ candidate: priya.candidate, job: priya.job, interviewer_id: 'km', started_at: priya.start, duration_sec: 1580, answers: seedAnswers('Priya Sharma', priya.job, GOOD) }).id;
  // A missed interview (one more slot offered) and a No-show (missed twice)
  const missed = addInterview({ kind: 'round1', candidate: { name: 'Karan Shah', initials: 'KS' }, job: 'Full Stack Developer', start: iso(addDays(WEEK, -2), '09:00'), status: 'missed', interviewer_id: 'ar', token: 'r1-missed' });
  addInvite('r1-missed', { candidate: missed.candidate, job: missed.job, status: 'missed', interview_id: missed.id, reminders: ['Invite sent by email and WhatsApp', 'Missed-interview reminder sent · one more slot offered'] });
  const ns = addInterview({ kind: 'round1', candidate: { name: 'Farhan Ali', initials: 'FA' }, job: 'Full Stack Developer', start: iso(addDays(WEEK, -4), '15:00'), status: 'no_show', interviewer_id: 'ar', token: 'r1-noshow' });
  addInvite('r1-noshow', { candidate: ns.candidate, job: ns.job, status: 'no_show', interview_id: ns.id, extra_slot_used: true });
  // Waiting for the candidate to pick a slot
  addInvite('r1-divya', { candidate: { name: 'Divya Menon', initials: 'DM' }, job: 'Senior React Developer', reminders: ['Invite sent by email and WhatsApp', 'Reminder sent today 9:00 AM'] });
  // An old interview past the 90-day retention: recording deleted, scores kept
  const old = addInterview({ kind: 'round1', candidate: { name: 'Vikram Rao', initials: 'VR' }, job: 'Python Developer', start: iso(addDays(TODAY, -95), '10:00'), status: 'completed', interviewer_id: 'ar' });
  old.scorecard_id = buildScorecard({ candidate: old.candidate, job: old.job, interviewer_id: 'ar', started_at: old.start, duration_sec: 1500, recording_deleted: true, answers: seedAnswers('Vikram Rao', old.job, [GOOD[0], GOOD[1], GOOD[2], WEAK[3], GOOD[4], GOOD[5], WEAK[6], GOOD[7]]) }).id;
}
seed();

// Candidates ready for an HR interview: client approved (agency jobs) or Round 2 passed on internal jobs (M3 / M7 send them here)
const hrReady = () => candidates.filter((c) => {
  const j = allJobs.find((x) => x.id === c.job_id);
  return c.company_id === 1 && (c.status === 'client_approved' || (c.status === 'round2_passed' && !j?.client));
}).map((c) => ({ id: `hr-${c.id}`, candidate_id: c.id, candidate: { id: c.id, name: c.name, initials: c.initials }, job: allJobs.find((x) => x.id === c.job_id)?.title, stage: c.status === 'client_approved' ? 'Client approved' : 'Round 2 passed' }));

// ---------- helpers ----------
const scope = () => { const u = currentUser(); return u.role === 'interviewer' ? u.person_id : null; };
const role = () => currentUser().role;
const end = (i) => new Date(new Date(i.start).getTime() + i.minutes * 60000).toISOString();
const taken = (pid, startIso) => interviews.some((i) => i.interviewer_id === pid && i.start === startIso && !['cancelled', 'missed', 'no_show'].includes(i.status));
const inHalf = (state, hhmm) => (state === 'am' && SLOT_RULES.am.includes(hhmm)) || (state === 'pm' && SLOT_RULES.pm.includes(hhmm));

// Open slots: from 2 hours from now, for the next 10 working days
function openSlots(panel, fromYmd = TODAY) {
  const out = [];
  const soon = Date.now() + 2 * 3600000;
  for (let d = 0, n = 0; n < 10 && d < 20; d++) {
    const ymd = addDays(fromYmd, d);
    if (weekday(ymd) === 0 || weekday(ymd) === 6) continue;
    n += 1;
    [...SLOT_RULES.am, ...SLOT_RULES.pm].forEach((hhmm) => {
      const s = iso(ymd, hhmm);
      if (new Date(s).getTime() < soon) return;
      const free = people.filter((p) => p.panel === panel && inHalf(availability(p.id, ymd), hhmm) && !taken(p.id, s) && !busy(p.id, s));
      if (free.length) out.push({ start: s, ymd, interviewer_ids: free.map((p) => p.id) });
    });
  }
  return out;
}

function row(i) {
  const sc = i.scorecard_id && scorecards[i.scorecard_id];
  return { id: i.id, kind: i.kind, candidate: i.candidate, job: i.job, start: i.start, end: end(i), status: i.status, reschedules: i.reschedules,
    interviewer: person(i.interviewer_id), meeting: i.meeting, token: i.token, scorecard_id: i.scorecard_id,
    result: sc ? { total: sc.total, result: sc.override?.result || sc.result } : null };
}

function inviteView(inv) {
  const i = inv.interview_id && interviews.find((x) => x.id === inv.interview_id);
  return { token: inv.token, candidate: inv.candidate, job: inv.job, company: inv.company, kind: inv.kind, status: inv.status,
    booking: i && !['cancelled'].includes(i.status) ? { start: i.start, end: end(i) } : null,
    reschedules_left: inv.reschedules_left, extra_slot_used: inv.extra_slot_used, valid_until: inv.valid_until,
    // Production: true only from 10 minutes before the booked time. The demo opens it at once.
    can_join: inv.status === 'booked' || inv.status === 'in_progress', join_opens_min_before: 10,
    duration_min: 30, questions: `${MIN_Q}–${MAX_Q}`, retention_days: 90 };
}

// One person can have several applications: use the application id when we have it, else the name (seeded data)
const refOf = (cand) => cand.id || cand.name;

// ---------- candidate portal: own invitation and HR interview ----------
export const round1InviteOf = (token) => (invites[token] ? inviteView(invites[token]) : null);
const hrOf = (c) => interviews.filter((i) => i.kind === 'hr' && i.status !== 'cancelled' && (i.candidate.id ? i.candidate.id === c.id : i.candidate.name === c.name)).at(-1);
export const hrInterviewOf = (c) => { const i = hrOf(c); return i ? row(i) : null; };
export const hrOpenSlots = () => openSlots('hr').map(({ start, ymd }) => ({ start, ymd }));
export function moveHrInterview(c, start) {
  const old = hrOf(c); const slot = openSlots('hr').find((s) => s.start === start);
  if (!old || !slot) return null;
  old.status = 'cancelled';
  return row(addInterview({ kind: 'hr', candidate: old.candidate, job: old.job, meeting: old.meeting, start, interviewer_id: slot.interviewer_ids[0], status: 'confirmed', reschedules: old.reschedules + 1 }));
}
// Demo: an HR interview that is always a few days ahead
{
  const c = candidates.find((x) => x.name === 'Nandini Das'); const s = openSlots('hr')[4];
  if (c && s) addInterview({ kind: 'hr', candidate: { id: c.id, name: c.name, initials: c.initials }, job: 'Python Developer', start: s.start, interviewer_id: s.interviewer_ids[0], meeting: 'teams', status: 'confirmed' });
}

// ---------- live sessions ----------
let sessionSeq = 500;
const sessions = {};

function nextQuestion(s) {
  const asked = s.answers.length;
  if (asked >= MAX_Q) return null;
  const last = s.answers.at(-1);
  // Follow-up on a weak answer (one per question), while there is room for the remaining base questions
  if (last && !last.follow_up_of && words(last.transcript) < 15 && s.followUps < 3 && asked + 1 + (s.plan.length - s.baseIdx) <= MAX_Q) {
    s.followUps += 1;
    return { id: `${last.q.id}-f`, text: `Let's go a little deeper. ${last.q.follow}`, criterion: last.q.criterion, keywords: last.q.keywords, follow: last.q.follow, follow_up_of: last.n };
  }
  if (s.baseIdx >= s.plan.length) return null;
  const q = s.plan[s.baseIdx]; s.baseIdx += 1;
  return q;
}
const publicQ = (s, q) => q && { id: q.id, n: s.answers.length + 1, text: q.text, follow_up_of: q.follow_up_of || null };
const remaining = (s) => Math.max(0, s.duration_sec - Math.round((Date.now() - s.started) / 1000));

function finish(s) {
  if (s.done) return s.done;
  const inv = invites[s.token];
  const i = interviews.find((x) => x.id === inv.interview_id);
  const blob = s.chunks.length ? new Blob(s.chunks, { type: 'video/webm' }) : null;
  const sc = buildScorecard({ candidate: inv.candidate, job: inv.job, interviewer_id: i.interviewer_id, started_at: new Date(s.started).toISOString(),
    duration_sec: Math.min(s.duration_sec, Math.round((Date.now() - s.started) / 1000)), answers: s.answers, recording_url: blob ? URL.createObjectURL(blob) : null });
  i.status = 'completed'; i.scorecard_id = sc.id; inv.status = 'completed';
  events.round1Result(refOf(inv.candidate), sc);
  s.done = { status: 'completed', answered: s.answers.filter((a) => words(a.transcript)).length, asked: s.answers.length, duration_sec: sc.duration_sec };
  return s.done;
}

// Called by the M4 mock when a candidate passes the aptitude test (above the pass mark, integrity cleared)
export function createRound1Invite(attempt) {
  const token = `r1-${attempt.id}`;
  if (!invites[token]) addInvite(token, { candidate: { ...attempt.candidate, id: attempt.candidate_id }, job: attempt.job, invited_at: new Date().toISOString(), reminders: ['Invite sent by email and WhatsApp'] });
  events.round1Invite(refOf({ ...attempt.candidate, id: attempt.candidate_id }), token);
  return token;
}

export function buildM5Routes({ httpError, body }) {
  const inviteOr = (t) => { const inv = invites[t]; if (!inv) throw httpError(404, 'This interview link is not valid. Open it from your candidate portal.'); return inv; };
  // Candidate pages: the link opens only for the signed-in candidate it was sent to (section 3A)
  const myInvite = (t) => {
    const inv = inviteOr(t); const u = currentUser();
    if (u.kind !== 'candidate') throw httpError(401, 'Sign in to your candidate portal to open the interview.');
    if (inv.candidate.name !== u.name) throw httpError(403, 'This interview link belongs to another candidate. Sign in with your own account.');
    return inv;
  };
  const sessionOr = (id) => { const s = sessions[id]; if (!s) throw httpError(404, 'This interview session was not found.'); if (s.done) throw httpError(409, 'This interview has finished.'); return s; };
  const cardOr = (id) => {
    const sc = scorecards[id]; if (!sc) throw httpError(404, 'This scorecard was not found.');
    if (scope() && sc.interviewer_id !== scope()) throw httpError(403, 'This interview is not assigned to you.');
    return sc;
  };
  const staffOnly = (perm) => { if (perm === 'create' && !['admin', 'hr_manager', 'recruiter'].includes(role())) throw httpError(403, 'Your role can’t schedule interviews.'); };

  return [
    // ---- staff: calendar ----
    ['get', /^\/m5\/interviews\/$/, (_, cfg) => {
      const { from, to } = cfg.params || {};
      return interviews.filter((i) => i.status !== 'cancelled' && (!scope() || i.interviewer_id === scope()))
        .filter((i) => { const d = ymdIST(new Date(i.start)); return (!from || d >= from) && (!to || d <= to); })
        .sort((a, b) => a.start.localeCompare(b.start)).map(row);
    }],
    ['get', /^\/m5\/invites\/$/, () => (scope() ? [] : Object.values(invites).filter((v) => v.status === 'pick' || v.status === 'missed')
      .map((v) => ({ ...inviteView(v), invited_at: v.invited_at, reminders: v.reminders })))],
    ['get', /^\/m5\/candidates\/ready\/$/, () => {
      staffOnly('create');
      return [
        ...Object.values(invites).filter((v) => v.status === 'pick' || v.status === 'missed').map((v) => ({ id: v.token, token: v.token, kind: 'round1', candidate: v.candidate, job: v.job, stage: v.status === 'missed' ? 'Missed Round 1 · one more slot' : 'Aptitude passed' })),
        ...hrReady().filter((h) => !interviews.some((i) => i.kind === 'hr' && i.candidate.name === h.candidate.name)).map((h) => ({ ...h, kind: 'hr' })),
      ];
    }],
    ['get', /^\/m5\/slots\/$/, (_, cfg) => openSlots(cfg.params?.kind === 'hr' ? 'hr' : 'tech', cfg.params?.from)
      .map((s) => ({ start: s.start, ymd: s.ymd, interviewers: s.interviewer_ids.map(person) }))],
    ['post', /^\/m5\/interviews\/$/, (_, cfg) => {
      staffOnly('create');
      const b = body(cfg);
      const slot = openSlots(b.kind === 'hr' ? 'hr' : 'tech').find((s) => s.start === b.start);
      if (!slot || !slot.interviewer_ids.includes(b.interviewer_id)) throw httpError(409, 'This slot was just taken. Pick another one.');
      if (b.kind === 'round1') {
        const inv = inviteOr(b.token);
        if (inv.status !== 'pick' && inv.status !== 'missed') throw httpError(409, 'This candidate already has a Round 1 booking.');
        const i = addInterview({ kind: 'round1', candidate: inv.candidate, job: inv.job, start: b.start, interviewer_id: b.interviewer_id, token: inv.token });
        if (inv.status === 'missed') inv.extra_slot_used = true;
        Object.assign(inv, { status: 'booked', interview_id: i.id });
        inv.reminders.push('Booking sent by email and WhatsApp · reminders 1 day and 1 hour before');
        events.round1Booked(refOf(inv.candidate));
        return row(i);
      }
      const h = hrReady().find((x) => x.id === b.candidate_id);
      if (!h) throw httpError(404, 'Candidate not found.');
      const c = candidates.find((x) => x.id === h.candidate_id);
      if (c) { events.hrBooked(c); log(currentUser().name, 'interviews.create', `HR interview · ${c.name}`); }
      return row(addInterview({ kind: 'hr', candidate: h.candidate, job: h.job, start: b.start, interviewer_id: b.interviewer_id, meeting: b.meeting || 'teams', status: 'confirmed' }));
    }],

    // ---- staff: availability ----
    ['get', /^\/m5\/availability\/$/, (_, cfg) => {
      const monday = mondayOf(cfg.params?.week || TODAY);
      const u = currentUser();
      const editAll = ['admin', 'hr_manager', 'recruiter'].includes(u.role);
      return {
        week_start: monday, days: workWeek(monday),
        people: people.map((p) => ({ id: p.id, name: p.name, initials: p.initials, role: p.role, days: Object.fromEntries(workWeek(monday).map((d) => [d, availability(p.id, d)])),
          editable: editAll || (u.role === 'interviewer' && u.person_id === p.id) })),
        sync: [
          { provider: 'Outlook', users: people.filter((p) => p.calendar === 'Outlook').map((p) => p.name).join(', '), status: 'ready' },
          { provider: 'Google Calendar', users: people.filter((p) => p.calendar === 'Google Calendar').map((p) => p.name).join(', '), status: 'ready' },
        ],
        rules: SLOT_RULES,
      };
    }],
    ['put', /^\/m5\/availability\/$/, (_, cfg) => {
      const b = body(cfg);
      const u = currentUser();
      const editAll = ['admin', 'hr_manager', 'recruiter'].includes(u.role);
      for (const p of b.people) {
        if (!editAll && !(u.role === 'interviewer' && u.person_id === p.id)) throw httpError(403, `You can’t change ${person(p.id)?.name}’s availability.`);
        for (const [ymd, state] of Object.entries(p.days)) {
          if (!['am', 'pm', 'off'].includes(state)) throw httpError(400, 'Each day must be AM, PM or Off.');
          const clash = interviews.find((i) => i.interviewer_id === p.id && ymdIST(new Date(i.start)) === ymd && ['booked', 'confirmed'].includes(i.status) && !inHalf(state, new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(i.start))));
          if (clash) throw httpError(409, `${person(p.id).name} has ${clash.candidate.name}’s interview on that day at a time you are closing. Move the interview first.`);
        }
      }
      b.people.forEach((p) => { saved[p.id] = { ...saved[p.id], ...p.days }; });
      return { saved: true };
    }],

    // ---- staff: scorecards ----
    ['get', /^\/m5\/scorecards\/(\d+)\/$/, (m) => {
      const sc = cardOr(m[1]);
      const hideRec = role() === 'management';
      return { ...sc, recording: { ...sc.recording, url: undefined, available: !!sc.recording.url && !sc.recording.deleted && !hideRec, hidden_for_role: hideRec } };
    }],
    // Short-lived address from the file service; the backend saves who watched it and when (rule 6.5 audit)
    ['get', /^\/m5\/scorecards\/(\d+)\/recording\/$/, (m) => {
      if (role() === 'management') throw httpError(403, 'Your role can’t watch recordings.');
      const sc = cardOr(m[1]);
      if (sc.recording.deleted) throw httpError(410, 'This recording was deleted after the 90-day retention period. Scores and the transcript are kept.');
      log(currentUser().name, 'recordings.read', `AI interview · ${sc.candidate.name}`);
      return { url: sc.recording.url };
    }],
    ['post', /^\/m5\/scorecards\/(\d+)\/override\/$/, (m, cfg) => {
      if (role() !== 'hr_manager') throw httpError(403, 'Only the HR Manager can change an AI interview result.');
      const sc = cardOr(m[1]); const b = body(cfg);
      if (!['pass', 'fail'].includes(b.result)) throw httpError(400, 'Choose Pass or Fail.');
      if (!b.reason || b.reason.trim().length < 10) throw httpError(400, 'Write a reason of at least 10 characters.');
      sc.override = { result: b.result, reason: b.reason.trim(), by: currentUser().name, at: new Date().toISOString() };
      log(currentUser().name, 'interviews.override', `${sc.candidate.name} · Round 1 ${sc.result} → ${b.result}`, { reason: b.reason.trim() });
      events.round1Result(refOf(sc.candidate), { ...sc, result: b.result });
      return sc.override;
    }],
    ['post', /^\/m5\/scorecards\/(\d+)\/feedback\/$/, (m, cfg) => {
      const sc = cardOr(m[1]); const b = body(cfg);
      if (!b.comment || b.comment.trim().length < 3) throw httpError(400, 'Write your feedback first.');
      const f = { comment: b.comment.trim(), by: currentUser().name, at: new Date().toISOString() };
      sc.feedback.push(f);
      return f;
    }],

    // ---- candidate: invite, slots, booking ----
    ['get', /^\/m5\/invites\/([\w-]+)\/$/, (m) => {
      if (m[1] === 'r1-expired') throw httpError(410, 'This interview link has expired. Ask your recruiter for a new one.');
      return inviteView(myInvite(m[1]));
    }],
    ['get', /^\/m5\/invites\/([\w-]+)\/slots\/$/, (m, cfg) => { myInvite(m[1]); return openSlots('tech', cfg.params?.from).map(({ start, ymd }) => ({ start, ymd })); }],
    ['post', /^\/m5\/invites\/([\w-]+)\/book\/$/, (m, cfg) => {
      const inv = myInvite(m[1]); const b = body(cfg);
      if (inv.status === 'no_show') throw httpError(409, 'You missed both interview times, so this link is closed. Your recruiter will contact you.');
      if (inv.status === 'completed' || inv.status === 'in_progress') throw httpError(409, 'Your interview has already started or finished.');
      if (inv.status === 'booked' && inv.reschedules_left < 1) throw httpError(409, 'You have already rescheduled once. Ask your recruiter if you need another change.');
      const slot = openSlots('tech').find((s) => s.start === b.start);
      if (!slot) throw httpError(409, 'Someone just booked this time. Please pick another slot.');
      let reschedules = 0;
      if (inv.status === 'booked') {
        const old = interviews.find((i) => i.id === inv.interview_id);
        old.status = 'cancelled'; reschedules = old.reschedules + 1; inv.reschedules_left -= 1;
        inv.reminders.push('Rescheduled by the candidate');
      }
      if (inv.status === 'missed') inv.extra_slot_used = true;
      const i = addInterview({ kind: 'round1', candidate: inv.candidate, job: inv.job, start: b.start, interviewer_id: slot.interviewer_ids[0], token: inv.token, reschedules });
      Object.assign(inv, { status: 'booked', interview_id: i.id });
      events.round1Booked(refOf(inv.candidate));
      return inviteView(inv);
    }],
    ['post', /^\/m5\/invites\/([\w-]+)\/face-match\/$/, (m) => { myInvite(m[1]); return { match: true, score: 95 }; }],

    // ---- candidate: the interview ----
    ['post', /^\/m5\/invites\/([\w-]+)\/start\/$/, (m, cfg) => {
      const inv = myInvite(m[1]); const b = body(cfg);
      if (!b.consent) throw httpError(400, 'Recording consent is required to start the interview.');
      if (inv.status === 'in_progress') {
        // Resume after a refresh: same session, the time left, the question that was on screen
        const s = Object.values(sessions).find((x) => x.token === inv.token && !x.done);
        if (s && remaining(s) > 0) return { session_id: s.id, duration_sec: remaining(s), question: publicQ(s, s.current), progress: { asked: s.answers.length, min: MIN_Q, max: MAX_Q }, elapsed_sec: Math.round((Date.now() - s.started) / 1000), next_chunk: s.chunks.length, resumed: true };
      }
      if (inv.status !== 'booked') throw httpError(409, inv.status === 'completed' ? 'You have already finished this interview.' : 'Book a time for your interview first.');
      sessionSeq += 1;
      const s = { id: sessionSeq, token: inv.token, plan: makeQuestions(inv.candidate.name, inv.job), baseIdx: 0, followUps: 0, answers: [], chunks: [], started: Date.now(), duration_sec: 30 * 60, current: null };
      s.current = nextQuestion(s);
      sessions[s.id] = s;
      inv.status = 'in_progress';
      interviews.find((i) => i.id === inv.interview_id).status = 'in_progress';
      return { session_id: s.id, duration_sec: s.duration_sec, question: publicQ(s, s.current), progress: { asked: 0, min: MIN_Q, max: MAX_Q }, elapsed_sec: 0, next_chunk: 0, resumed: false };
    }],
    ['post', /^\/m5\/sessions\/(\d+)\/answers\/$/, (m, cfg) => {
      const s = sessionOr(m[1]); const b = body(cfg);
      if (!s.current || b.question_id !== s.current.id) throw httpError(409, 'This answer is for a different question. Reload the page.');
      s.answers.push({ n: s.answers.length + 1, q: s.current, follow_up_of: s.current.follow_up_of || null, transcript: (b.transcript || '').trim(), from_sec: b.from_sec ?? 0, to_sec: b.to_sec ?? 0, typed: !!b.typed });
      s.current = remaining(s) > 60 ? nextQuestion(s) : null;
      return { question: publicQ(s, s.current), progress: { asked: s.answers.length, min: MIN_Q, max: MAX_Q }, done: !s.current };
    }],
    ['post', /^\/m5\/sessions\/(\d+)\/recording\/$/, (m, cfg) => {
      const s = sessions[m[1]]; if (!s) throw httpError(404, 'Session not found.');
      const chunk = cfg.data?.get?.('chunk');
      const index = Number(cfg.data?.get?.('index'));
      if (chunk && !Number.isNaN(index)) s.chunks[index] = chunk;
      return { saved: true, index };
    }],
    ['post', /^\/m5\/sessions\/(\d+)\/finish\/$/, (m) => { const s = sessions[m[1]]; if (!s) throw httpError(404, 'Session not found.'); return finish(s); }],
  ];
}
