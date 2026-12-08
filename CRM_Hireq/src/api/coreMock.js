import { hrInterviewOf } from './m5Mock';
// Mock API for M1 (login, users, roles, settings, notifications, audit), M2 (jobs, career page, apply,
// bulk upload) and M3 (candidates, AI screening, override, talent pool, shortlist board, compare, fake CV).
// It follows the brief's rules, so the frontend can be tried end to end before the Django API is ready.
import {
  CATEGORIES, COMPANY_ID, DEMO_TOTP, LPA, ORDER, STATUS, audit, candById, candidates, clientUsers, company, hooks, jobById, jobRequests, jobs,
  log, notifications, notify, rolePermissions, screen, setStatus, userByEmail, userById, users,
} from './store';
import { MODULES, ROLE_NAME, STAFF_ROLES } from '../shared/permissions';

const DAY = 86400000;
const iso = (t = Date.now()) => new Date(t).toISOString();

// ---------- who is calling (from the JWT in the Authorization header) ----------
export function who(cfg) {
  const h = cfg.headers?.Authorization || cfg.headers?.authorization || '';
  const m = String(h).match(/demo\.(staff|candidate|client)\.(\d+)/);
  if (!m) return null;
  const [, kind, id] = m;
  if (kind === 'staff') { const u = userById(id); return u && u.status === 'active' ? { kind, ...u } : null; }
  if (kind === 'candidate') { const c = candidates.find((x) => x.id === +id); return c ? { kind, ...c, role: 'candidate' } : null; }
  const c = clientUsers.find((x) => x.id === +id); return c ? { kind, ...c, role: 'client' } : null;
}
const publicUser = (kind, x) => ({
  id: x.id, kind, name: x.name, initials: x.initials, email: x.email, role: kind === 'staff' ? x.role : kind,
  person_id: x.person_id || null, client: x.client || null, permissions: rolePermissions[kind === 'staff' ? x.role : kind],
});
const tokenFor = (kind, x) => ({ access: `demo.${kind}.${x.id}.${Date.now().toString(36)}`, user: publicUser(kind, x) });

