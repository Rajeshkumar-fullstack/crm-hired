// Candidate portal (sections 3A, 4A, 6.3, 6.4): tests and interviews, offers, joining documents, own profile.
// Fictional demo data. A candidate only ever sees their own applications (same email, same company):
// results as passed / not passed, never integrity scores, internal reasons or other candidates.
import { COMPANY_ID, LPA, ORDER, STATUS, candidates, company, jobById, log, notify, setStatus } from './store';
import { hrInterviewOf, hrOpenSlots, moveHrInterview, round1InviteOf } from './m5Mock';

const DAY = 86400000;
const iso = (t = Date.now()) => new Date(t).toISOString();
const ENDED = ['rejected', 'not_qualified', 'no_show', 'withdrawn', 'offer_declined'];
const HAS_OFFER = ['offer_sent', 'offer_accepted', 'offer_declined', 'joined'];

// ---------- offers (6.4) ----------
function letter(c, { sent_at, joining, accepted_at = null, ctc }) {
  const j = jobById(c.job_id);
  const total = ctc || c.expected_ctc;
  const basic = Math.round(total * 0.4); const hra = Math.round(basic * 0.5); const pf = Math.round(basic * 0.12);
  return { designation: j.title, ctc: total, breakup: [['Basic pay', basic], ['House rent allowance', hra], ['Employer provident fund', pf], ['Special allowance', total - basic - hra - pf]].map(([label, amount]) => ({ label, amount })),
    joining, location: j.location, probation: '6 months',
    terms: ['The offer depends on your documents being verified.', 'Probation and notice period follow the company policy.', 'Company information stays confidential during and after employment.'],
    approved_by: 'Nisha Kapoor', sent_at, valid_until: iso(Date.parse(sent_at) + company.defaults.offer_valid_days * DAY), accepted_at };
}
const DOCS = [
  ['id_proof', 'ID proof'], ['address_proof', 'Address proof'], ['education', 'Education certificates'], ['experience', 'Experience / relieving letters'],
  ['payslips', 'Last payslips'], ['bank', 'Bank details'], ['photo', 'Photo'],
];
const RULES = { types: ['pdf', 'jpg', 'jpeg', 'png'], max_mb: 5 };
const newDocs = () => DOCS.map(([key, label]) => ({ key, label, status: 'missing', file: null, uploaded_at: null, reason: null }));

// Demo letters and documents for the seeded candidates
candidates.filter((c) => c.company_id === COMPANY_ID && HAS_OFFER.includes(c.status)).forEach((c) => {
  const o = c.offer || { sent_at: iso(Date.now() - 38 * DAY), joining: iso(Date.now() - 20 * DAY), accepted_at: iso(Date.now() - 36 * DAY) };
  c.offer = letter(c, o);
  if (o.accepted_at) { c.offer.acceptance = { at: o.accepted_at, device: 'Chrome on Android', ip: '203.0.113.24' }; c.documents = newDocs(); }
  const done = (key, status, reason = null) => Object.assign(c.documents.find((d) => d.key === key), { status, reason, file: { name: `${key}.pdf`, size: 420000 }, uploaded_at: o.accepted_at });
  if (c.status === 'joined') DOCS.forEach(([key]) => done(key, 'verified'));
  if (c.status === 'offer_accepted') { done('id_proof', 'verified'); done('address_proof', 'uploaded'); done('education', 'rejected', 'The scan is cut off on the right. Upload the full page.'); }
});

const offerState = (c) => (c.status === 'offer_declined' ? 'declined' : c.offer.acceptance ? 'accepted' : Date.now() > Date.parse(c.offer.valid_until) ? 'expired' : 'open');
const offerView = (c) => { const j = jobById(c.job_id); return { id: c.id, company: company.name, name: c.name, job: { id: j.id, title: j.title }, state: offerState(c), ...c.offer }; };
const docsView = (c) => ({ id: c.id, job: { title: jobById(c.job_id).title }, joining: c.offer?.joining || null, joined: c.status === 'joined', rules: RULES, documents: c.documents });

// "Chrome on Windows": the real API reads this from the request
function deviceName() {
  const ua = navigator.userAgent;
  const b = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'macOS' : 'Linux';
  return `${b} on ${os}`;
}