export function buildCoreRoutes({ httpError, body }) {
  const need = (cfg, kind = 'staff') => {
    const u = who(cfg);
    if (!u) throw httpError(401, 'Your session has ended. Sign in again.');
    if (kind && u.kind !== kind) throw httpError(403, 'This page is not part of your portal.');
    return u;
  };
  const perm = (u, mod, action) => {
    const cell = rolePermissions[u.role]?.[mod];
    if (!cell?.actions.includes(action)) throw httpError(403, `Your role (${ROLE_NAME[u.role]}) can’t do this. Ask your Admin if you need access.`);
    return cell.scope;
  };
  const can = (u, mod, action) => !!rolePermissions[u.role]?.[mod]?.actions.includes(action);

  // ---- scope rules (section 4A): recruiters see their own jobs, interviewers only assigned candidates ----
  const jobVisible = (u, j) => {
    if (j.company_id !== COMPANY_ID) return false;
    const s = rolePermissions[u.role]?.jobs?.scope;
    if (s === 'own') return j.created_by === u.id;
    if (s === 'assigned') return candidates.some((c) => c.job_id === j.id && c.assigned.includes(u.person_id));
    return s === 'all';
  };
  const candVisible = (u, c) => {
    if (c.company_id !== COMPANY_ID) return false;
    const s = rolePermissions[u.role]?.candidates?.scope;
    if (s === 'own_jobs') return jobById(c.job_id)?.created_by === u.id;
    if (s === 'assigned') return c.assigned.includes(u.person_id);
    return s === 'all';
  };
  const jobOr = (u, id) => { const j = jobById(id); if (!j || !jobVisible(u, j)) throw httpError(404, 'This job was not found.'); return j; };
  const candOr = (u, id) => { const c = candById(id); if (!c || !candVisible(u, c)) throw httpError(404, 'This candidate was not found, or is not assigned to you.'); return c; };
  // Client portal scope: the client's own jobs, and only candidates the recruiter shared (section 4A)
  const clientJobs = (me) => jobs.filter((j) => j.company_id === COMPANY_ID && j.client === me.client);
  const clientCands = (me) => candidates.filter((c) => c.company_id === COMPANY_ID && jobById(c.job_id)?.client === me.client && (SHARED.includes(c.status) || c.stage.client));
  const clientCandOr = (me, id) => { const c = clientCands(me).find((x) => x.id === +id); if (!c) throw httpError(404, 'This candidate was not found or was not shared with you.'); return c; };
  const clientView = (c, full = false) => {
    const j = jobById(c.job_id); const hc = hireConfidence(c);
    const v = { id: c.id, name: c.name, initials: c.initials, location: c.location, experience: c.experience, notice_days: c.notice_days, expected_ctc: c.expected_ctc,
      job: { id: j.id, title: j.title }, status: c.status, status_label: STATUS[c.status][0], status_kind: STATUS[c.status][1],
      client_state: c.stage.client?.state || 'pending', shared_at: c.stage.client?.at || c.updated_at, decided_by: c.stage.client?.by || null,
      can_decide: c.status === 'client_review', match: c.match.score, hire_confidence: hc ? { score: hc.score, level: hc.level } : null,
      scores: { aptitude: c.stage.aptitude ? { score: c.stage.aptitude.score, integrity: c.stage.aptitude.integrity } : null,
        round1: c.stage.round1 ? { score: c.stage.round1.score, pass: c.stage.round1.pass } : null,
        round2: c.stage.round2 ? { score: c.stage.round2.score, pass: c.stage.round2.pass, cases: c.stage.round2.cases, plagiarism: c.stage.round2.plagiarism } : null },
      comments: c.client_comments || [] };
    if (!full) return v;
    return { ...v, skills: c.skills, matched: c.match.matched, missing: c.match.missing, reason: c.match.reason, evidence: c.match.evidence, education: c.education,
      hire_parts: hc?.parts || [], weights: c.match.breakdown };
  };

  // ---------- views ----------
  const PRE_SHORTLIST = ['applied', 'profile_complete', 'screened', 'recruiter_review', 'not_qualified'];
  // Blind mode (rule 6.1): name, photo, gender, age and college hidden until the candidate is shortlisted
  const blindFor = (c) => !!jobById(c.job_id)?.blind && PRE_SHORTLIST.includes(c.status) && !c.override?.decision?.startsWith('short');
  const sensitive = (u) => ['admin', 'hr_manager', 'recruiter'].includes(u.role); // phone / email visible to allowed roles only (rule 6.5)
  const pipeline = (j) => {
    const cs = candidates.filter((c) => c.job_id === j.id && c.company_id === COMPANY_ID);
    const after = (st) => ORDER.indexOf(st);
    return { applied: cs.length, shortlisted: cs.filter((c) => after(c.status) >= after('shortlisted') || ['integrity_review', 'no_show'].includes(c.status)).length,
      final: cs.filter((c) => after(c.status) >= after('hr_interview')).length, review: cs.filter((c) => c.status === 'recruiter_review').length };
  };
  const jobRow = (j) => ({ ...j, created_by_name: userById(j.created_by)?.name, pipeline: pipeline(j) });
  const hireConfidence = (c) => {
    const parts = [['match', c.match.score, 20]];
    if (c.stage.aptitude) parts.push(['aptitude', Math.round(c.stage.aptitude.score * 0.7 + c.stage.aptitude.integrity * 0.3), 20]);
    if (c.stage.round1) parts.push(['round1', c.stage.round1.score, 30]);
    if (c.stage.round2) parts.push(['round2', c.stage.round2.score, 30]);
    if (parts.length < 3) return null; // needs at least two rounds after screening
    const w = parts.reduce((s, p) => s + p[2], 0);
    const score = Math.round(parts.reduce((s, p) => s + p[1] * p[2], 0) / w);
    return { score, level: score >= 80 ? 'High' : score >= 65 ? 'Medium' : 'Low', parts: parts.map(([k, v]) => ({ key: k, score: v })), model_version: 'gemini-2.5-pro · hire-confidence-v1' };
  };
  const view = (u, c, full = false) => {
    const j = jobById(c.job_id);
    const blind = blindFor(c);
    const show = sensitive(u);
    const v = {
      m7Removed: c.m7Removed || [], id: c.id, applicant_no: c.applicant_no, name: blind ? `Candidate #${String(c.applicant_no).padStart(4, '0')}` : c.name, initials: blind ? '#' : c.initials, blind,
      email: show && !blind ? c.email : null, phone: show && !blind ? c.phone : null, location: c.location, experience: c.experience, source: c.source,
      job: { id: j.id, title: j.title, client: j.client, blind: j.blind }, status: c.status, status_label: STATUS[c.status][0], status_kind: STATUS[c.status][1],
      match: { score: c.match.score, result: c.match.result }, override: c.override, talent_pool: c.talent_pool, fake: c.fake ? { state: c.fake.state, flags: c.fake.flags.length } : null,
      updated_at: c.updated_at, applied_at: c.applied_at, notice_days: c.notice_days, expected_ctc: c.expected_ctc, stage: c.stage, note: c.note || null,
      hire_confidence: hireConfidence(c)?.score ?? null,
    };
    if (!full) return v;
    return { ...v, education: blind ? 'Hidden in blind mode' : c.education, skills: c.skills, match: c.match, hire_confidence: hireConfidence(c), reject_reason: c.reject_reason || null,
      hr_interview: hrInterviewOf(c), m7Offer: c.m7Offer, offer: c.offer, documents: c.documents, history: c.history, links: c.links, timeline: timeline(c, j), consent: c.consent, fake: c.fake, assigned: c.assigned, client_comments: c.client_comments || [],
      can: { override: can(u, 'screening', 'override') && !['rejected', 'withdrawn', 'joined'].includes(c.status), share: can(u, 'candidates', 'update') && !!j.client && shareable(c), pool: can(u, 'candidates', 'update') } };
  };
  const shareable = (c) => { const j = jobById(c.job_id); return ['round2_passed'].includes(c.status) || (c.status === 'round1_passed' && !j.rounds.round2.on); };

  // Candidate timeline: every step, score, recording and decision (key feature 1)
  function timeline(c, j) {
    const at = ORDER.indexOf(c.status);
    const reached = (st) => at >= ORDER.indexOf(st);
    const failed = ['rejected', 'not_qualified', 'no_show', 'withdrawn', 'offer_declined'].includes(c.status);
    const steps = [];
    const push = (key, title, sub, state, badge, link) => steps.push({ key, title, sub, state, badge, link });
    push('applied', `Applied via ${c.source}`, `${fmtD(c.applied_at)} · duplicate check passed`, 'done');
    push('chatbot', 'AI chatbot profile', c.consent?.data ? `${fmtD(c.applied_at)} · English · CV uploaded · consent recorded` : 'Waiting for the candidate', c.consent?.data ? 'done' : 'current');
    const m = c.match;
    const mState = c.status === 'not_qualified' ? 'failed' : c.status === 'recruiter_review' ? 'current' : 'done';
    push('screening', 'AI resume screening', `${fmtD(c.screened_at)} · ${m.matched.length} matched skills, ${m.missing.length} missing${c.override ? ` · overridden: ${c.override.reason}` : ''}`, mState, `${m.score}%`);
    if (j.rounds.aptitude.on) {
      const a = c.stage.aptitude;
      const st = a ? (c.status === 'integrity_review' ? 'current' : a.score > j.rounds.aptitude.pass ? 'done' : 'failed') : c.status === 'aptitude_invited' ? 'current' : 'todo';
      push('aptitude', 'Proctored aptitude test', a ? `${fmtD(a.at)} · ${a.minutes} min · ${a.note || 'no flags'}` : c.status === 'aptitude_invited' ? 'Test link sent · valid 7 days' : `Pass mark > ${j.rounds.aptitude.pass}%`, st,
        a ? `${a.score}% · Integrity ${a.integrity}` : null, c.links.attempt_id ? `/assessments/reports/${c.links.attempt_id}` : null);
    }
    if (j.rounds.round1.on) {
      const r = c.stage.round1;
      const st = r ? (r.pass ? 'done' : 'failed') : c.status === 'no_show' ? 'failed' : ['round1_scheduled', 'aptitude_passed'].includes(c.status) ? 'current' : 'todo';
      push('round1', 'AI interview · Round 1', r ? `${fmtD(r.at)} · ${r.questions} questions · recording + transcript` : c.status === 'no_show' ? 'No-show after one reminder and one more slot' : c.status === 'round1_scheduled' ? 'Booked · reminders 1 day and 1 hour before' : c.status === 'aptitude_passed' ? 'Invite sent · waiting for the candidate to pick a slot' : `Pass ≥ ${j.rounds.round1.pass}%`,
        st, r ? `${r.score}% ${r.pass ? 'Pass' : 'Fail'}` : null, c.links.scorecard_id ? `/interviews/scorecards/${c.links.scorecard_id}` : null);
    }
    if (j.rounds.round2.on) {
      const r = c.stage.round2;
      push('round2', 'Coding test · Round 2', r ? `${fmtD(r.at)} · ${r.cases} test cases · plagiarism ${r.plagiarism}` : c.status === 'round1_passed' ? (c.links.r2_token ? 'Coding test link sent · waiting for the candidate' : 'Waiting for the Round 2 link') : `Pass ≥ ${j.rounds.round2.pass}%`,
        r ? (r.plagiarism === 'flagged' ? 'current' : r.pass ? 'done' : 'failed') : c.status === 'round1_passed' ? 'current' : 'todo', r ? `${r.score}% ${r.plagiarism === 'flagged' ? '· review' : r.pass ? 'Pass' : 'Fail'}` : null, c.links.r2_id ? `/assessments/round2/results/${c.links.r2_id}` : null);
    }
    if (j.client && j.rounds.client_hr.on) {
      const cl = c.stage.client;
      push('client', 'Client approval', cl ? (cl.state === 'approved' ? `${fmtD(cl.at)} · approved by ${j.client}` : cl.state === 'rejected' ? `${fmtD(cl.at)} · not approved by ${j.client}` : `Shared with ${j.client} · waiting for client`) : 'Shared after Round 2',
        cl ? (cl.state === 'approved' ? 'done' : cl.state === 'rejected' ? 'failed' : 'current') : 'todo', cl ? (cl.state === 'approved' ? 'Approved' : cl.state === 'rejected' ? 'Rejected' : 'Pending') : null);
    }
    const hr = c.stage.hr;
    push('hr', 'HR interview', hr ? `${fmtD(hr.at)} · ${hr.decision === 'selected' ? 'Selected' : hr.decision}` : c.status === 'hr_interview' ? 'Booked · Teams / Meet link sent' : 'Teams link sent after approval', hr ? 'done' : c.status === 'hr_interview' ? 'current' : 'todo', hr ? 'Selected' : null);
    push('offer', 'Offer & onboarding', reached('joined') ? 'Joined' : reached('offer_sent') ? 'Offer sent · valid 7 days' : 'Offer valid 7 days · passkey e-acceptance', reached('joined') ? 'done' : reached('selected') ? 'current' : 'todo');
    if (failed) {
      const last = [...steps].reverse().find((s) => s.state === 'done' || s.state === 'failed' || s.state === 'current');
      steps.forEach((s) => { if (s.state === 'current') s.state = 'failed'; });
      if (last && last.state !== 'failed' && c.status !== 'not_qualified') last.after = `${STATUS[c.status][0]} · ${c.reject_reason || ''}`;
    }
    return steps;
  }
  const fmtD = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

  // After screening: above cutoff → shortlisted and the test link goes out (workflow steps 5–6)
  function applyScreening(c, by = 'System') {
    const j = jobById(c.job_id);
    c.match = screen(c, j);
    c.screened_at = iso();
    const to = c.match.result;
    setStatus(c, to === 'shortlisted' ? 'shortlisted' : to, by);
    if (to === 'shortlisted') inviteToTest(c);
    notify('ai', 'AI screening done', `${c.name} · ${c.match.score}% for ${j.title}${to === 'recruiter_review' ? ' · needs your review' : ''}`, `/candidates/${c.id}`);
  }
  function inviteToTest(c) {
    const j = jobById(c.job_id);
    if (!j.rounds.aptitude.on) { setStatus(c, 'aptitude_passed', 'System', 'No aptitude round for this job'); return; }
    const token = hooks.createTestInvite?.(c);
    if (token) { c.links.test_token = token; setStatus(c, 'aptitude_invited', 'System'); c.note = null; }
    else c.note = 'No published aptitude test for this job yet · the link goes out when HR publishes one';
  }

  let candSeqLocal = 2000;
  function newCandidate(x) {
    candSeqLocal += 1;
    const name = x.name.trim();
    const c = { id: candSeqLocal, company_id: COMPANY_ID, applicant_no: 1100 + candSeqLocal - 2000, initials: name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(),
      location: 'Chennai', notice_days: 30, expected_ctc: LPA(12), education: 'B.E. Computer Science', applied_at: iso(), updated_at: iso(), talent_pool: null, override: null, fake: null,
      stage: {}, links: {}, assigned: [], projects: 2, history: [], status: 'applied', consent: { data: true, at: iso() }, ...x, name };
    candidates.push(c);
    return c;
  }
  // Fictional CV reading: skills found in the CV text (here: a few of the job's skills, from the file name)
  const readCv = (j, seed) => {
    const n = seed % 3 === 0 ? j.skills.length - 1 : seed % 3 === 1 ? Math.ceil(j.skills.length / 2) : 2;
    return { skills: j.skills.slice(0, n), experience: Math.max(1, j.exp_min - 1 + (seed % 4)), projects: seed % 4 };
  };

  // ---------- dashboard numbers from the live data ----------
  function dashboard(u) {
    const js = jobs.filter((j) => jobVisible(u, j));
    const cs = candidates.filter((c) => candVisible(u, c));
    const reached = (st) => cs.filter((c) => ORDER.indexOf(c.status) >= ORDER.indexOf(st) || (st === 'aptitude_passed' && c.stage.aptitude?.score > 50) || (st === 'round1_passed' && c.stage.round1?.pass) || (st === 'round2_passed' && c.stage.round2?.pass)).length;
    const today = cs.filter((c) => Date.now() - new Date(c.applied_at) < DAY).length;
    const week = cs.filter((c) => Date.now() - new Date(c.applied_at) < 7 * DAY).length;
    return {
      kpis: { open_jobs: js.filter((j) => j.status === 'open').length, new_jobs_week: js.filter((j) => Date.now() - new Date(j.created_at) < 7 * DAY).length,
        candidates: cs.length, applied_today: today, applied_week: week, time_to_hire: 18, cost_per_hire: 24500,
        flags: cs.filter((c) => c.status === 'integrity_review').length, review: cs.filter((c) => c.status === 'recruiter_review').length, pending_jobs: js.filter((j) => j.status === 'pending').length },
      funnel: [['Applied', cs.length], ['AI screened', cs.filter((c) => c.status !== 'applied').length], ['Shortlisted', reached('shortlisted')], ['Aptitude passed', reached('aptitude_passed')],
        ['Round 1 passed', reached('round1_passed')], ['Round 2 passed', reached('round2_passed')], ['HR interview', reached('hr_interview')], ['Offer accepted', reached('offer_accepted')]].map(([label, value]) => ({ label, value })),
      insights: [
        cs.filter((c) => c.status === 'integrity_review').length && { text: `${cs.filter((c) => c.status === 'integrity_review').length} aptitude tests flagged for integrity review — violation clips ready`, link: '/proctoring/review' },
        cs.filter((c) => c.status === 'recruiter_review').length && { text: `${cs.filter((c) => c.status === 'recruiter_review').length} candidates in the 40–59% band wait for recruiter review`, link: '/candidates?status=recruiter_review' },
        (() => { const top = [...cs].sort((a, b) => b.match.score - a.match.score)[0]; return top && { text: `Top match: ${blindFor(top) ? `Candidate #${top.applicant_no}` : top.name} · ${top.match.score}% for ${jobById(top.job_id).title}`, link: `/candidates/${top.id}` }; })(),
        cs.filter((c) => c.fake?.state === 'open').length && { text: `${cs.filter((c) => c.fake?.state === 'open').length} possible fake or copied CVs to check`, link: '/candidates/fake-cv' },
      ].filter(Boolean),
      recent: [...cs].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6).map((c) => view(u, c)),
    };
  }

  const pageOf = (list, cfg, size = 10) => {
    const page = Math.max(1, Number(cfg.params?.page) || 1);
    return { results: list.slice((page - 1) * size, page * size), count: list.length, page, pages: Math.max(1, Math.ceil(list.length / size)) };
  };
  const TEMPLATE_BAD = /\b(otp|one[- ]time password|password|passcode|score|\[score\])\b/i;
  const templates = [
    { id: 'test_invite', name: 'Test invitation', channels: ['email'], subject: 'Your aptitude test for [job] at [company]', body: 'Hi [name],\n\nYou are shortlisted for [job]. Open your test from your candidate portal: [portal_link]\n\nThe link is valid for 7 days. Use a laptop with a camera and microphone.\n\n[company] Hiring Team' },
    { id: 'interview_booked', name: 'Interview booked', channels: ['email', 'whatsapp'], subject: 'Your interview for [job] is booked', body: 'Hi [name], your interview for [job] is booked. See the time and join from your portal: [portal_link]' },
    { id: 'offer_sent', name: 'Offer sent', channels: ['email'], subject: 'Your offer from [company]', body: 'Hi [name],\n\nYour offer for [job] is ready in your portal: [portal_link]\nAccept it there with your passkey.\n\n[company] HR' },
    { id: 'doc_reupload', name: 'Document re-upload', channels: ['whatsapp'], subject: '', body: 'Hi [name], one of your joining documents needs a new upload. Open your portal: [portal_link]' },
    { id: 'shortlisted', name: 'Shortlisted', channels: ['email'], subject: 'Update on your application for [job]', body: 'Hi [name], there is an update on your application for [job]. See it in your portal: [portal_link]' },
    { id: 'not_qualified', name: 'Not shortlisted', channels: ['email'], subject: 'Update on your application for [job]', body: 'Hi [name], thank you for applying to [job]. See the update in your portal: [portal_link]' },
  ];
  const integrations = [
    ['outlook', 'Microsoft Outlook', 'Calendar sync · Microsoft Graph', true], ['google_calendar', 'Google Calendar', 'Calendar sync', true], ['teams', 'Microsoft Teams', 'Interview links', true],
    ['meet', 'Google Meet', 'Interview links', true], ['whatsapp', 'WhatsApp Business', 'Chatbot and updates · candidate messages first', true], ['brevo', 'Brevo', 'Email · links only · 300 a day', true],
    ['naukri', 'Naukri', 'Job feed and application emails', false], ['linkedin', 'LinkedIn', 'Job feed', true], ['indeed', 'Indeed', 'Job feed', false],
  ].map(([key, name, about, connected]) => ({ key, name, about, connected }));
  const marketplace = { status: 'Active' };
  const notifyPrefs = { email_digest: true, integrity_flags: true, client_feedback: true, offer_expiry: true, daily_management_email: false };
  let setupSeq = 0;
  const setupCode = () => { setupSeq += 1; const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 8; i++) s += a[(Math.random() * a.length) | 0]; return `${s.slice(0, 4)}-${s.slice(4)}`; };

  return [
    // ======================= M1 · login =======================
    ['post', /^\/auth\/login\/$/, (_, cfg) => {
      const b = body(cfg);
      const kind = b.kind || 'staff';
      const list = kind === 'staff' ? users : kind === 'client' ? clientUsers : candidates;
      // this demo serves one workspace (Zenith Tech); other companies' accounts sign in on their own workspace
      const x = list.find((y) => y.company_id === COMPANY_ID && y.email?.toLowerCase() === String(b.email || '').trim().toLowerCase());
      if (!b.email || !/^\S+@\S+\.\S+$/.test(b.email)) throw httpError(400, 'Enter a full email address, like name@company.com');
      if (!x || !x.password || x.password !== b.password) throw httpError(401, 'Email or password is wrong. Try again, or sign in with your passkey.');
      if (x.status === 'deactivated') throw httpError(403, 'This account is turned off. Ask your Admin.');
      if (x.status === 'setup_sent') throw httpError(403, 'Finish your first-time setup with the one-time code from your Admin.');
      // Password is step one; the passkey (or the authenticator code as backup) confirms it (section 3A)
      return { step: 'second_factor', ticket: `t.${kind}.${x.id}`, name: x.name, has_passkey: x.passkey !== false, has_totp: x.totp !== false };
    }],
    ['post', /^\/auth\/second-factor\/$/, (_, cfg) => {
      const b = body(cfg);
      const m = String(b.ticket || '').match(/^t\.(staff|candidate|client)\.(\d+)$/);
      if (!m) throw httpError(400, 'Sign in again.');
      const [, kind, id] = m;
      const x = (kind === 'staff' ? users : kind === 'client' ? clientUsers : candidates).find((y) => y.id === +id);
      if (b.method === 'totp' && b.code !== DEMO_TOTP) throw httpError(401, 'That code is not right. Use the newest 6-digit code in your authenticator app.');
      if (b.method === 'passkey' && !b.assertion) throw httpError(401, 'Passkey was not confirmed. Try again.');
      if (kind === 'staff') { x.last_login = iso(); log(x.name, 'auth.login', b.method === 'totp' ? 'Password + authenticator code' : 'Password + passkey'); }
      return tokenFor(kind, x);
    }],
    // Passkey-only sign-in: the passkey says who the user is (demo: the account picked in the passkey prompt)
    ['post', /^\/auth\/passkey\/$/, (_, cfg) => {
      const b = body(cfg);
      const kind = b.kind || 'staff';
      const x = (kind === 'staff' ? users : kind === 'client' ? clientUsers : candidates).find((y) => y.id === +b.user_id && y.company_id === COMPANY_ID);
      if (!x || !b.assertion) throw httpError(401, 'This passkey is not registered here. Sign in with your password once, then add a passkey.');
      if (x.status && x.status !== 'active' && kind !== 'candidate') throw httpError(403, x.status === 'deactivated' ? 'This account is turned off. Ask your Admin.' : 'Finish your first-time setup first.');
      if (kind === 'staff') { x.last_login = iso(); log(x.name, 'auth.login', 'Passkey'); }
      return tokenFor(kind, x);
    }],
    ['post', /^\/auth\/totp\/$/, (_, cfg) => {
      const b = body(cfg); const kind = b.kind || 'staff';
      const x = (kind === 'staff' ? users : kind === 'client' ? clientUsers : candidates).find((y) => y.company_id === COMPANY_ID && y.email?.toLowerCase() === String(b.email || '').trim().toLowerCase());
      if (!x || x.status === 'deactivated' || x.status === 'setup_sent' || b.code !== DEMO_TOTP) throw httpError(401, 'Email or code is not right. Use the newest 6-digit code in your authenticator app.');
      if (kind === 'staff') log(x.name, 'auth.login', 'Authenticator code (backup)');
      return tokenFor(kind, x);
    }],
    ['get', /^\/auth\/passkeys\/$/, (_, cfg) => { // demo only: accounts that have a passkey on "this device"
      const kind = cfg.params?.kind || 'staff';
      const list = kind === 'staff' ? users.filter((x) => x.status === 'active' && x.company_id === COMPANY_ID) : kind === 'client' ? clientUsers.filter((x) => x.status === 'active') : candidates.filter((c) => c.company_id === COMPANY_ID && c.passkey).slice(0, 12);
      return list.map((x) => ({ id: x.id, name: x.name, email: x.email, role: kind === 'staff' ? ROLE_NAME[x.role] : kind === 'client' ? x.client : jobById(x.job_id)?.title }));
    }],
    ['get', /^\/auth\/me\/$/, (_, cfg) => { const u = who(cfg); if (!u) throw httpError(401, 'Your session has ended.'); return publicUser(u.kind, u); }],
    ['post', /^\/auth\/setup\/check\/$/, (_, cfg) => {
      const code = String(body(cfg).code || '').trim().toUpperCase();
      const x = [...users, ...clientUsers].find((y) => y.setup?.code === code);
      if (!x) throw httpError(404, 'This setup code is not valid. Check it with your Admin.');
      if (new Date(x.setup.until) < new Date()) throw httpError(410, 'This setup code has expired (codes are valid 24 hours). Ask your Admin for a new one.');
      return { name: x.name, email: x.email, kind: x.client ? 'client' : 'staff', role: x.client ? `Client · ${x.client}` : ROLE_NAME[x.role], until: x.setup.until };
    }],
    ['post', /^\/auth\/setup\/complete\/$/, (_, cfg) => {
      const b = body(cfg);
      const code = String(b.code || '').trim().toUpperCase();
      const x = [...users, ...clientUsers].find((y) => y.setup?.code === code);
      if (!x || new Date(x.setup.until) < new Date()) throw httpError(410, 'This setup code has expired. Ask your Admin for a new one.');
      if (!b.password || b.password.length < 10 || !/[A-Z]/.test(b.password) || !/\d/.test(b.password)) throw httpError(400, 'Use at least 10 characters with a capital letter and a number.');
      if (!b.passkey) throw httpError(400, 'Add a passkey to finish setup.');
      Object.assign(x, { password: b.password, passkey: true, totp: !!b.totp, status: 'active', setup: null, last_login: iso() });
      log(x.name, 'auth.setup', 'First-time setup finished · passkey added');
      return { ...tokenFor(x.client ? 'client' : 'staff', x), totp_secret: 'JBSW Y3DP EHPK 3PXP' };
    }],

    // ======================= M1 · Microsoft Marketplace sign-up (landing page after purchase) =======================
    ['get', /^\/marketplace\/subscription\/$/, (_, cfg) => {
      if (!cfg.params?.token) throw httpError(400, 'Open this page from Microsoft Marketplace after you subscribe.');
      return { plan: 'Growth', term: 'monthly', company: 'Contoso Staffing', purchased_by: 'Daniel Mathew', email: 'daniel.mathew@contoso.example', seats: 25, status: marketplace.status };
    }],
    ['post', /^\/marketplace\/activate\/$/, (_, cfg) => {
      if (!body(cfg).token) throw httpError(400, 'Open this page from Microsoft Marketplace after you subscribe.');
      marketplace.status = 'Provisioning';
      return { company: 'Contoso Staffing', admin: 'Daniel Mathew', email: 'daniel.mathew@contoso.example', minutes: 2 };
    }],

    // ======================= M1 · company settings, users, roles =======================
    ['get', /^\/settings\/company\/$/, (_, cfg) => { const u = need(cfg); perm(u, 'users', 'read'); return company; }],
    ['put', /^\/settings\/company\/$/, (_, cfg) => {
      const u = need(cfg); if (u.role !== 'admin') throw httpError(403, 'Only the Admin can change company settings.');
      const b = body(cfg); const d = b.defaults || {};
      if (!b.name?.trim()) throw httpError(400, 'Enter the company name.');
      if (b.gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(b.gst)) throw httpError(400, 'GST number should look like 33AABCZ1234F1Z5.');
      if (!(d.review_min < d.shortlist_cutoff)) throw httpError(400, 'The recruiter review band must start below the shortlist cutoff.');
      if (d.retention_days < 30) throw httpError(400, 'Keep recordings for at least 30 days.');
      Object.assign(company, b, { defaults: { ...company.defaults, ...d } });
      log(u.name, 'settings.update', 'Company profile and hiring defaults');
      return company;
    }],
    ['post', /^\/m7\/candidates\/(\d+)\/feedback\/$/, (m,cfg)=>{
      const u=need(cfg), c=candOr(u,m[1]), b=body(cfg); if(!(can(u,'interviews','approve')||u.role==='admin')) throw httpError(403,'Approval required.');
      if(!['hr_interview','client_approved','on_hold'].includes(c.status)||!['Selected','Rejected','On hold'].includes(b.decision)||!b.reason?.trim()||!b.notes?.trim()) throw httpError(400,'Complete HR feedback and reason.');
      c.stage.hr={...b,decision: {'Selected':'selected','Rejected':'rejected','On hold':'on_hold'}[b.decision],at:iso()}; setStatus(c,c.stage.hr.decision,u.name,b.reason); return view(u,c,true);
    }],
    ['post', /^\/m7\/candidates\/(\d+)\/offer\/$/, (m,cfg)=>{
      const u=need(cfg),c=candOr(u,m[1]),b=body(cfg); if(!can(u,'offers','create')&&!can(u,'offers','update')&&!can(u,'offers','approve')) throw httpError(403,'Offer permission required.');
      if(c.status!=='selected') throw httpError(409,'Candidate is not at offer preparation stage.');
      if(b.action==='submit'){if(!b.designation||!b.joining||!b.location||!b.terms||!(Number(b.ctc)>0)||!(Number(b.validity)>0)) throw httpError(400,'Complete offer details.');c.m7Offer={...b,status:'HR Manager approval'};}
      else {perm(u,'offers','approve');if(c.m7Offer?.status!=='HR Manager approval') throw httpError(409,'No pending offer.');if(b.action==='return'){if(!b.reason?.trim()) throw httpError(400,'Reason required.');c.m7Offer.status='Draft';}else if(b.action==='approve'){const f=c.m7Offer,total=Number(f.ctc),basic=Math.round(total*.4),hra=Math.round(total*.2),special=Math.round(total*.3);c.offer={designation:f.designation,ctc:total,joining:f.joining,location:f.location,probation:f.probation,terms:[f.terms],breakup:[{label:'Basic',amount:basic},{label:'HRA',amount:hra},{label:'Special allowance',amount:special},{label:'PF + gratuity',amount:total-basic-hra-special}],approved_by:u.name,sent_at:iso(),valid_until:iso(Date.now()+Number(f.validity)*DAY)};c.m7Offer.status='Sent to candidate';setStatus(c,'offer_sent',u.name);}else throw httpError(400,'Unknown action.');}return c.m7Offer;
    }],
    ['post', /^\/m7\/candidates\/(\d+)\/documents\/$/, (m,cfg)=>{
      const u=need(cfg),c=candOr(u,m[1]),b=body(cfg);perm(u,'onboarding','update');const d=c.documents?.find(x=>x.key===b.key);if(!d?.file||c.status!=='offer_accepted'||!['verified','rejected'].includes(b.status)||b.status==='rejected'&&!b.reason?.trim()) throw httpError(400,'Uploaded document and valid decision required.');d.status=b.status;d.reason=b.reason||null;return c.documents;
    }],
    ['delete', /^\/m7\/(interviews|offers|onboarding)\/(\d+)\/$/, (m, cfg) => {
      const u = need(cfg), kind = m[1];
      const scope = perm(u, kind, 'delete');
      const c = candOr(u, m[2]);
      if (scope !== 'all' && !(scope === 'own_jobs' && jobById(c.job_id)?.created_by === u.id) && !(scope === 'assigned' && c.assigned.includes(u.person_id))) throw httpError(403, 'Record outside your permission scope.');
      const stages = { interviews: 'hr_interview', offers: 'selected', onboarding: 'offer_accepted' };
      if (c.status !== stages[kind]) throw httpError(409, 'Candidate is no longer in this stage.');
      c.m7Removed = [...new Set([...(c.m7Removed || []), kind])];
      log(u.name, `${kind}.delete`, c.name);
      return { ok: true };
    }],
    ['delete', /^\/m7\/clients\/(\d+)\/$/, (m, cfg) => {
      const u = need(cfg);
      if (perm(u, 'users', 'delete') !== 'all') throw httpError(403, 'Client access outside your permission scope.');
      const index = clientUsers.findIndex(x => x.id === +m[1] && x.company_id === COMPANY_ID);
      if (index < 0) throw httpError(404, 'Client not found.');
      const [client] = clientUsers.splice(index, 1);
      log(u.name, 'users.delete', client.name);
      return { ok: true };
    }],
    ['get', /^\/m7\/clients\/$/, (_, cfg) => {
      const u=need(cfg); perm(u,'users','read');
      return clientUsers.filter(x=>x.company_id===COMPANY_ID).map(x=>({id:x.id,name:x.name,email:x.email,client:x.client,status:x.status,passkey:!!x.passkey}));
    }],
    ['post', /^\/m7\/clients\/$/, (_, cfg) => {
      const u=need(cfg); perm(u,'users','create'); if(u.role!=='admin') throw httpError(403,'Only Admin can invite clients.');
      const b=body(cfg), name=String(b.name||'').trim(), email=String(b.email||'').trim().toLowerCase(), client=String(b.client||'').trim();
      if(!name||!client||!/^\S+@\S+\.\S+$/.test(email)) throw httpError(400,'Enter name, company and work email.');
      if([...users,...clientUsers].some(x=>x.email===email)) throw httpError(409,'Email already exists.');
      const x={id:Math.max(500,...clientUsers.map(x=>x.id))+1,company_id:COMPANY_ID,name,email,client,initials:name.split(/\s+/).map(p=>p[0]).join('').slice(0,2),status:'setup_sent',passkey:false,setup:{code:setupCode(),until:iso(Date.now()+DAY)}};
      clientUsers.push(x); return {id:x.id,name,email,client,status:x.status,setup:x.setup};
    }],
    ['get', /^\/users\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'users', 'read');
      const r = cfg.params?.role;
      return users.filter((x) => x.company_id === COMPANY_ID && (!r || x.role === r)).map(({ password: _p, ...x }) => ({ ...x, role_name: ROLE_NAME[x.role], setup: x.setup ? { until: x.setup.until, code: u.role === 'admin' ? x.setup.code : null } : null }));
    }],
    ['post', /^\/users\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'users', 'create');
      const b = body(cfg);
      if (!b.name?.trim() || b.name.trim().length < 3) throw httpError(400, 'Enter the person’s full name.');
      if (!/^\S+@\S+\.\S+$/.test(b.email || '')) throw httpError(400, 'Enter a full email address, like name@company.com');
      if (!STAFF_ROLES.includes(b.role)) throw httpError(400, 'Choose a role.');
      if (userByEmail(b.email)) throw httpError(409, 'A user with this email already exists.');
      const name = b.name.trim();
      const x = { id: Math.max(...users.map((y) => y.id)) + 1, company_id: COMPANY_ID, name, initials: name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), email: b.email.trim().toLowerCase(),
        role: b.role, status: 'setup_sent', passkey: false, totp: false, last_login: null, password: null, person_id: null, setup: { code: setupCode(), until: iso(Date.now() + DAY) } };
      users.push(x);
      log(u.name, 'users.invite', `${name} (${ROLE_NAME[b.role]})`, { detail: 'One-time setup code · valid 24 h' });
      return { ...x, role_name: ROLE_NAME[x.role] };
    }],
    ['patch', /^\/users\/(\d+)\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'users', 'update');
      const x = userById(m[1]); if (!x || x.company_id !== COMPANY_ID) throw httpError(404, 'User not found.');
      const b = body(cfg);
      if (x.id === u.id && (b.status === 'deactivated' || (b.role && b.role !== x.role))) throw httpError(400, 'You can’t turn off or change your own account.');
      if (b.role && b.role !== x.role && x.role === 'admin' && users.filter((y) => y.role === 'admin' && y.status === 'active').length < 2) throw httpError(400, 'Keep at least one active Admin.');
      if (b.role) { log(u.name, 'users.update', `${x.name}: ${ROLE_NAME[x.role]} → ${ROLE_NAME[b.role]}`); x.role = b.role; }
      if (b.status) { log(u.name, b.status === 'deactivated' ? 'users.deactivate' : 'users.activate', x.name); x.status = b.status; }
      return { ...x, role_name: ROLE_NAME[x.role] };
    }],
    ['post', /^\/users\/(\d+)\/setup-code\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'users', 'update');
      const x = userById(m[1]); if (!x) throw httpError(404, 'User not found.');
      x.setup = { code: setupCode(), until: iso(Date.now() + DAY) }; x.status = 'setup_sent'; x.password = null;
      log(u.name, 'users.setup_code', x.name, { detail: 'New one-time setup code · valid 24 h' });
      return { code: x.setup.code, until: x.setup.until };
    }],
    ['get', /^\/roles\/$/, (_, cfg) => { const u = need(cfg); perm(u, 'users', 'read'); return { modules: MODULES, matrix: rolePermissions }; }],
    ['put', /^\/roles\/(\w+)\/$/, (m, cfg) => {
      const u = need(cfg); if (u.role !== 'admin') throw httpError(403, 'Only the Admin can change permissions.');
      const role = m[1]; if (!rolePermissions[role]) throw httpError(404, 'Role not found.');
      if (role === 'admin' && !body(cfg).users?.actions?.includes('update')) throw httpError(400, 'Admin must keep the right to change users and roles.');
      const before = JSON.stringify(rolePermissions[role]);
      rolePermissions[role] = body(cfg);
      if (before !== JSON.stringify(rolePermissions[role])) log(u.name, 'role_permissions.update', `${ROLE_NAME[role]} permissions`);
      return rolePermissions[role];
    }],
    ['get', /^\/templates\/$/, (_, cfg) => { const u = need(cfg); perm(u, 'users', 'read'); return templates; }],
    ['put', /^\/templates\/(\w+)\/$/, (m, cfg) => {
      const u = need(cfg); if (u.role !== 'admin') throw httpError(403, 'Only the Admin can change templates.');
      const t = templates.find((x) => x.id === m[1]); if (!t) throw httpError(404, 'Template not found.');
      const b = body(cfg);
      if (TEMPLATE_BAD.test(`${b.subject} ${b.body}`)) throw httpError(400, 'Emails carry links only. Remove any OTP, password or score from the template.');
      if (!b.body.includes('[portal_link]')) throw httpError(400, 'Add [portal_link] so the candidate opens the details in their portal.');
      Object.assign(t, { subject: b.subject, body: b.body, channels: b.channels?.length ? b.channels : t.channels });
      log(u.name, 'templates.update', t.name);
      return t;
    }],
    ['post', /^\/templates\/(\w+)\/test\/$/, (_, cfg) => { const u = need(cfg); return { sent_to: u.email }; }],
    ['get', /^\/integrations\/$/, (_, cfg) => { need(cfg); return integrations; }],
    ['post', /^\/integrations\/(\w+)\/$/, (m, cfg) => {
      const u = need(cfg); if (u.role !== 'admin') throw httpError(403, 'Only the Admin can connect tools.');
      const x = integrations.find((i) => i.key === m[1]); if (!x) throw httpError(404, 'Not found.');
      x.connected = !!body(cfg).connected; log(u.name, x.connected ? 'integrations.connect' : 'integrations.disconnect', x.name);
      return x;
    }],
    ['get', /^\/settings\/notifications\/$/, (_, cfg) => { need(cfg); return notifyPrefs; }],
    ['put', /^\/settings\/notifications\/$/, (_, cfg) => { const u = need(cfg); Object.assign(notifyPrefs, body(cfg)); log(u.name, 'settings.update', 'Notification settings'); return notifyPrefs; }],
    ['get', /^\/audit\/$/, (_, cfg) => {
      const u = need(cfg); if (!['admin', 'hr_manager'].includes(u.role)) throw httpError(403, 'Only Admin and HR can see the audit log.');
      const { q = '', action = '' } = cfg.params || {};
      const l = audit.filter((e) => (!action || e.action.startsWith(action)) && (!q || `${e.by} ${e.target} ${e.reason || ''}`.toLowerCase().includes(q.toLowerCase())));
      return pageOf(l, cfg, 15);
    }],
    ['get', /^\/subscription\/$/, (_, cfg) => {
      need(cfg);
      return { plan: 'growth', billed_by: 'Microsoft Marketplace', next_invoice: { amount: 24999, on: '2027-01-01' },
        plans: [{ key: 'starter', name: 'Starter', price: 9999, about: 'Up to 5 staff · 300 candidates a month' }, { key: 'growth', name: 'Growth', price: 24999, about: 'Up to 25 staff · 2,000 candidates · client portal' }, { key: 'enterprise', name: 'Enterprise', price: null, about: 'Unlimited staff · SSO · dedicated support' }],
        usage: [{ label: 'Candidates screened', used: candidates.filter((c) => c.company_id === COMPANY_ID).length + 1248, of: 2000 }, { label: 'Staff seats', used: users.filter((x) => x.company_id === COMPANY_ID && x.status !== 'deactivated').length, of: 25 }, { label: 'AI interview minutes', used: 5120, of: 6000 }] };
    }],
    ['get', /^\/notifications\/$/, (_, cfg) => {
      const u = need(cfg);
      return notifications.filter((n) => !n.roles || n.roles.includes(u.role));
    }],
    ['post', /^\/notifications\/read\/$/, (_, cfg) => {
      need(cfg); const b = body(cfg);
      notifications.forEach((n) => { if (b.all || b.ids?.includes(n.id)) n.read = true; });
      return { ok: true };
    }],
    ['post', /^\/access-requests\/$/, (_, cfg) => {
      const u = need(cfg); const page = String(body(cfg).page || '').slice(0, 80);
      notify('flag', 'Access request', `${u.name} (${ROLE_NAME[u.role]}) asked to open ${page}`, '/settings/roles', { roles: ['admin'] });
      log(u.name, 'access.request', page);
      return { ok: true };
    }],
    ['get', /^\/dashboard\/$/, (_, cfg) => { const u = need(cfg); perm(u, 'reports', 'read'); return dashboard(u); }],
    ['get', /^\/reports\/$/, (_, cfg) => {
      const u = need(cfg); const s = perm(u, 'reports', 'read');
      const { recruiter = '', source = '', job = '' } = cfg.params || {};
      const cs = candidates.filter((c) => c.company_id === COMPANY_ID && (s === 'all' || candVisible(u, c)) && (!source || c.source === source) && (!job || c.job_id === +job)
        && (!recruiter || jobById(c.job_id).created_by === +recruiter));
      const bySource = {};
      cs.forEach((c) => { bySource[c.source] = bySource[c.source] || { applied: 0, hired: 0 }; bySource[c.source].applied += 1; if (['joined', 'offer_accepted', 'selected', 'hr_interview'].includes(c.status)) bySource[c.source].hired += 1; });
      const recs = users.filter((x) => x.role === 'recruiter' && x.status !== 'deactivated' && (s === 'all' || x.id === u.id)).map((r) => {
        const js = jobs.filter((j) => j.created_by === r.id && j.company_id === COMPANY_ID);
        const rc = candidates.filter((c) => js.some((j) => j.id === c.job_id));
        return { id: r.id, name: r.name, open_jobs: js.filter((j) => j.status === 'open').length, screened: rc.length, hires: rc.filter((c) => ['selected', 'joined', 'offer_accepted'].includes(c.status)).length, avg_days: 16 + (r.id % 5) * 2, offer_accept: 92 - (r.id % 4) * 6 };
      });
      return {
        scope: s, count: cs.length,
        time_to_hire: [['Jun', 27], ['Jul', 25], ['Aug', 23], ['Sep', 22], ['Oct', 20], ['Nov', 18]].map(([month, days]) => ({ month, days })),
        sources: Object.entries(bySource).map(([name, v]) => ({ name, applied: v.applied, per100: +((v.hired / v.applied) * 100).toFixed(1) })).sort((a, b) => b.per100 - a.per100),
        recruiters: recs,
        cost: { total: 24500, parts: [['Job portals', 11200], ['AI & tools', 4100], ['Recruiter time', 7600], ['Other', 1600]].map(([label, value]) => ({ label, value })) },
        funnel: dashboard(u).funnel,
        filters: { recruiters: users.filter((x) => x.role === 'recruiter' && x.company_id === COMPANY_ID).map((x) => ({ id: x.id, name: x.name })), sources: [...new Set(candidates.filter((c) => c.company_id === COMPANY_ID).map((c) => c.source))], jobs: jobs.filter((j) => jobVisible(u, j)).map((j) => ({ id: j.id, title: j.title })) },
      };
    }],
    ['post', /^\/reports\/export\/$/, (_, cfg) => { const u = need(cfg); perm(u, 'reports', 'export'); log(u.name, 'reports.export', `Hiring analytics · ${body(cfg).format?.toUpperCase()}`); return { ok: true }; }],
    ['get', /^\/search\/$/, (_, cfg) => {
      const u = need(cfg); const q = String(cfg.params?.q || '').toLowerCase().trim();
      if (q.length < 2) return { jobs: [], candidates: [] };
      return { jobs: jobs.filter((j) => jobVisible(u, j) && j.title.toLowerCase().includes(q)).slice(0, 5).map((j) => ({ id: j.id, title: j.title, status: j.status })),
        candidates: candidates.filter((c) => candVisible(u, c) && !blindFor(c) && (c.name.toLowerCase().includes(q) || c.skills.some((s) => s.toLowerCase().includes(q)))).slice(0, 6).map((c) => view(u, c)) };
    }],

    // ======================= M2 · jobs =======================
    ['get', /^\/jobs\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'read');
      const { status = '', q = '' } = cfg.params || {};
      const vis = jobs.filter((j) => jobVisible(u, j));
      const list = vis.filter((j) => (!status || j.status === status) && (!q || `${j.title} ${j.client || ''} ${j.location}`.toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => b.created_at.localeCompare(a.created_at)).map(jobRow);
      const counts = {}; vis.forEach((j) => { counts[j.status] = (counts[j.status] || 0) + 1; });
      return { results: list, counts, total: vis.length };
    }],
    // Defaults for a new job form (company hiring defaults, rule 6) and the agency clients
    ['get', /^\/jobs\/defaults\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'create');
      return { defaults: company.defaults, clients: [...new Set(jobs.filter((j) => j.company_id === COMPANY_ID && j.client).map((j) => j.client))], categories: CATEGORIES };
    }],
    ['post', /^\/jobs\/draft-description\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'create'); const f = body(cfg);
      if (!f.title?.trim() || !f.skills?.length) throw httpError(400, 'Add the job title and skills first.');
      return { text: draftDescription(f) };
    }],
    // Agency jobs: HR records that the client approved the job request (the client portal does this in M7)
    ['post', /^\/jobs\/(\d+)\/client-approval\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'approve');
      const j = jobOr(u, m[1]); const ref = String(body(cfg).reference || '').trim();
      if (!j.client) throw httpError(400, 'This is an internal job; no client approval is needed.');
      if (ref.length < 5) throw httpError(400, 'Write where the client approved it (for example: email from Meena Iyer, 12 Nov).');
      j.approval = { ...(j.approval || {}), client_approved_at: iso(), client_ref: ref, client_recorded_by: u.name };
      log(u.name, 'jobs.client_approval', `${j.title} · ${j.client}`, { reason: ref });
      return jobRow(j);
    }],
    ['get', /^\/jobs\/(\d+)\/$/, (m, cfg) => { const u = need(cfg); perm(u, 'jobs', 'read'); return jobRow(jobOr(u, m[1])); }],
    ['post', /^\/jobs\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'create');
      const b = body(cfg); validateJob(b, b.submit);
      const j = { ...b, id: Math.max(...jobs.map((x) => x.id)) + 1, company_id: COMPANY_ID, status: b.submit ? 'pending' : 'draft', created_by: u.id, created_at: iso(), posted_at: null,
        approval: b.submit ? { submitted_at: iso() } : null, history: [] };
      delete j.submit;
      // Made from a client's job request: the request is marked done and the client approves the job in their portal
      const req = b.request_id && jobRequests.find((r) => r.id === +b.request_id && r.status === 'new');
      if (b.request_id && !req) throw httpError(409, 'This job request was already turned into a job.');
      if (req) { req.status = 'converted'; req.job_id = j.id; j.client = req.client; }
      jobs.push(j);
      log(u.name, b.submit ? 'jobs.submit' : 'jobs.create', j.title);
      if (b.submit) notify('job', 'Job waiting for approval', `${j.title} · created by ${u.name}`, `/jobs/${j.id}/approve`, { roles: ['admin', 'hr_manager'] });
      return jobRow(j);
    }],
    ['put', /^\/jobs\/(\d+)\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'update');
      const j = jobOr(u, m[1]); const b = body(cfg);
      if (!['draft', 'pending', 'open', 'on_hold'].includes(j.status)) throw httpError(409, 'A closed job can’t be edited.');
      validateJob(b, b.submit || j.status !== 'draft');
      const { submit, ...rest } = b;
      Object.assign(j, rest);
      if (submit && j.status === 'draft') { j.status = 'pending'; j.approval = { ...(j.approval || {}), submitted_at: iso(), sent_back: null }; notify('job', 'Job waiting for approval', `${j.title} · created by ${u.name}`, `/jobs/${j.id}/approve`, { roles: ['admin', 'hr_manager'] }); }
      log(u.name, submit ? 'jobs.submit' : 'jobs.update', j.title);
      return jobRow(j);
    }],
    ['post', /^\/jobs\/(\d+)\/approve\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'approve');
      const j = jobOr(u, m[1]); if (j.status !== 'pending') throw httpError(409, 'This job is not waiting for approval.');
      if (j.client && !j.approval?.client_approved_at) throw httpError(409, `${j.client} has not approved this job request yet.`);
      j.status = 'open'; j.posted_at = iso(); j.approval = { ...j.approval, by: u.name, at: iso() };
      log(u.name, 'jobs.approve', j.title, { detail: `Published to ${j.channels.join(', ')}` });
      notify('job', 'Job published', `${j.title} is live on ${j.channels.length} channels`, `/jobs/${j.id}`);
      return jobRow(j);
    }],
    ['post', /^\/jobs\/(\d+)\/send-back\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'approve');
      const j = jobOr(u, m[1]); const c = String(body(cfg).comment || '').trim();
      if (j.status !== 'pending') throw httpError(409, 'This job is not waiting for approval.');
      if (c.length < 10) throw httpError(400, 'Write a comment of at least 10 characters so the recruiter knows what to change.');
      j.status = 'draft'; j.approval = { ...j.approval, sent_back: { by: u.name, at: iso(), comment: c } };
      log(u.name, 'jobs.send_back', j.title, { reason: c });
      notify('job', 'Job sent back', `${j.title} · ${c}`, `/jobs/${j.id}/edit`, { roles: ['recruiter', 'admin', 'hr_manager'] });
      return jobRow(j);
    }],
    ['post', /^\/jobs\/(\d+)\/status\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'update');
      const j = jobOr(u, m[1]); const b = body(cfg);
      const allowed = { open: ['on_hold', 'closed'], on_hold: ['open', 'closed'] };
      if (!allowed[j.status]?.includes(b.status)) throw httpError(409, `A job that is ${j.status.replace('_', ' ')} can’t be moved to ${b.status.replace('_', ' ')}.`);
      if (b.status !== 'open' && String(b.reason || '').trim().length < 5) throw httpError(400, 'Write a short reason.');
      if (b.status === 'closed' && !['filled', 'cancelled'].includes(b.close_reason)) throw httpError(400, 'Choose Filled or Cancelled.');
      j.status = b.status; if (b.status === 'on_hold') j.hold_reason = b.reason; if (b.status === 'closed') j.close_reason = b.close_reason;
      log(u.name, `jobs.${b.status}`, j.title, { reason: b.reason });
      return jobRow(j);
    }],
    ['delete', /^\/jobs\/(\d+)\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'delete');
      const j = jobOr(u, m[1]);
      if (j.status !== 'draft') throw httpError(409, 'Only draft jobs can be deleted. Close an open job instead.');
      jobs.splice(jobs.indexOf(j), 1); log(u.name, 'jobs.delete', j.title);
      return { ok: true };
    }],
    ['post', /^\/jobs\/(\d+)\/blind\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'update');
      const j = jobOr(u, m[1]); j.blind = !!body(cfg).on;
      log(u.name, 'jobs.blind_mode', `${j.title} · ${j.blind ? 'on' : 'off'}`);
      return jobRow(j);
    }],

    // ======================= M2 · public career page and apply =======================
    ['get', /^\/public\/jobs\/$/, (_, cfg) => {
      const { q = '', category = '' } = cfg.params || {};
      return jobs.filter((j) => j.company_id === COMPANY_ID && j.status === 'open' && j.channels.includes('career') && (!category || j.category === category)
        && (!q || `${j.title} ${j.skills.join(' ')} ${j.location}`.toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => b.posted_at.localeCompare(a.posted_at))
        .map(({ id, title, category: cat, location, work_mode, exp_min, exp_max, salary_min, salary_max, posted_at, openings, skills }) => ({ id, title, category: cat, location, work_mode, exp_min, exp_max, salary_min, salary_max, posted_at, openings, skills }));
    }],
    ['get', /^\/public\/jobs\/(\d+)\/$/, (m) => {
      const j = jobById(m[1]);
      if (!j || j.status !== 'open') throw httpError(404, 'This job is closed or no longer open. See the other open roles.');
      const { id, title, category, location, work_mode, exp_min, exp_max, salary_min, salary_max, posted_at, openings, skills, description, rounds } = j;
      return { id, title, category, location, work_mode, exp_min, exp_max, salary_min, salary_max, posted_at, openings, skills, description, rounds, company: company.name };
    }],
    // Duplicate check before the CV step (workflow step 2): same email or phone links to the existing profile
    ['post', /^\/public\/apply\/check\/$/, (_, cfg) => {
      const b = body(cfg);
      const phone = normPhone(b.phone);
      const same = candidates.find((c) => c.company_id === COMPANY_ID && c.job_id === +b.job_id && (c.email.toLowerCase() === String(b.email).toLowerCase() || normPhone(c.phone) === phone));
      if (same) throw httpError(409, 'You have already applied for this job with this email or mobile number. Sign in to your candidate portal to see its status.');
      const other = candidates.find((c) => c.company_id === COMPANY_ID && (c.email.toLowerCase() === String(b.email).toLowerCase() || normPhone(c.phone) === phone));
      return { existing_profile: !!other };
    }],
    ['post', /^\/public\/apply\/$/, (_, cfg) => {
      const b = body(cfg);
      const j = jobById(b.job_id);
      if (!j || j.status !== 'open') throw httpError(404, 'This job is no longer open.');
      if (!b.name || b.name.trim().length < 3) throw httpError(400, 'Enter your full name.');
      if (!/^\S+@\S+\.\S+$/.test(b.email || '')) throw httpError(400, 'Enter a full email address, like name@company.com');
      const phone = normPhone(b.phone); if (!/^\+91[6-9]\d{9}$/.test(phone)) throw httpError(400, 'Enter a 10-digit Indian mobile number.');
      if (!b.cv?.name || !/\.(pdf|docx?)$/i.test(b.cv.name)) throw httpError(400, 'Upload your CV as PDF or Word.');
      if (!b.consent) throw httpError(400, 'Please agree to the use of your data for this application.');
      const dup = candidates.find((c) => c.company_id === COMPANY_ID && c.job_id === j.id && (c.email.toLowerCase() === b.email.toLowerCase() || normPhone(c.phone) === phone));
      if (dup) throw httpError(409, 'You have already applied for this job with this email or mobile number.');
      const prior = candidates.find((c) => c.company_id === COMPANY_ID && (c.email.toLowerCase() === b.email.toLowerCase() || normPhone(c.phone) === phone));
      // An existing profile is linked only when its owner is signed in (nobody can apply into someone else's account)
      const me = who(cfg);
      if (prior && !(me?.kind === 'candidate' && me.email.toLowerCase() === prior.email.toLowerCase())) throw httpError(409, 'You already have a candidate account with this email or mobile number. Sign in to apply with it.');
      if (!prior && (!b.password || b.password.length < 10 || !/[A-Z]/.test(b.password) || !/\d/.test(b.password))) throw httpError(400, 'Use at least 10 characters with a capital letter and a number.');
      const cv = readCv(j, b.name.length + b.cv.name.length);
      const c = newCandidate({ name: b.name, email: b.email.trim().toLowerCase(), phone: fmtPhone(phone), job_id: j.id, source: b.source || 'Career page', ...cv,
        password: prior?.password || b.password, passkey: !!(b.passkey || prior?.passkey), linked_to: prior?.id || null, evidence: [`“${cv.skills.slice(0, 3).join(', ')} used in recent projects.”`] });
      c.history.push({ from: null, to: 'applied', by: 'Candidate', at: iso(), reason: prior ? `Linked to the existing profile (#${prior.applicant_no})` : 'New profile' });
      setStatus(c, 'profile_complete', 'Candidate');
      applyScreening(c);
      return { candidate_id: c.id, linked: !!prior, status: c.status, ...tokenFor('candidate', c) };
    }],
    // Add one candidate (walk-in, referral, application email): same duplicate check, then AI screening
    ['post', /^\/candidates\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'candidates', 'create');
      const b = body(cfg); const j = jobOr(u, b.job_id);
      if (j.status !== 'open') throw httpError(409, 'Add candidates to an open job.');
      if (!b.name || b.name.trim().length < 3) throw httpError(400, 'Enter the full name.');
      if (!/^\S+@\S+\.\S+$/.test(b.email || '')) throw httpError(400, 'Enter a full email address, like name@mail.com');
      const phone = normPhone(b.phone); if (!/^\+91[6-9]\d{9}$/.test(phone)) throw httpError(400, 'Enter a 10-digit Indian mobile number.');
      if (!b.cv?.name || !/\.(pdf|docx?)$/i.test(b.cv.name)) throw httpError(400, 'Attach the CV as PDF or Word.');
      const same = (c) => c.company_id === COMPANY_ID && (c.email.toLowerCase() === b.email.trim().toLowerCase() || normPhone(c.phone) === phone);
      if (candidates.some((c) => same(c) && c.job_id === j.id)) throw httpError(409, 'This person has already applied for this job (same email or mobile).');
      const prior = candidates.find(same);
      const c = newCandidate({ name: b.name, email: b.email.trim().toLowerCase(), phone: fmtPhone(phone), job_id: j.id, source: b.source || 'Referral', ...readCv(j, b.name.length + b.cv.name.length),
        password: prior?.password || null, passkey: !!prior?.passkey, linked_to: prior?.id || null, consent: { data: false, at: null } });
      c.history.push({ from: null, to: 'applied', by: u.name, at: iso(), reason: prior ? `Linked to the existing profile (#${prior.applicant_no})` : `Added by ${u.name}` });
      setStatus(c, 'profile_complete', u.name); applyScreening(c, 'System');
      log(u.name, 'candidates.create', `${c.name} · ${j.title}`);
      return { ...view(u, c), linked: !!prior };
    }],
    // Bulk CV upload (staff) – AI screening starts for every CV
    ['post', /^\/candidates\/bulk-upload\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'candidates', 'create');
      const b = body(cfg); const j = jobOr(u, b.job_id);
      if (j.status !== 'open') throw httpError(409, 'Upload CVs to an open job.');
      const files = (b.files || []).filter((f) => /\.(pdf|docx?)$/i.test(f.name));
      if (!files.length) throw httpError(400, 'Add PDF or Word CVs.');
      const skipped = (b.files || []).length - files.length;
      const made = files.map((f, i) => {
        const base = f.name.replace(/\.(pdf|docx?)$/i, '').replace(/[_-]+/g, ' ').replace(/\b(cv|resume)\b/gi, '').trim() || `Applicant ${i + 1}`;
        const name = base.split(/\s+/).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
        const c = newCandidate({ name, email: `${name.toLowerCase().replace(/\s+/g, '.')}@mail.com`, phone: `+91 9${String(8000000000 + i * 7919 + candSeqLocal).slice(1, 5)} ${String(10000 + i * 37).slice(0, 5)}`, job_id: j.id, source: 'Bulk upload', ...readCv(j, name.length + i), passkey: false, password: null });
        setStatus(c, 'profile_complete', u.name); applyScreening(c, 'System');
        return c;
      });
      log(u.name, 'candidates.bulk_upload', `${j.title} · ${made.length} CVs`);
      return { uploaded: made.length, skipped, shortlisted: made.filter((c) => ['shortlisted', 'aptitude_invited'].includes(c.status)).length, review: made.filter((c) => c.status === 'recruiter_review').length, not_qualified: made.filter((c) => c.status === 'not_qualified').length };
    }],

    // ======================= M3 · candidates =======================
    ['get', /^\/candidates\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'candidates', 'read');
      const { q = '', job = '', status = '', source = '', min_match = '', pool = '', sort = 'updated' } = cfg.params || {};
      const vis = candidates.filter((c) => candVisible(u, c));
      let list = vis.filter((c) => (!job || c.job_id === +job) && (!source || c.source === source) && (!min_match || c.match.score >= +min_match)
        && (!pool || !!c.talent_pool) && (!status || (status === 'active' ? !['rejected', 'not_qualified', 'withdrawn', 'joined', 'offer_declined', 'no_show'].includes(c.status) : c.status === status))
        && (!q || `${blindFor(c) ? c.applicant_no : c.name} ${c.skills.join(' ')} ${jobById(c.job_id).title} ${c.location}`.toLowerCase().includes(q.toLowerCase())));
      list = list.sort((a, b) => (sort === 'match' ? b.match.score - a.match.score : b.updated_at.localeCompare(a.updated_at)));
      const out = pageOf(list.map((c) => view(u, c)), cfg, 10);
      return { ...out, total: vis.length, pool: vis.filter((c) => c.talent_pool).length, fake_open: vis.filter((c) => c.fake?.state === 'open').length,
        sources: [...new Set(vis.map((c) => c.source))], jobs: jobs.filter((j) => jobVisible(u, j)).map((j) => ({ id: j.id, title: j.title })) };
    }],
    ['get', /^\/candidates\/fake-cv\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'screening', 'override');
      return candidates.filter((c) => candVisible(u, c) && c.fake).sort((a, b) => (a.fake.state === 'open' ? -1 : 1) - (b.fake.state === 'open' ? -1 : 1)).map((c) => ({ ...view(u, c), fake: c.fake }));
    }],
    ['get', /^\/candidates\/compare\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'candidates', 'read');
      const ids = String(cfg.params?.ids || '').split(',').filter(Boolean).map(Number);
      if (ids.length < 2 || ids.length > 3) throw httpError(400, 'Pick 2 or 3 candidates to compare.');
      const cs = ids.map((id) => candOr(u, id));
      if (new Set(cs.map((c) => c.job_id)).size > 1) throw httpError(400, 'Compare candidates for the same job.');
      return { job: jobRow(jobById(cs[0].job_id)), candidates: cs.map((c) => view(u, c, true)) };
    }],
    ['get', /^\/candidates\/(\d+)\/$/, (m, cfg) => { const u = need(cfg); perm(u, 'candidates', 'read'); return view(u, candOr(u, m[1]), true); }],
    // Override with a written reason (rule 6.1) – saved in the audit log
    ['post', /^\/candidates\/(\d+)\/override\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'screening', 'override');
      const c = candOr(u, m[1]); const b = body(cfg);
      const reason = String(b.reason || '').trim();
      if (!['shortlisted', 'not_qualified', 'recruiter_review'].includes(b.decision)) throw httpError(400, 'Choose your decision.');
      if (reason.length < 10) throw httpError(400, 'Write a reason of at least 10 characters. It is saved in the audit log.');
      if (!PRE_SHORTLIST.includes(c.status) && !(c.status === 'shortlisted' || c.status === 'aptitude_invited')) throw httpError(409, 'This candidate is already past screening; the screening result can’t be changed now.');
      const ai = c.match.result;
      if (b.decision === (c.override?.decision || ai)) throw httpError(400, 'Pick a decision different from the current result.');
      c.override = { decision: b.decision, from: c.override?.decision || ai, ai_result: ai, ai_score: c.match.score, reason, by: u.name, at: iso() };
      log(u.name, 'screening.override', `${c.name} · ${c.match.score}% → ${STATUS[b.decision][0]}`, { reason });
      if (b.decision === 'shortlisted') { setStatus(c, 'shortlisted', u.name, reason); inviteToTest(c); }
      else setStatus(c, b.decision, u.name, reason);
      return view(u, c, true);
    }],
    ['post', /^\/candidates\/(\d+)\/fake-review\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'screening', 'override');
      const c = candOr(u, m[1]); const b = body(cfg); const note = String(b.note || '').trim();
      if (!c.fake || c.fake.state !== 'open') throw httpError(409, 'This CV is not waiting for review.');
      if (note.length < 10) throw httpError(400, 'Write a note of at least 10 characters.');
      c.fake = { ...c.fake, flagged_at: c.fake.flagged_at || c.fake.at, state: b.decision === 'fake' ? 'fake' : 'genuine', by: u.name, at: iso(), note };
      log(u.name, 'screening.fake_cv', `${c.name} · ${b.decision === 'fake' ? 'Rejected as fake CV' : 'Marked genuine'}`, { reason: note });
      if (b.decision === 'fake') { setStatus(c, 'rejected', u.name, `Fake CV: ${note}`); c.reject_reason = `Fake / copied CV. ${note}`; }
      else if (c.status === 'screened') { setStatus(c, c.match.result === 'shortlisted' ? 'shortlisted' : c.match.result, u.name, note); if (c.match.result === 'shortlisted') inviteToTest(c); }
      return { ...view(u, c), fake: c.fake };
    }],
    ['post', /^\/candidates\/(\d+)\/pool\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'candidates', 'update');
      const c = candOr(u, m[1]); const tag = String(body(cfg).tag || '').trim();
      if (body(cfg).remove) { c.talent_pool = null; log(u.name, 'candidates.pool_remove', c.name); return view(u, c, true); }
      if (tag.length < 3) throw httpError(400, 'Add a short tag, like “Silver medalist”.');
      c.talent_pool = { tag, at: iso(), by: u.name }; log(u.name, 'candidates.pool_add', `${c.name} · ${tag}`);
      return view(u, c, true);
    }],
    // Shortlist board (M3): each column's "Move" only does what the workflow allows at that stage
    ['get', /^\/board\/(\d+)\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'candidates', 'read');
      const j = jobOr(u, m[1]);
      const cs = candidates.filter((c) => c.job_id === j.id && candVisible(u, c));
      const cols = BOARD.filter((col) => (col.key !== 'round2' || j.rounds.round2.on) && (col.key !== 'aptitude' || j.rounds.aptitude.on) && (col.key !== 'client' || j.client));
      return { job: jobRow(j), can_move: can(u, 'candidates', 'update'),
        // internal jobs have no client column: Round 2 passed waits in the HR column
        columns: cols.map((col) => ({ key: col.key, label: col.label, cards: cs.filter((c) => col.statuses.includes(c.status) || (col.key === 'hr' && !j.client && c.status === 'round2_passed')).map((c) => ({ ...view(u, c), move: moveFor(c, j) })) })) };
    }],
    ['post', /^\/candidates\/(\d+)\/move\/$/, (m, cfg) => {
      const u = need(cfg); perm(u, 'candidates', 'update');
      const c = candOr(u, m[1]); const j = jobById(c.job_id); const mv = moveFor(c, j);
      if (!mv.ok) throw httpError(409, mv.why);
      if (mv.action === 'send_test') inviteToTest(c);
      if (mv.action === 'share') { setStatus(c, 'client_review', u.name); c.stage.client = { state: 'pending', at: iso() }; notify('ok', 'Shared with client', `${c.name} shared with ${j.client}`, `/candidates/${c.id}`); }
      if (mv.action === 'to_hr') setStatus(c, 'client_approved', u.name, 'Ready for the HR interview');
      log(u.name, 'candidates.move', `${c.name} · ${mv.label}`);
      return { ...view(u, c), move: moveFor(c, j) };
    }],
    ['post', /^\/candidates\/share\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'candidates', 'update');
      const ids = body(cfg).ids || [];
      const cs = ids.map((id) => candOr(u, id));
      const j = jobById(cs[0]?.job_id);
      if (!j?.client) throw httpError(400, 'Only agency jobs have a client to share with.');
      const ready = cs.filter(shareable);
      if (!ready.length) throw httpError(409, 'Only candidates who passed Round 2 can be shared with the client.');
      ready.forEach((c) => { setStatus(c, 'client_review', u.name); c.stage.client = { state: 'pending', at: iso() }; });
      log(u.name, 'candidates.share', `${ready.length} candidate(s) with ${j.client}`);
      return { shared: ready.length, skipped: cs.length - ready.length, client: j.client };
    }],

    // ======================= candidate portal =======================
    ['get', /^\/portal\/me\/$/, (_, cfg) => {
      const me = need(cfg, 'candidate');
      const apps = candidates.filter((c) => c.company_id === COMPANY_ID && (c.email === me.email));
      return { name: me.name, email: me.email, phone: me.phone, passkey: me.passkey,
        applications: apps.map((c) => { const j = jobById(c.job_id); return {
          id: c.id, job: { id: j.id, title: j.title, location: j.location }, applied_at: c.applied_at, status: c.status, status_label: STATUS[c.status][0],
          // the candidate sees the result and next step, never another candidate or the reasons used internally
          match: ['not_qualified', 'shortlisted', 'aptitude_invited', 'recruiter_review'].includes(c.status) || ORDER.indexOf(c.status) > 3 ? c.match.score : null,
          next: c.status === 'aptitude_invited' && c.links.test_token ? { label: 'Take your aptitude test', to: `/test/${c.links.test_token}` }
            : c.status === 'round1_passed' && c.links.r2_token && !c.links.r2_id ? { label: 'Take your coding test (Round 2)', to: `/round2/${c.links.r2_token}` }
            : ['aptitude_passed', 'round1_scheduled', 'no_show'].includes(c.status) && c.links.r1_token ? { label: c.status === 'round1_scheduled' ? 'See your interview' : 'Pick your interview time', to: `/interview/${c.links.r1_token}` }
            : c.status === 'hr_interview' ? { label: 'See your HR interview', to: '/portal/interviews' }
            : c.status === 'offer_sent' && Date.now() <= Date.parse(c.offer?.valid_until) ? { label: 'Read and answer your offer', to: `/portal/offers/${c.id}` }
            : c.status === 'offer_accepted' && c.documents?.some((d) => ['missing', 'rejected'].includes(d.status)) ? { label: 'Upload your documents', to: '/portal/documents' } : null,
          steps: timeline(c, j).map(({ key, title, state }) => ({ key, title, state })),
          message: portalMessage(c, j) }; }) };
    }],
    ['post', /^\/portal\/export\/$/, (_, cfg) => {
      const me = need(cfg, 'candidate');
      const apps = candidates.filter((c) => c.email === me.email).map((c) => ({ job: jobById(c.job_id).title, applied_at: c.applied_at, status: STATUS[c.status][0], skills: c.skills, consent: c.consent }));
      return { name: me.name, email: me.email, phone: me.phone, applications: apps, exported_at: iso() };
    }],
    ['post', /^\/portal\/delete-request\/$/, (_, cfg) => {
      const me = need(cfg, 'candidate');
      candidates.filter((c) => c.email === me.email).forEach((c) => { c.deletion_requested = iso(); });
      log(me.name, 'privacy.delete_request', 'Candidate asked to delete their data (DPDP Act 2023)');
      return { requested_at: iso(), within_days: 30 };
    }],

    // ======================= Client portal (agency clients, section 4A) =======================
    // A client sees only its own jobs and only the candidates the recruiter has shared with it.
    // No phone or email of candidates is shown, and nothing here opens a staff screen.

    ['get', /^\/client\/summary\/$/, (_, cfg) => {
      const me = need(cfg, 'client');
      const mine = clientCands(me);
      return { client: me.client, name: me.name,
        waiting: mine.filter((c) => c.status === 'client_review').length,
        approved: mine.filter((c) => c.stage.client?.state === 'approved').length,
        jobs_to_approve: clientJobs(me).filter((j) => j.status === 'pending' && !j.approval?.client_approved_at).length,
        offers: candidates.filter((c) => c.company_id === COMPANY_ID && clientJobs(me).some((j) => j.id === c.job_id) && OFFERS.includes(c.status)).length };
    }],
    ['get', /^\/client\/candidates\/$/, (_, cfg) => {
      const me = need(cfg, 'client');
      const { state = 'waiting', job = '' } = cfg.params || {};
      const list = clientCands(me).filter((c) => (!job || c.job_id === +job)
        && (state === 'all' || (state === 'waiting' ? c.status === 'client_review' : state === 'approved' ? c.stage.client?.state === 'approved' : c.stage.client?.state === 'rejected')));
      return { results: list.sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((c) => clientView(c)), jobs: clientJobs(me).filter((j) => j.status !== 'draft').map((j) => ({ id: j.id, title: j.title })) };
    }],
    ['get', /^\/client\/candidates\/(\d+)\/$/, (m, cfg) => {
      const me = need(cfg, 'client');
      return clientView(clientCandOr(me, m[1]), true);
    }],
    // Approve for the HR interview, or reject with a comment (client portal flow; rule 7)
    ['post', /^\/client\/candidates\/(\d+)\/decision\/$/, (m, cfg) => {
      const me = need(cfg, 'client');
      const c = clientCandOr(me, m[1]); const j = jobById(c.job_id); const b = body(cfg);
      const comment = String(b.comment || '').trim();
      if (c.status !== 'client_review') throw httpError(409, 'You have already decided on this candidate.');
      if (b.decision === 'approve') {
        setStatus(c, 'client_approved', `${me.name} (${me.client})`, comment || 'Approved for the HR interview');
        c.stage.client = { state: 'approved', at: iso(), by: me.name };
        notify('ok', 'Client approved', `${me.client} approved ${c.name} for the HR interview`, `/candidates/${c.id}`);
      } else if (b.decision === 'reject') {
        if (comment.length < 10) throw httpError(400, 'Write a comment of at least 10 characters so the recruiter knows why.');
        setStatus(c, 'rejected', `${me.name} (${me.client})`, `Client: ${comment}`);
        c.reject_reason = `Not approved by ${me.client}: ${comment}`;
        c.stage.client = { state: 'rejected', at: iso(), by: me.name };
        notify('warn', 'Client rejected', `${me.client} rejected ${c.name} · “${comment.slice(0, 60)}”`, `/candidates/${c.id}`);
      } else throw httpError(400, 'Choose approve or reject.');
      if (comment) c.client_comments = [...(c.client_comments || []), { by: me.name, at: iso(), text: comment }];
      log(`${me.name} (${me.client})`, b.decision === 'approve' ? 'client.approve' : 'client.reject', `${c.name} · ${j.title}`, comment ? { reason: comment } : {});
      return clientView(c, true);
    }],
    ['post', /^\/client\/candidates\/(\d+)\/comments\/$/, (m, cfg) => {
      const me = need(cfg, 'client');
      const c = clientCandOr(me, m[1]); const text = String(body(cfg).text || '').trim();
      if (text.length < 2) throw httpError(400, 'Write your comment first.');
      if (text.length > 1000) throw httpError(400, 'Keep the comment under 1,000 characters.');
      c.client_comments = [...(c.client_comments || []), { by: me.name, at: iso(), text }];
      notify('info', 'Client comment', `${me.client} on ${c.name}: “${text.slice(0, 60)}”`, `/candidates/${c.id}`);
      return clientView(c, true);
    }],
    ['get', /^\/client\/jobs\/$/, (_, cfg) => {
      const me = need(cfg, 'client');
      const jobsOut = clientJobs(me).filter((j) => j.status !== 'draft').sort((a, b) => b.created_at.localeCompare(a.created_at)).map((j) => {
        const cs = candidates.filter((c) => c.company_id === COMPANY_ID && c.job_id === j.id);
        return { id: j.id, title: j.title, location: j.location, work_mode: j.work_mode, openings: j.openings, exp_min: j.exp_min, exp_max: j.exp_max, salary_min: j.salary_min, salary_max: j.salary_max,
          skills: j.skills, description: j.description, status: j.status, created_at: j.created_at, posted_at: j.posted_at,
          needs_my_approval: j.status === 'pending' && !j.approval?.client_approved_at, client_approved_at: j.approval?.client_approved_at || null,
          counts: { applied: cs.length, shared: cs.filter((c) => SHARED.includes(c.status) || c.stage.client).length, approved: cs.filter((c) => c.stage.client?.state === 'approved').length } };
      });
      const requests = jobRequests.filter((r) => r.company_id === COMPANY_ID && r.client === me.client).sort((a, b) => b.at.localeCompare(a.at));
      return { jobs: jobsOut, requests };
    }],
    ['post', /^\/client\/jobs\/(\d+)\/approve\/$/, (m, cfg) => {
      const me = need(cfg, 'client');
      const j = jobById(m[1]);
      if (!j || j.client !== me.client) throw httpError(404, 'This job was not found.');
      if (j.status !== 'pending' || j.approval?.client_approved_at) throw httpError(409, 'This job is not waiting for your approval.');
      j.approval = { ...(j.approval || {}), client_approved_at: iso(), client_ref: `Approved in the client portal by ${me.name}`, client_recorded_by: me.name };
      log(`${me.name} (${me.client})`, 'jobs.client_approval', `${j.title} · ${me.client}`);
      notify('job', 'Client approved a job', `${me.client} approved ${j.title} · ready for HR to publish`, `/jobs/${j.id}/approve`, { roles: ['admin', 'hr_manager', 'recruiter'] });
      return { ok: true, client_approved_at: j.approval.client_approved_at };
    }],
    ['post', /^\/client\/job-requests\/$/, (_, cfg) => {
      const me = need(cfg, 'client');
      const b = body(cfg);
      const title = String(b.title || '').trim();
      if (title.length < 3) throw httpError(400, 'Enter the job title.');
      if (!String(b.location || '').trim()) throw httpError(400, 'Enter the location.');
      if (!(b.openings >= 1)) throw httpError(400, 'Openings must be 1 or more.');
      if (!(b.exp_min >= 0 && b.exp_max >= b.exp_min)) throw httpError(400, 'The experience range looks wrong (minimum must not be above maximum).');
      if (!(b.salary_min > 0 && b.salary_max >= b.salary_min)) throw httpError(400, 'The salary range looks wrong (minimum must not be above maximum).');
      if (!b.skills?.length) throw httpError(400, 'Add at least one skill.');
      const r = { id: Math.max(0, ...jobRequests.map((x) => x.id)) + 1, company_id: COMPANY_ID, client: me.client, by: me.name, at: iso(), title, location: b.location.trim(),
        openings: +b.openings, exp_min: +b.exp_min, exp_max: +b.exp_max, salary_min: +b.salary_min, salary_max: +b.salary_max, skills: b.skills, notes: String(b.notes || '').trim(), status: 'new', job_id: null };
      jobRequests.push(r);
      log(`${me.name} (${me.client})`, 'job_requests.create', `${title} · ${me.client}`);
      notify('job', 'New job request', `${me.client} asked for a ${title}`, `/jobs?request=${r.id}`, { roles: ['admin', 'hr_manager', 'recruiter'] });
      return r;
    }],
    ['get', /^\/client\/offers\/$/, (_, cfg) => {
      const me = need(cfg, 'client');
      const ids = clientJobs(me).map((j) => j.id);
      return candidates.filter((c) => c.company_id === COMPANY_ID && ids.includes(c.job_id) && OFFERS.includes(c.status)).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((c) => ({
        id: c.id, name: c.name, initials: c.initials, job: jobById(c.job_id).title, status: c.status, status_label: STATUS[c.status][0], status_kind: STATUS[c.status][1],
        hr: c.stage.hr || null, offer: c.offer ? { joining: c.offer.joining, sent_at: c.offer.sent_at, accepted_at: c.offer.accepted_at || null } : null, updated_at: c.updated_at }));
    }],
    // Staff: client job requests waiting to become jobs
    ['get', /^\/job-requests\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'jobs', 'create');
      return jobRequests.filter((r) => r.company_id === COMPANY_ID && r.status === 'new').sort((a, b) => b.at.localeCompare(a.at));
    }],
  ];

  // Job description draft (Gemini in the real API) from the details entered; the recruiter edits it
  function draftDescription(f) {
  const where = `${f.location || 'our office'}${f.work_mode !== 'On-site' ? ` (${f.work_mode.toLowerCase()})` : ''}`;
  return `We are hiring a ${f.title} with ${f.exp_min}–${f.exp_max} years of experience to join ${f.client ? `our client ${f.client}` : 'our team'} in ${where}.

What you will do:
• Build and ship features using ${f.skills.slice(0, 3).join(', ')}.
• Review code, write tests and keep quality high.
• Work closely with product, design and other engineers.

What we look for:
• Hands-on experience with ${f.skills.join(', ')}.
• ${f.qualification}.
• Clear communication and ownership of your work.`;
}

  function validateJob(b, strict) {
    if (!b.title?.trim() || b.title.trim().length < 3) throw httpError(400, 'Enter the job title.');
    if (!strict) return;
    if (!b.location?.trim()) throw httpError(400, 'Enter the location.');
    if (!(b.exp_min >= 0) || !(b.exp_max >= b.exp_min)) throw httpError(400, 'Experience “to” must be the same as or more than “from”.');
    if (!(b.salary_min > 0) || !(b.salary_max >= b.salary_min)) throw httpError(400, 'Enter the salary range in rupees per year; the maximum must be at least the minimum.');
    if (!(b.openings >= 1)) throw httpError(400, 'Openings must be at least 1.');
    if (!b.skills?.length) throw httpError(400, 'Add at least one required skill.');
    if (!b.description || b.description.trim().length < 40) throw httpError(400, 'Write a job description of at least 40 characters.');
    const w = b.screening?.weights || {};
    if (Object.values(w).reduce((s, x) => s + Number(x || 0), 0) !== 100) throw httpError(400, 'Screening weights must add up to 100.');
    if (!(b.screening.review_min < b.screening.cutoff)) throw httpError(400, 'The recruiter review band must start below the shortlist cutoff.');
    if (!b.channels?.length) throw httpError(400, 'Choose at least one place to publish the job.');
  }
}