// ---------- tests and interviews ----------
function roundsOf(c) {
  const j = jobById(c.job_id); const out = [];
  const past = (st) => ORDER.indexOf(c.status) >= ORDER.indexOf(st) && ORDER.includes(c.status);
  const closed = ENDED.includes(c.status);
  const add = (key, title, about, r) => out.push({ key, title, about, at: null, action: null, booking: null, ...(r || (closed ? { state: 'closed', note: 'This step is not needed any more.' } : { state: 'todo', note: 'Opens after the step before it.' })) });
  const result = (pass, at) => ({ state: pass ? 'passed' : 'failed', at, note: pass ? 'You passed this step.' : 'We won’t move forward after this step. Thank you for your time.' });

  if (j.rounds.aptitude.on) {
    const a = c.stage.aptitude;
    add('aptitude', 'Aptitude test', 'Online test with camera, microphone and screen sharing on.',
      c.status === 'integrity_review' ? { state: 'review', at: a?.at, note: 'A recruiter is checking your test. Nobody is rejected without a human review.' }
        : a ? result(a.score > j.rounds.aptitude.pass && !/malpractice/i.test(c.reject_reason || ''), a.at)
          : c.status === 'aptitude_invited' && c.links.test_token ? { state: 'action', note: 'Your test is ready. The link is valid for 7 days.', action: { label: 'Start aptitude test', to: `/test/${c.links.test_token}` } }
            : past('aptitude_passed') ? result(true) : null);
  }
  if (j.rounds.round1.on) {
    const r = c.stage.round1; const inv = c.links.r1_token && round1InviteOf(c.links.r1_token);
    const to = `/interview/${c.links.r1_token}`;
    add('round1', 'Round 1 · AI interview', '8–12 questions about the job and your CV, 20–30 minutes.',
      r ? result(r.pass, r.at)
        : c.status === 'no_show' ? { state: 'failed', note: 'You missed the interview and the extra time. Contact your recruiter if this was a mistake.' }
          : inv && ['aptitude_passed', 'round1_scheduled'].includes(c.status) ? (
            inv.status === 'booked' || inv.status === 'in_progress'
              ? { state: 'booked', booking: inv.booking, note: inv.reschedules_left > 0 ? 'Your time is booked. You can reschedule once.' : 'Your time is booked. You have already rescheduled once.', action: { label: 'Join or change time', to } }
              : { state: 'action', note: inv.status === 'missed' ? 'You missed your interview. You can pick one more time.' : 'Pick a time that suits you.', action: { label: 'Pick interview time', to } })
            : past('round1_passed') ? result(true) : null);
  }
  if (j.rounds.round2.on) {
    const r = c.stage.round2;
    add('round2', 'Round 2 · Coding test', 'Coding, debugging and practical tasks in the browser.',
      c.status === 'round1_passed' && c.links.r2_id ? { state: 'review', at: r?.at, note: 'Your test is submitted. A recruiter is reviewing the result.' }
        : r ? result(r.pass, r.at)
          : c.status === 'round1_passed' && c.links.r2_token ? { state: 'action', note: 'Your coding test is ready. The link is valid for 5 days.', action: { label: 'Start coding test', to: `/round2/${c.links.r2_token}` } }
            : past('round2_passed') ? result(true) : null);
  }
  const hr = c.stage.hr; const iv = hrInterviewOf(c);
  add('hr', 'HR interview', 'Video call with the HR team on Microsoft Teams or Google Meet.',
    hr ? (hr.decision === 'selected' ? { state: 'passed', at: hr.at, note: 'You are selected.' } : { state: 'review', at: hr.at, note: 'The HR team is finishing your result.' })
      : c.status === 'hr_interview' && iv ? (Date.parse(iv.end) < Date.now()
        ? { state: 'review', at: iv.start, note: 'Your interview time has passed. The HR team will share the result here.' }
        : { state: 'booked', booking: { start: iv.start, end: iv.end, meeting: iv.meeting, interviewer: iv.interviewer.name, join_url: `https://meet.example.com/hr-${iv.id}` }, can_reschedule: iv.reschedules < 1, note: iv.reschedules < 1 ? 'You can reschedule once.' : 'You have already rescheduled once. Contact your recruiter for another change.' })
        : c.status === 'hr_interview' ? { state: 'review', note: 'The HR team is confirming your time.' }
          : c.status === 'client_review' ? { state: 'todo', note: 'Your profile is with the hiring team. The time comes after their approval.' }
            : c.status === 'client_approved' ? { state: 'todo', note: 'You are approved for this interview. The HR team will book your time.' }
              : past('selected') ? result(true) : null);
  return { id: c.id, job: { id: j.id, title: j.title, location: j.location }, status: c.status, status_label: STATUS[c.status][0], rounds: out };
}

function updatesOf(c) {
  const job = jobById(c.job_id).title; const list = [];
  const add = (at, icon, title, to) => at && list.push({ id: `${c.id}-${list.length}`, at, icon, title, job, to });
  add(c.applied_at, 'send', 'Application received', '/portal');
  roundsOf(c).rounds.forEach((r) => {
    if (r.at && ['passed', 'failed', 'review'].includes(r.state)) add(r.at, r.state === 'passed' ? 'check-lg' : 'clipboard-check', `${r.title}: ${{ passed: 'passed', failed: 'result ready', review: 'being reviewed' }[r.state]}`, '/portal/interviews');
  });
  c.history.filter((h) => ['shortlisted', 'aptitude_invited', 'hr_interview'].includes(h.to)).forEach((h) => add(h.at, 'bell', { shortlisted: 'You are shortlisted', aptitude_invited: 'Your aptitude test is ready', hr_interview: 'Your HR interview is booked' }[h.to], '/portal/interviews'));
  if (c.offer) { add(c.offer.sent_at, 'envelope-paper', 'Your offer letter is ready', `/portal/offers/${c.id}`); add(c.offer.acceptance?.at, 'patch-check', 'You accepted the offer', `/portal/offers/${c.id}`); }
  (c.documents || []).filter((d) => d.status === 'rejected').forEach((d) => add(d.uploaded_at, 'exclamation-circle', `${d.label}: upload again`, '/portal/documents'));
  return list;
}