const normPhone = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? `+91${d}` : d.length === 12 && d.startsWith('91') ? `+${d}` : `+${d}`; };
const fmtPhone = (p) => `${p.slice(0, 3)} ${p.slice(3, 8)} ${p.slice(8)}`;

const BOARD = [
  { key: 'shortlisted', label: 'Shortlisted', statuses: ['shortlisted'] },
  { key: 'aptitude', label: 'Aptitude test', statuses: ['aptitude_invited', 'integrity_review'] },
  { key: 'round1', label: 'Round 1 · AI', statuses: ['aptitude_passed', 'round1_scheduled'] },
  { key: 'round2', label: 'Round 2 · Coding', statuses: ['round1_passed'] },
  { key: 'client', label: 'Client approval', statuses: ['round2_passed', 'client_review'] },
  { key: 'hr', label: 'HR interview', statuses: ['client_approved', 'hr_interview'] },
];
// What "Move" may do for a card (the system moves cards when a test or interview result comes in)
function moveFor(c, j) {
  const st = c.status;
  if (st === 'shortlisted') return j.rounds.aptitude.on ? { ok: true, action: 'send_test', label: 'Send test link' } : { ok: false, why: 'No aptitude round' };
  if (st === 'aptitude_invited') return { ok: false, why: 'Waiting for the candidate to take the test', label: 'Test sent' };
  if (st === 'integrity_review') return { ok: false, why: 'A recruiter must review the clips first', label: 'Review clips', link: c.links.attempt_id ? `/proctoring/review/${c.links.attempt_id}` : null };
  if (st === 'aptitude_passed') return { ok: false, why: 'Round 1 invite sent · waiting for the candidate to pick a slot', label: 'Invite sent' };
  if (st === 'round1_scheduled') return { ok: false, why: 'Round 1 is booked; the scorecard moves the card', label: 'Booked' };
  if (st === 'round1_passed') return j.rounds.round2.on ? (c.links.r2_id ? { ok: false, why: 'Plagiarism match · a person must review the Round 2 result', label: 'Review Round 2', link: `/assessments/round2/results/${c.links.r2_id}` } : { ok: false, why: 'Waiting for the candidate to finish Round 2', label: 'In Round 2' }) : (j.client ? { ok: true, action: 'share', label: 'Share to client' } : { ok: true, action: 'to_hr', label: 'Move to HR' });
  if (st === 'round2_passed') return j.client ? { ok: true, action: 'share', label: 'Share to client' } : { ok: true, action: 'to_hr', label: 'Move to HR' };
  if (st === 'client_review') return { ok: false, why: `Waiting for ${j.client} to approve`, label: 'With client' };
  if (st === 'client_approved') return { ok: false, why: 'Book the HR interview from the calendar', label: 'Schedule HR', link: '/interviews' };
  if (st === 'hr_interview') return { ok: false, why: 'HR interview booked', label: 'HR booked' };
  return { ok: false, why: 'No move from this stage' };
}