export function buildPortalRoutes({ httpError, body, who }) {
  const mine = (cfg) => {
    const u = who(cfg);
    if (!u) throw httpError(401, 'Your session has ended. Sign in again.');
    if (u.kind !== 'candidate') throw httpError(403, 'This page is for candidates.');
    return { me: u, apps: candidates.filter((c) => c.company_id === COMPANY_ID && c.email === u.email) };
  };
  const appOr = (cfg, id) => { const c = mine(cfg).apps.find((x) => x.id === +id); if (!c) throw httpError(404, 'This application was not found in your account.'); return c; };
  const offerOr = (cfg, id) => { const c = appOr(cfg, id); if (!c.offer || !HAS_OFFER.includes(c.status)) throw httpError(404, 'There is no offer for this application yet.'); return c; };
  const openOffer = (cfg, id) => {
    const c = offerOr(cfg, id); const s = offerState(c);
    if (s === 'expired') throw httpError(410, 'This offer has expired. Contact your recruiter if you are still interested.');
    if (s !== 'open') throw httpError(409, `You have already ${s} this offer.`);
    return c;
  };

  return [
    ['get', /^\/portal\/rounds\/$/, (_, cfg) => mine(cfg).apps.map(roundsOf)],
    ['get', /^\/portal\/updates\/$/, (_, cfg) => mine(cfg).apps.flatMap(updatesOf).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8)],

    // HR interview: reschedule once (6.3)
    ['get', /^\/portal\/applications\/(\d+)\/hr-slots\/$/, (m, cfg) => { appOr(cfg, m[1]); return hrOpenSlots(); }],
    ['post', /^\/portal\/applications\/(\d+)\/hr-reschedule\/$/, (m, cfg) => {
      const c = appOr(cfg, m[1]); const iv = hrInterviewOf(c);
      if (c.status !== 'hr_interview' || !iv || Date.parse(iv.start) < Date.now()) throw httpError(409, 'This interview can’t be changed any more.');
      if (iv.reschedules >= 1) throw httpError(409, 'You have already rescheduled once. Contact your recruiter for another change.');
      if (!moveHrInterview(c, body(cfg).start)) throw httpError(409, 'Someone just booked this time. Please pick another one.');
      log(c.name, 'interviews.reschedule', 'HR interview · by the candidate');
      notify('r1', 'HR interview moved', `${c.name} picked a new time`, '/interviews');
      return roundsOf(c);
    }],

    // Offers: accept with passkey, or reject with a reason
    ['get', /^\/portal\/offers\/$/, (_, cfg) => mine(cfg).apps.filter((c) => c.offer && HAS_OFFER.includes(c.status)).map(offerView)],
    ['post', /^\/portal\/offers\/(\d+)\/accept\/$/, (m, cfg) => {
      const c = openOffer(cfg, m[1]);
      if (!body(cfg).assertion) throw httpError(400, 'Confirm with your passkey to accept the offer.');
      if (!c.passkey) throw httpError(409, 'Your account has no passkey yet. Add one in your profile, then accept the offer.');
      c.offer.accepted_at = iso();
      c.offer.acceptance = { at: c.offer.accepted_at, device: deviceName(), ip: '203.0.113.24' };
      c.documents = newDocs();
      setStatus(c, 'offer_accepted', c.name);
      log(c.name, 'offers.accept', jobById(c.job_id).title, { detail: 'Confirmed with passkey' });
      notify('offer', 'Offer accepted', `${c.name} accepted with passkey`, `/candidates/${c.id}`);
      return offerView(c);
    }],
    ['post', /^\/portal\/offers\/(\d+)\/reject\/$/, (m, cfg) => {
      const c = openOffer(cfg, m[1]); const reason = String(body(cfg).reason || '').trim();
      if (reason.length < 5) throw httpError(400, 'Tell us the reason in a few words.');
      c.offer.declined = { at: iso(), reason }; c.reject_reason = `Declined the offer: ${reason}`;
      setStatus(c, 'offer_declined', c.name, reason);
      log(c.name, 'offers.reject', jobById(c.job_id).title, { reason });
      notify('offer', 'Offer declined', `${c.name} · ${reason}`, `/candidates/${c.id}`);
      return offerView(c);
    }],

    // Joining documents: upload, and upload again when HR rejected one
    ['get', /^\/portal\/documents\/$/, (_, cfg) => mine(cfg).apps.filter((c) => c.documents).map(docsView)],
    ['post', /^\/portal\/documents\/(\d+)\/([a-z_]+)\/$/, (m, cfg) => {
      const c = appOr(cfg, m[1]); const d = c.documents?.find((x) => x.key === m[2]);
      if (!d) throw httpError(404, 'This document is not on your list.');
      if (d.status === 'verified') throw httpError(409, 'This document is already verified.');
      const f = cfg.data?.get?.('file');
      if (!f) throw httpError(400, 'Choose a file to upload.');
      if (!RULES.types.includes(f.name.split('.').pop().toLowerCase())) throw httpError(400, 'Upload a PDF, JPG or PNG file.');
      if (f.size > RULES.max_mb * 1048576) throw httpError(413, `The file is larger than ${RULES.max_mb} MB.`);
      const again = d.status === 'rejected';
      Object.assign(d, { status: 'uploaded', reason: null, file: { name: f.name, size: f.size }, uploaded_at: iso() });
      notify('up', again ? 'Document re-uploaded' : 'Document uploaded', `${d.label} · ${c.name}`, `/candidates/${c.id}`);
      return docsView(c);
    }],

    // Own profile (4A: read and update)
    ['get', /^\/portal\/profile\/$/, (_, cfg) => profileView(mine(cfg).me)],
    ['patch', /^\/portal\/profile\/$/, (_, cfg) => {
      const { me, apps } = mine(cfg); const b = body(cfg);
      const digits = String(b.phone || '').replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(digits)) throw httpError(400, 'Enter a 10-digit Indian mobile number.');
      if (!String(b.location || '').trim()) throw httpError(400, 'Enter your city.');
      const notice = Number(b.notice_days); const ctc = Number(b.expected_ctc);
      if (!Number.isInteger(notice) || notice < 0 || notice > 180) throw httpError(400, 'Notice period must be 0 to 180 days.');
      if (!(ctc >= LPA(1))) throw httpError(400, 'Enter your expected salary in lakhs per year.');
      const phone = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
      if (candidates.some((c) => c.company_id === COMPANY_ID && c.email !== me.email && c.phone === phone)) throw httpError(409, 'This mobile number belongs to another account.');
      apps.forEach((c) => Object.assign(c, { phone, location: b.location.trim(), notice_days: notice, expected_ctc: ctc }));
      log(me.name, 'candidates.update', 'Own profile, from the candidate portal');
      return profileView(apps.find((c) => c.id === me.id));
    }],
    ['post', /^\/portal\/passkey\/$/, (_, cfg) => {
      const { me, apps } = mine(cfg);
      apps.forEach((c) => { c.passkey = true; });
      log(me.name, 'auth.passkey_add', 'Candidate account');
      return profileView(apps.find((c) => c.id === me.id));
    }],
  ];
}
const profileView = (c) => ({ name: c.name, email: c.email, phone: c.phone, location: c.location, notice_days: c.notice_days, expected_ctc: c.expected_ctc,
  experience: c.experience, education: c.education, skills: c.skills, passkey: c.passkey, consent: c.consent });