function portalMessage(c, j) {
  const m = {
    profile_complete: 'Thanks for applying. Our AI is reading your CV.',
    recruiter_review: 'A recruiter is looking at your application. You will hear from us within 3 working days.',
    not_qualified: `Thank you for applying. We won’t move forward with ${j.title} this time. Your profile stays with us for future roles.`,
    shortlisted: 'You are shortlisted. Your aptitude test link is on its way.',
    aptitude_invited: 'You are shortlisted. Take your proctored aptitude test before the link expires (7 days).',
    integrity_review: 'Your test is being checked by a recruiter. Nobody is rejected without a human review.',
    aptitude_passed: 'You passed the aptitude test. Pick a time for your AI interview (Round 1).',
    round1_scheduled: 'Your AI interview is booked. You can reschedule once.',
    round1_passed: c.links.r2_id ? 'Your coding test is submitted. A recruiter is reviewing the result.' : c.links.r2_token ? 'You passed Round 1. Take your coding test (Round 2) before the link expires (5 days).' : 'You passed Round 1. The coding test link comes next.',
    round2_passed: 'You passed Round 2. The next step is the HR interview.',
    client_review: 'You passed Round 2. Your profile is with the hiring team.',
    client_approved: 'Good news – you move to the HR interview. We will send the time.',
    offer_sent: Date.now() > Date.parse(c.offer?.valid_until) ? 'Your offer has expired. Contact your recruiter if you are still interested.' : 'Your offer letter is ready. Accept it with your passkey before it expires.',
    offer_accepted: 'You accepted the offer. Your joining date and documents follow here.',
    offer_declined: 'You declined the offer. Thank you for your time with us.',
    hr_interview: 'Your HR interview is booked. The time and the Teams / Meet link are in Tests & interviews.',
    selected: 'You are selected. Your offer letter will appear here.',
    rejected: 'Thank you for your time. We won’t move forward this time.',
    no_show: 'You missed your interview and the extra slot. Contact your recruiter if this was a mistake.',
    on_hold: 'Your application is on hold. We will contact you when the role restarts.',
    withdrawn: 'You withdrew this application.',
    joined: 'Welcome aboard!',
  };
  return m[c.status] || 'Your application is moving. Check back here for updates.';
}

// ---------- client portal helpers (used by buildCoreRoutes) ----------
const SHARED = ['client_review', 'client_approved', 'hr_interview', 'selected', 'offer_sent', 'offer_accepted', 'offer_declined', 'joined'];
const OFFERS = ['hr_interview', 'selected', 'offer_sent', 'offer_accepted', 'offer_declined', 'joined'];
