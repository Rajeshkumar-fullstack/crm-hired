// Shared fictional demo data for M1–M3 (company, users, jobs, candidates, audit log, notifications).
// M4 and M5 mocks report their results here, so one candidate moves through the whole hiring flow.
// Everything lives in page memory: reloading the page resets the demo. All data is fictional (rule 3B-10).
import { ROLE_DEFAULTS } from '../shared/permissions';

export const COMPANY_ID = 1;
const now = () => Date.now();
const DAY = 86400000;
export const ago = (days, hours = 0) => new Date(now() - days * DAY - hours * 3600000).toISOString();
export const LPA = (l) => Math.round(l * 100000); // salary is stored in rupees per year (CTC)

// ---------- company and hiring defaults (rule 6: Admin can change these) ----------
export const company = {
  id: COMPANY_ID, name: 'Zenith Tech', website: 'https://careers.zenithtech.example', gst: '33AABCZ1234F1Z5', time_zone: 'Asia/Kolkata (IST, UTC+5:30)',
  address: '4th Floor, Olympia Tech Park, Guindy, Chennai 600032', logo: null,
  defaults: { shortlist_cutoff: 60, review_min: 40, aptitude_pass: 50, round_pass: 60, offer_valid_days: 7, retention_days: 90 },
};

// ---------- users (section 4) – every active user signs in with password + passkey ----------
export const DEMO_PASSWORD = 'Demo@1234';
export const DEMO_TOTP = '246810'; // demo authenticator code (the real one changes every 30 s)
let userSeq = 0;
const u = (name, role, status = 'active', extra = {}) => {
  userSeq += 1;
  const [f, l = ''] = name.toLowerCase().split(' ');
  return { id: userSeq, company_id: COMPANY_ID, name, initials: name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase(),
    email: `${f}.${l || 'm'}@hireiq.in`, role, status, passkey: status === 'active', totp: status === 'active', last_login: status === 'active' ? ago(userSeq % 4, userSeq) : null,
    password: status === 'active' ? DEMO_PASSWORD : null, person_id: null, ...extra };
};
export const users = [
  u('Rohan Desai', 'admin'),
  u('Nisha Kapoor', 'hr_manager', 'active', { person_id: 'nk' }),
  u('Kiran Rao', 'recruiter'),
  u('Manoj Singh', 'recruiter', 'setup_sent', { setup: { code: 'K7Q4-29XM', until: new Date(now() + 20 * 3600000).toISOString() } }),
  u('Aditi Rao', 'interviewer', 'active', { person_id: 'ar' }),
  u('Karthik M', 'interviewer', 'active', { person_id: 'km', email: 'karthik.m@hireiq.in' }),
  u('Farah Zaidi', 'management'),
  u('Divya Nair', 'recruiter'),
  u('Lakshmi Narayan', 'hr_manager'),
  u('Ramesh Iyer', 'interviewer'),
  u('Vikas Menon', 'interviewer', 'deactivated'),
  u('Ananya Bose', 'management', 'setup_sent', { setup: { code: 'P3X8-M2KD', until: ago(1) } }),
];
// Another company's user: never visible to Zenith Tech (company_id check on every API)
users.push({ ...u('Daniel Mathew', 'admin'), company_id: 2, email: 'daniel.mathew@contoso.example' });
export const userById = (id) => users.find((x) => x.id === Number(id));
export const userByEmail = (email) => users.find((x) => x.email.toLowerCase() === String(email || '').trim().toLowerCase());

// Clients (agency jobs) – client portal is built in M7; logins are created here for the setup code flow
export const clientUsers = [
  { id: 501, company_id: COMPANY_ID, name: 'Meena Iyer', initials: 'MI', email: 'meena.iyer@novabank.example', client: 'Nova Bank', status: 'active', password: DEMO_PASSWORD, passkey: true, totp: true },
  { id: 502, company_id: COMPANY_ID, name: 'Rahul Bhat', initials: 'RB', email: 'rahul.bhat@orbitlabs.example', client: 'Orbit Labs', status: 'setup_sent', setup: { code: 'C9L2-7QWE', until: new Date(now() + 23 * 3600000).toISOString() } },
];

// Job requests raised by clients in the client portal; a recruiter turns each one into a job (client portal flow)
export const jobRequests = [
  { id: 1, company_id: COMPANY_ID, client: 'Nova Bank', by: 'Meena Iyer', at: ago(22), title: 'AI/ML Engineer', location: 'Remote · India', openings: 1, exp_min: 3, exp_max: 7, salary_min: LPA(20), salary_max: LPA(32),
    skills: ['Python', 'PyTorch', 'MLOps'], notes: 'Fraud-detection models for card payments.', status: 'converted', job_id: null },
  { id: 2, company_id: COMPANY_ID, client: 'Nova Bank', by: 'Meena Iyer', at: ago(4), title: 'Mobile Developer (Flutter)', location: 'Chennai', openings: 2, exp_min: 3, exp_max: 6, salary_min: LPA(14), salary_max: LPA(22),
    skills: ['Flutter', 'Dart', 'Firebase'], notes: 'Customer app for Android and iOS.', status: 'converted', job_id: null },
  { id: 3, company_id: COMPANY_ID, client: 'Nova Bank', by: 'Meena Iyer', at: ago(1), title: 'Cloud Security Engineer', location: 'Chennai', openings: 1, exp_min: 4, exp_max: 8, salary_min: LPA(22), salary_max: LPA(34),
    skills: ['AWS', 'IAM', 'SIEM', 'Terraform'], notes: 'Start within 45 days. Banking or fintech experience preferred.', status: 'new', job_id: null },
  { id: 4, company_id: COMPANY_ID, client: 'Orbit Labs', by: 'Rahul Bhat', at: ago(0, 6), title: 'Android Developer', location: 'Bengaluru', openings: 1, exp_min: 2, exp_max: 5, salary_min: LPA(10), salary_max: LPA(16),
    skills: ['Kotlin', 'Jetpack Compose'], notes: 'Driver app for the logistics platform.', status: 'new', job_id: null },
];

// Role → permission matrix (role_permissions table). Admin edits it on the Roles screen.
export const rolePermissions = JSON.parse(JSON.stringify(ROLE_DEFAULTS));

// ---------- jobs (M2) ----------
export const CATEGORIES = ['Engineering', 'Data & AI', 'Quality', 'Design', 'Business'];
const ROUNDS = (o = {}) => ({ aptitude: { on: true, pass: 50 }, round1: { on: true, pass: 60 }, round2: { on: true, pass: 60 }, client_hr: { on: true }, ...o });
const SCREEN = { weights: { skills: 40, experience: 25, projects: 15, qualification: 10, other: 10 }, cutoff: 60, review_min: 40 };
let jobSeq = 0;
const job = (x) => {
  jobSeq += 1;
  return { id: jobSeq, company_id: COMPANY_ID, client: null, work_mode: 'On-site', openings: 1, qualification: 'B.E. / B.Tech or equivalent', rounds: ROUNDS(), screening: JSON.parse(JSON.stringify(SCREEN)),
    channels: ['career', 'naukri', 'linkedin', 'whatsapp'], blind: false, created_by: 3, created_at: ago(10), posted_at: null, approval: null, history: [], ...x };
};
export const jobs = [
  job({ title: 'Senior React Developer', client: 'Nova Bank', category: 'Engineering', location: 'Chennai', work_mode: 'Hybrid', exp_min: 5, exp_max: 8, salary_min: LPA(22), salary_max: LPA(30), openings: 4,
    skills: ['React 18', 'TypeScript', 'Redux', 'Tailwind CSS', 'REST APIs', 'GraphQL'], status: 'open', created_at: ago(8), posted_at: ago(6),
    description: 'Build customer-facing React apps for a fintech client. Lead code reviews, mentor 2–3 developers and work with design on a Tailwind design system.',
    approval: { by: 'Nisha Kapoor', at: ago(6), client_approved_at: ago(7) } }),
  job({ title: 'Backend Engineer (Django)', category: 'Engineering', location: 'Bengaluru', exp_min: 4, exp_max: 7, salary_min: LPA(18), salary_max: LPA(26), openings: 3,
    skills: ['Python', 'Django', 'Django REST Framework', 'PostgreSQL', 'Docker', 'REST APIs'], status: 'open', created_at: ago(12), posted_at: ago(9),
    description: 'Design and build the REST APIs behind our hiring products. Own database design in PostgreSQL, write tests and review pull requests.', rounds: ROUNDS({ client_hr: { on: false } }),
    approval: { by: 'Nisha Kapoor', at: ago(9) } }),
  job({ request_id: 1, title: 'AI/ML Engineer', client: 'Nova Bank', category: 'Data & AI', location: 'Remote · India', work_mode: 'Remote', exp_min: 3, exp_max: 6, salary_min: LPA(20), salary_max: LPA(32), openings: 2,
    skills: ['Python', 'PyTorch', 'LLMs', 'MLOps', 'SQL'], status: 'pending', created_at: ago(4), channels: ['career', 'linkedin', 'naukri'],
    description: 'Build and ship machine-learning features for credit risk and customer support. Fine-tune and evaluate language models and run them in production with MLOps practices.',
    approval: { client_approved_at: ago(4), submitted_at: ago(4) } }),
  job({ title: 'QA Automation Engineer', client: 'Orbit Labs', category: 'Quality', location: 'Bengaluru', exp_min: 3, exp_max: 5, salary_min: LPA(10), salary_max: LPA(16), openings: 2,
    skills: ['Playwright', 'Selenium', 'Java', 'API testing', 'CI/CD'], status: 'open', created_by: 8, created_at: ago(20), posted_at: ago(15),
    description: 'Automate end-to-end and API tests for a logistics platform, keep the CI pipeline green and help developers write testable code.', approval: { by: 'Nisha Kapoor', at: ago(15), client_approved_at: ago(16) } }),
  job({ title: 'Cloud Engineer (Azure)', category: 'Engineering', location: 'Remote · India', work_mode: 'Remote', exp_min: 4, exp_max: 8, salary_min: LPA(18), salary_max: LPA(28), openings: 1,
    skills: ['Azure', 'Terraform', 'Kubernetes', 'Linux', 'CI/CD'], status: 'on_hold', created_by: 8, created_at: ago(25), posted_at: ago(20), rounds: ROUNDS({ client_hr: { on: false } }),
    description: 'Run our Azure platform: infrastructure as code with Terraform, Kubernetes clusters, monitoring and cost control.', approval: { by: 'Nisha Kapoor', at: ago(20) }, hold_reason: 'Budget review for Q1 – restart in January.' }),
  job({ title: 'Data Analyst', client: 'Nova Bank', category: 'Data & AI', location: 'Chennai', exp_min: 2, exp_max: 4, salary_min: LPA(8), salary_max: LPA(12), openings: 2,
    skills: ['SQL', 'Excel', 'Python', 'Statistics', 'Dashboards'], status: 'open', created_at: ago(14), posted_at: ago(11), rounds: ROUNDS({ round2: { on: false, pass: 60 } }),
    description: 'Turn banking data into clear reports and dashboards for the operations team. Write SQL daily and explain findings to non-technical people.', approval: { by: 'Nisha Kapoor', at: ago(11), client_approved_at: ago(12) } }),
  job({ title: 'Full Stack Developer', client: 'Orbit Labs', category: 'Engineering', location: 'Pune', exp_min: 3, exp_max: 6, salary_min: LPA(14), salary_max: LPA(22), openings: 2,
    skills: ['React', 'Node.js', 'PostgreSQL', 'TypeScript', 'Docker'], status: 'open', blind: true, created_at: ago(18), posted_at: ago(14),
    description: 'Build features end to end for a logistics dashboard: React on the front, Node.js APIs and PostgreSQL behind it.', approval: { by: 'Nisha Kapoor', at: ago(14), client_approved_at: ago(15) } }),
  job({ title: 'Python Developer', category: 'Engineering', location: 'Chennai', exp_min: 3, exp_max: 6, salary_min: LPA(12), salary_max: LPA(18), openings: 2, created_by: 8,
    skills: ['Python', 'Django', 'REST APIs', 'Celery', 'PostgreSQL', 'Docker', 'Pandas', 'Git', 'AWS'], status: 'open', created_at: ago(16), posted_at: ago(13), rounds: ROUNDS({ client_hr: { on: false } }),
    description: 'Write backend services and data jobs in Python and Django for internal tools.', approval: { by: 'Nisha Kapoor', at: ago(13) } }),
  job({ title: 'Java Developer', client: 'Brightline Retail', category: 'Engineering', location: 'Hyderabad', exp_min: 4, exp_max: 8, salary_min: LPA(15), salary_max: LPA(24), openings: 3,
    skills: ['Java', 'Spring Boot', 'Microservices', 'MySQL', 'Kafka'], status: 'open', created_at: ago(22), posted_at: ago(19),
    description: 'Build retail order and inventory microservices in Java and Spring Boot with Kafka events.', approval: { by: 'Lakshmi Narayan', at: ago(19), client_approved_at: ago(20) } }),
  job({ title: 'UI/UX Designer', category: 'Design', location: 'Bengaluru', exp_min: 2, exp_max: 5, salary_min: LPA(10), salary_max: LPA(16), openings: 1, created_by: 8,
    skills: ['Figma', 'User research', 'Prototyping', 'Design systems'], status: 'closed', close_reason: 'filled', created_at: ago(60), posted_at: ago(55), rounds: ROUNDS({ round2: { on: false, pass: 60 }, client_hr: { on: false } }),
    description: 'Design the candidate and recruiter experience across web and phone.', approval: { by: 'Nisha Kapoor', at: ago(55) } }),
  job({ title: 'DevOps Engineer', client: 'Orbit Labs', category: 'Engineering', location: 'Remote · India', work_mode: 'Remote', exp_min: 3, exp_max: 6, salary_min: LPA(16), salary_max: LPA(24), openings: 1,
    skills: ['Kubernetes', 'GitHub Actions', 'Terraform', 'Linux'], status: 'draft', created_at: ago(3),
    description: 'Keep deployments fast and safe for a logistics platform.', approval: { sent_back: { by: 'Nisha Kapoor', at: ago(2), comment: 'Add the on-call expectation and the salary band the client approved.' } } }),
  job({ title: 'Product Manager', category: 'Business', location: 'Chennai', exp_min: 5, exp_max: 9, salary_min: LPA(25), salary_max: LPA(38), openings: 1,
    skills: ['Roadmaps', 'User research', 'Analytics', 'Agile'], status: 'draft', created_at: ago(1), rounds: ROUNDS({ round2: { on: false, pass: 60 }, client_hr: { on: false } }),
    description: 'Own the roadmap for the candidate portal.' }),
  job({ title: 'Business Analyst', client: 'Brightline Retail', category: 'Business', location: 'Mumbai', exp_min: 2, exp_max: 5, salary_min: LPA(9), salary_max: LPA(14), openings: 1,
    skills: ['Requirements', 'SQL', 'Process mapping'], status: 'closed', close_reason: 'cancelled', created_at: ago(40), posted_at: ago(35), approval: { by: 'Nisha Kapoor', at: ago(35) } }),
  // Raised by Nova Bank in the client portal, turned into a job by Kiran Rao: waits for the client's own approval
  job({ title: 'Mobile Developer (Flutter)', client: 'Nova Bank', category: 'Engineering', location: 'Chennai', work_mode: 'Hybrid', exp_min: 3, exp_max: 6, salary_min: LPA(14), salary_max: LPA(22), openings: 2,
    skills: ['Flutter', 'Dart', 'REST APIs', 'Firebase'], status: 'pending', created_at: ago(2), approval: { submitted_at: ago(1) }, request_id: 2,
    description: 'Build the Nova Bank customer app for Android and iOS with a small product team in Chennai.' }),
];
jobs.push({ ...job({ title: 'Contoso internal role', skills: ['Excel'], status: 'open', description: 'Hidden', exp_min: 1, exp_max: 3, salary_min: 1, salary_max: 2, location: 'Delhi' }), company_id: 2 });
// Link each converted request to the job made from it
jobRequests.forEach((r) => { const j = jobs.find((x) => x.request_id === r.id); if (j) r.job_id = j.id; });
export const jobById = (id) => jobs.find((j) => j.id === Number(id) && j.company_id === COMPANY_ID);

// ---------- candidates (M3) ----------
export const STATUS = {
  applied: ['Applied', 'mut'], profile_complete: ['Profile complete', 'mut'], screened: ['Screened', 'info'], recruiter_review: ['Recruiter review', 'warn'],
  shortlisted: ['Shortlisted', 'info'], aptitude_invited: ['Aptitude invited', 'info'], aptitude_passed: ['Aptitude passed', 'info'],
  round1_scheduled: ['Round 1 scheduled', 'info'], round1_passed: ['Round 1 passed', 'info'], round2_passed: ['Round 2 passed', 'ok'],
  client_review: ['Client approval', 'warn'], client_approved: ['Client approved', 'ok'], hr_interview: ['HR interview', 'info'], selected: ['Selected', 'ok'],
  offer_sent: ['Offer sent', 'info'], offer_accepted: ['Offer accepted', 'ok'], joined: ['Joined', 'ok'],
  not_qualified: ['Not qualified', 'mut'], rejected: ['Rejected', 'err'], on_hold: ['On hold', 'warn'], withdrawn: ['Withdrawn', 'mut'],
  offer_declined: ['Offer declined', 'err'], no_show: ['No-show', 'err'], integrity_review: ['Integrity review', 'err'],
};
export const ORDER = ['applied', 'profile_complete', 'screened', 'shortlisted', 'aptitude_invited', 'aptitude_passed', 'round1_scheduled', 'round1_passed', 'round2_passed',
  'client_review', 'client_approved', 'hr_interview', 'selected', 'offer_sent', 'offer_accepted', 'joined'];
export const MODEL_VERSION = 'gemini-2.5-flash · screening-v3';

const words = (t) => (t || '').toLowerCase();
// Match % per rule 6.1: skills 40, experience 25, projects 15, qualification 10, other 10 (weights per job).
export function screen(c, j) {
  const w = j.screening.weights;
  const have = c.skills.map(words);
  const matched = j.skills.filter((s) => have.some((h) => h.includes(words(s).replace(/ 18$/, '')) || words(s).includes(h)));
  const missing = j.skills.filter((s) => !matched.includes(s));
  const skills = Math.round((w.skills * matched.length) / j.skills.length);
  const gap = c.experience < j.exp_min ? +(j.exp_min - c.experience).toFixed(1) : 0;
  const experience = gap ? Math.round((w.experience * c.experience) / j.exp_min) : c.experience > j.exp_max + 3 ? Math.round(w.experience * 0.8) : w.experience;
  const projects = Math.round((w.projects * Math.min(c.projects ?? 2, 3)) / 3);
  const qualification = Math.round(w.qualification * (c.qualification_fit ?? 0.9));
  const other = Math.round(w.other * (c.other_fit ?? 0.85));
  const score = Math.min(100, skills + experience + projects + qualification + other);
  const result = score >= j.screening.cutoff ? 'shortlisted' : score >= j.screening.review_min ? 'recruiter_review' : 'not_qualified';
  const reason = `${matched.length} of ${j.skills.length} skills matched; ${c.experience} years against ${j.exp_min}–${j.exp_max} needed${gap ? ` (${gap} years short)` : ''}; ${c.projects >= 2 ? 'relevant projects found' : c.projects === 1 ? 'one relevant project found' : 'no relevant projects found'} in the CV.`;
  return { score, result, matched, missing, experience_gap: gap, reason, evidence: c.evidence || [`${c.experience} years of experience listed in the CV.`],
    breakdown: [
      { key: 'skills', label: 'Skills', weight: w.skills, points: skills },
      { key: 'experience', label: 'Experience', weight: w.experience, points: experience },
      { key: 'projects', label: 'Projects', weight: w.projects, points: projects },
      { key: 'qualification', label: 'Qualification', weight: w.qualification, points: qualification },
      { key: 'other', label: 'Other', weight: w.other, points: other },
    ], model_version: MODEL_VERSION, at: c.screened_at || c.applied_at };
}

let candSeq = 1000;
let applicantNo = 1000;
// stage: scores already earned in later rounds (fictional), links: ids in the M4 / M5 demo data
function cand(x) {
  candSeq += 1; applicantNo += 7;
  const name = x.name;
  const [f, l = ''] = name.toLowerCase().split(' ');
  const c = { id: candSeq, company_id: COMPANY_ID, applicant_no: x.applicant_no || applicantNo, initials: name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(),
    email: `${f}.${l[0] || 'x'}@mail.com`, phone: '+91 98400 00000', location: 'Chennai', notice_days: 30, expected_ctc: LPA(12), source: 'Career page', education: 'B.E. Computer Science',
    applied_at: ago(10), updated_at: ago(2), talent_pool: null, override: null, fake: null, stage: {}, links: {}, assigned: [], password: DEMO_PASSWORD, passkey: true, projects: 2,
    consent: { data: true, at: ago(10) }, history: [], ...x };
  c.screened_at = c.screened_at || c.applied_at;
  return c;
}
export const candidates = [
  cand({ name: 'Priya Sharma', job_id: 1, email: 'priya.s@mail.com', phone: '+91 98400 12345', experience: 6.5, notice_days: 30, expected_ctc: LPA(28), source: 'LinkedIn', applied_at: ago(16),
    skills: ['React 18', 'TypeScript', 'Redux', 'Tailwind CSS', 'REST APIs', 'Jest'], projects: 3, qualification_fit: 0.9, other_fit: 0.9, status: 'client_review', updated_at: ago(0, 2),
    evidence: ['“Led migration of 40+ screens to React 18 and cut bundle size by 35% (2022–2025).”', '“Built a Tailwind design system used by 4 product teams.”'],
    stage: { aptitude: { score: 81, integrity: 95, at: ago(13), minutes: 38, note: '1 warning reviewed: valid' }, round1: { score: 96, pass: true, at: ago(10), questions: 10 }, round2: { score: 86, pass: true, at: ago(7), cases: '14/16', plagiarism: 'clear' }, client: { state: 'pending', at: ago(1) } },
    links: { scorecard_id: 13 }, assigned: ['km'] }),
  cand({ name: 'Arjun Mehta', job_id: 1, email: 'arjun.m@mail.com', phone: '+91 98200 45678', location: 'Mumbai', experience: 5, notice_days: 0, expected_ctc: LPA(26), source: 'Naukri', applied_at: ago(18),
    skills: ['React', 'TypeScript', 'Redux', 'REST APIs', 'GraphQL', 'Node.js'], projects: 3, status: 'offer_accepted', updated_at: ago(0, 2),
    evidence: ['“Built a GraphQL gateway in front of 6 REST services for a payments app.”'],
    stage: { aptitude: { score: 81, integrity: 100, at: ago(14), minutes: 33 }, round1: { score: 90, pass: true, at: ago(11), questions: 10 }, round2: { score: 88, pass: true, at: ago(8), cases: '15/16', plagiarism: 'clear' }, client: { state: 'approved', at: ago(3) }, hr: { decision: 'selected', at: ago(2) } },
    offer: { ctc: LPA(26), joining: new Date(now() + 18 * DAY).toISOString(), sent_at: ago(1), accepted_at: ago(0, 2) },
    links: { attempt_id: 28, scorecard_id: 12 }, assigned: ['km', 'nk'] }),
  cand({ name: 'Kavya Raman', job_id: 6, email: 'kavya.r@mail.com', phone: '+91 99620 11223', experience: 3, notice_days: 45, expected_ctc: LPA(10), source: 'Career page', applied_at: ago(1, 3),
    skills: ['SQL', 'Excel', 'Tableau'], projects: 1, qualification_fit: 0.5, other_fit: 0.4, status: 'recruiter_review', updated_at: ago(1), evidence: ['“Built weekly sales dashboards in Tableau for 3 regional managers.”'] }),
  cand({ name: 'Rahul Verma', job_id: 7, email: 'rahul.v@mail.com', phone: '+91 97100 33445', location: 'Pune', experience: 4, source: 'Referral', applied_at: ago(6),
    skills: ['React', 'Node.js', 'PostgreSQL', 'TypeScript'], projects: 3, status: 'integrity_review', updated_at: ago(1),
    stage: { aptitude: { score: 72, integrity: 50, at: ago(2), minutes: 22, note: 'Frozen at violation 3 · waiting for recruiter review' } }, links: { attempt_id: 31 } }),
  cand({ name: 'Sneha Iyer', job_id: 1, email: 'sneha.i@mail.com', phone: '+91 98410 55667', experience: 4, source: 'WhatsApp', applied_at: ago(12),
    skills: ['React', 'JavaScript', 'CSS', 'REST APIs'], projects: 2, status: 'rejected', reject_reason: 'Round 1 score below 60% (AI interview scorecard).', updated_at: ago(2),
    stage: { aptitude: { score: 64, integrity: 96, at: ago(8), minutes: 41 }, round1: { score: 48, pass: false, at: ago(3), questions: 9 } }, links: { scorecard_id: 11 }, assigned: ['km'] }),
  cand({ name: 'Anita Kumar', job_id: 6, email: 'anita.k@mail.com', phone: '+91 90030 77889', location: 'Bengaluru', experience: 3.5, notice_days: 0, expected_ctc: LPA(11), source: 'LinkedIn', applied_at: ago(15),
    skills: ['SQL', 'Excel', 'Python', 'Statistics', 'Dashboards'], projects: 3, status: 'hr_interview', updated_at: ago(2),
    stage: { aptitude: { score: 77, integrity: 100, at: ago(12), minutes: 36 }, round1: { score: 74, pass: true, at: ago(9), questions: 9 }, client: { state: 'approved', at: ago(4) } }, assigned: ['nk'] }),
  cand({ name: 'Mohammed Javed', job_id: 1, email: 'mohammed.j@mail.com', phone: '+91 98860 99001', location: 'Chennai', experience: 6, source: 'Indeed', applied_at: ago(9),
    skills: ['React', 'TypeScript', 'WebSockets', 'REST APIs'], projects: 2, status: 'round1_scheduled', updated_at: ago(3),
    stage: { aptitude: { score: 69, integrity: 100, at: ago(5), minutes: 40 } }, links: { r1_token: 'r1-javed' }, assigned: ['km'] }),
  cand({ name: 'Divya Prakash', job_id: 8, email: 'divya.p@mail.com', phone: '+91 97890 22334', experience: 2, notice_days: 15, expected_ctc: LPA(8), source: 'Bulk upload', applied_at: ago(3),
    skills: ['Python', 'Pandas', 'Git'], projects: 0, qualification_fit: 0.4, other_fit: 0.3, status: 'not_qualified', updated_at: ago(3), evidence: ['“Automated monthly Excel reports with Python and Pandas (2023–2025).”'] }),
  cand({ name: 'Ravi Shankar', job_id: 9, email: 'ravi.s@mail.com', phone: '+91 99400 44556', location: 'Hyderabad', experience: 7, source: 'Naukri', applied_at: ago(21),
    skills: ['Java', 'Spring Boot', 'Microservices', 'MySQL', 'Kafka'], projects: 3, status: 'offer_sent', updated_at: ago(5), offer: { ctc: LPA(22), joining: new Date(now() + 30 * DAY).toISOString(), sent_at: ago(5) },
    stage: { aptitude: { score: 84, integrity: 100, at: ago(18), minutes: 35 }, round1: { score: 80, pass: true, at: ago(15), questions: 11 }, round2: { score: 82, pass: true, at: ago(12), cases: '13/15', plagiarism: 'clear' }, client: { state: 'approved', at: ago(9) }, hr: { decision: 'selected', at: ago(6) } } }),
  cand({ name: 'Neha Bansal', job_id: 1, email: 'neha.b@mail.com', phone: '+91 98100 66778', location: 'Delhi', experience: 5.5, source: 'Career page', applied_at: ago(10),
    skills: ['React 18', 'Tailwind CSS', 'TypeScript', 'REST APIs'], projects: 3, status: 'round1_scheduled', updated_at: ago(2),
    stage: { aptitude: { score: 76, integrity: 100, at: ago(6), minutes: 39 } }, links: { r1_token: 'r1-neha' }, assigned: ['ar'] }),
  cand({ name: 'Vikram Nair', job_id: 1, email: 'vikram.n@mail.com', phone: '+91 94470 11122', location: 'Kochi', experience: 7, notice_days: 60, expected_ctc: LPA(30), source: 'LinkedIn', applied_at: ago(17),
    skills: ['React 18', 'TypeScript', 'Redux', 'GraphQL', 'REST APIs'], projects: 3, status: 'round2_passed', updated_at: ago(1),
    stage: { aptitude: { score: 70, integrity: 100, at: ago(14), minutes: 44 }, round1: { score: 81, pass: true, at: ago(10), questions: 12 }, round2: { score: 72, pass: true, at: ago(5), cases: '12/16', plagiarism: 'clear' } } }),
  cand({ name: 'Tarun Gupta', job_id: 7, email: 'tarun.g@mail.com', phone: '+91 98450 23456', location: 'Bengaluru', experience: 5, source: 'LinkedIn', applied_at: ago(45),
    skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Docker'], projects: 3, status: 'on_hold', updated_at: ago(30), talent_pool: { tag: 'Silver medalist', at: ago(30) },
    stage: { aptitude: { score: 79, integrity: 100, at: ago(40), minutes: 37 }, round1: { score: 76, pass: true, at: ago(37), questions: 10 } } }),
  cand({ name: 'Sameer Khan', job_id: 1, email: 'sameer.k@mail.com', phone: '+91 99000 31313', experience: 5, source: 'Career page', applied_at: ago(7),
    skills: ['React 18', 'Redux', 'REST APIs', 'Tailwind CSS'], projects: 2, status: 'integrity_review', updated_at: ago(1),
    stage: { aptitude: { score: 66, integrity: 95, at: ago(1), minutes: 38, note: 'Only “looking away” flags · waiting for review' } }, links: { attempt_id: 30 } }),
  cand({ name: 'Kavya Iyer', job_id: 1, email: 'kavya.i@mail.com', phone: '+91 98940 21212', experience: 5, source: 'Naukri', applied_at: ago(8),
    skills: ['React', 'Redux', 'JavaScript'], projects: 2, status: 'rejected', reject_reason: 'Aptitude score 44% – not above the 50% pass mark.', updated_at: ago(2),
    stage: { aptitude: { score: 44, integrity: 100, at: ago(2), minutes: 45 } }, links: { attempt_id: 29 } }),
  cand({ name: 'Ravi Nair', job_id: 1, email: 'ravi.n@mail.com', phone: '+91 97400 55443', experience: 5, source: 'LinkedIn', applied_at: ago(5),
    skills: ['React 18', 'TypeScript', 'REST APIs', 'Redux'], projects: 2, status: 'aptitude_invited', updated_at: ago(2), links: { test_token: 'demo-2' } }),
  cand({ name: 'Anil Kumar', job_id: 1, email: 'anil.k@mail.com', phone: '+91 96000 77665', experience: 6, source: 'Referral', applied_at: ago(5),
    skills: ['React 18', 'Tailwind CSS', 'REST APIs'], projects: 2, status: 'aptitude_invited', updated_at: ago(2), links: { test_token: 'demo-terminate' } }),
  cand({ name: 'Divya Menon', job_id: 1, email: 'divya.m@mail.com', phone: '+91 95000 44332', experience: 5, source: 'Career page', applied_at: ago(9),
    skills: ['React 18', 'TypeScript', 'Redux', 'REST APIs'], projects: 2, status: 'aptitude_passed', updated_at: ago(1),
    stage: { aptitude: { score: 74, integrity: 100, at: ago(2), minutes: 41 } }, links: { r1_token: 'r1-divya' } }),
  cand({ name: 'Karan Shah', job_id: 7, email: 'karan.s@mail.com', phone: '+91 93800 11223', location: 'Pune', experience: 4, source: 'Naukri', applied_at: ago(12),
    skills: ['React', 'Node.js', 'PostgreSQL'], projects: 2, status: 'round1_scheduled', updated_at: ago(2),
    stage: { aptitude: { score: 68, integrity: 100, at: ago(7), minutes: 42 } }, links: { r1_token: 'r1-missed' }, note: 'Missed Round 1 · one more slot offered', assigned: ['ar'] }),
  cand({ name: 'Farhan Ali', job_id: 7, email: 'farhan.a@mail.com', phone: '+91 93820 99887', location: 'Pune', experience: 3.5, source: 'Career page', applied_at: ago(14),
    skills: ['React', 'Node.js', 'TypeScript'], projects: 2, status: 'no_show', updated_at: ago(3),
    stage: { aptitude: { score: 62, integrity: 100, at: ago(9), minutes: 44 } }, links: { r1_token: 'r1-noshow' } }),
  cand({ name: 'Meera Nair', job_id: 1, email: 'meera.n@mail.com', phone: '+91 94440 66554', experience: 6, source: 'Referral', applied_at: ago(20),
    skills: ['React 18', 'TypeScript', 'Redux', 'REST APIs', 'Tailwind CSS'], projects: 3, status: 'client_approved', updated_at: ago(1),
    stage: { aptitude: { score: 78, integrity: 100, at: ago(16), minutes: 34 }, round1: { score: 79, pass: true, at: ago(13), questions: 10 }, round2: { score: 81, pass: true, at: ago(9), cases: '14/16', plagiarism: 'clear' }, client: { state: 'approved', at: ago(1) } } }),
  cand({ name: 'Vikram Rao', job_id: 8, email: 'vikram.r@mail.com', phone: '+91 99620 70707', experience: 4, source: 'Naukri', applied_at: ago(100),
    skills: ['Python', 'Django', 'REST APIs', 'PostgreSQL', 'Docker', 'Celery'], projects: 3, status: 'on_hold', updated_at: ago(90), talent_pool: { tag: 'Strong backend · re-contact in Q1', at: ago(90) },
    stage: { aptitude: { score: 71, integrity: 100, at: ago(97), minutes: 30 }, round1: { score: 80, pass: true, at: ago(95), questions: 8 } }, links: { scorecard_id: 14 }, assigned: ['ar'] }),
  cand({ name: 'Rohit Malhotra', applicant_no: 1121, job_id: 9, email: 'rohit.m@mail.com', phone: '+91 90000 11121', location: 'Hyderabad', experience: 7, source: 'Naukri', applied_at: ago(3),
    skills: ['Java', 'Spring Boot', 'MySQL', 'Microservices'], projects: 2, status: 'screened', updated_at: ago(3),
    fake: { state: 'open', at: ago(3), flags: [
      { kind: 'copied', title: '91% same text as another CV', detail: 'Matches the CV of applicant #0872 for Java Developer, received 12 Nov.' },
      { kind: 'overlap', title: 'Overlapping jobs', detail: 'Infosys (Jan 2021 – Mar 2023) and Wipro (Jun 2022 – Dec 2023) overlap by 9 months.' },
      { kind: 'date', title: 'Impossible date', detail: 'B.Tech completed in 2019, first job listed from 2016 as Senior Engineer.' }],
    extract: { experience: ['Senior Engineer · Infosys · Jan 2021 – Mar 2023', 'Software Engineer · Wipro · Jun 2022 – Dec 2023', 'Senior Engineer · TCS · 2016 – 2019'], education: ['B.Tech, Computer Science · 2015 – 2019'] } } }),
  cand({ name: 'Suresh Babu', applicant_no: 872, job_id: 9, email: 'suresh.b@mail.com', phone: '+91 90000 10872', location: 'Hyderabad', experience: 6, source: 'Naukri', applied_at: ago(22),
    skills: ['Java', 'Spring Boot', 'Microservices', 'MySQL'], projects: 3, status: 'shortlisted', updated_at: ago(5) }),
  cand({ name: 'Pooja Reddy', job_id: 2, email: 'pooja.r@mail.com', phone: '+91 91000 22113', location: 'Bengaluru', experience: 4, source: 'Career page', applied_at: ago(2),
    skills: ['Python', 'Django', 'PostgreSQL'], projects: 1, status: 'screened', updated_at: ago(2),
    fake: { state: 'open', at: ago(2), flags: [{ kind: 'overlap', title: 'Overlapping jobs', detail: 'Freshworks (Feb 2022 – Jan 2024) and Zoho (Aug 2023 – Nov 2024) overlap by 5 months.' }],
      extract: { experience: ['Backend Developer · Freshworks · Feb 2022 – Jan 2024', 'Software Engineer · Zoho · Aug 2023 – Nov 2024'], education: ['B.E., Information Technology · 2016 – 2020'] } } }),
  cand({ name: 'Imran Sheikh', job_id: 7, email: 'imran.s@mail.com', phone: '+91 92000 31131', location: 'Pune', experience: 3, source: 'Career page', applied_at: ago(2),
    skills: ['React', 'Node.js'], projects: 1, qualification_fit: 0.5, other_fit: 0.4, status: 'recruiter_review', updated_at: ago(2) }),
  cand({ name: 'Lata Krishnan', job_id: 7, email: 'lata.k@mail.com', phone: '+91 92000 31135', location: 'Nagpur', experience: 1.5, source: 'Bulk upload', applied_at: ago(2),
    skills: ['HTML', 'CSS', 'JavaScript'], projects: 0, status: 'not_qualified', updated_at: ago(2) }),
  cand({ name: 'Harsh Vardhan', job_id: 7, email: 'harsh.v@mail.com', phone: '+91 92000 31139', location: 'Pune', experience: 4, source: 'LinkedIn', applied_at: ago(3),
    skills: ['React', 'Node.js', 'PostgreSQL', 'TypeScript'], projects: 2, status: 'shortlisted', updated_at: ago(3) }),
  cand({ name: 'Nikhil Joshi', job_id: 7, email: 'nikhil.j@mail.com', phone: '+91 98450 77001', location: 'Pune', experience: 5, source: 'Naukri', applied_at: ago(6),
    skills: ['React', 'Node.js', 'PostgreSQL', 'TypeScript', 'Docker'], projects: 3, status: 'aptitude_invited', updated_at: ago(3), links: { test_token: 't-nikhil' } }),
  cand({ name: 'Swati Kulkarni', job_id: 2, email: 'swati.k@mail.com', phone: '+91 98450 77002', location: 'Bengaluru', experience: 4, source: 'Career page', applied_at: ago(4),
    skills: ['Python', 'Django', 'REST APIs', 'Docker'], projects: 2, status: 'shortlisted', updated_at: ago(4) }),
  cand({ name: 'Deepak Rawat', job_id: 2, email: 'deepak.r@mail.com', phone: '+91 98450 77003', location: 'Delhi', experience: 3, source: 'WhatsApp', applied_at: ago(3),
    skills: ['Python', 'Flask', 'MySQL'], projects: 1, status: 'recruiter_review', updated_at: ago(3) }),
  cand({ name: 'Rakesh Pillai', job_id: 2, email: 'rakesh.p@mail.com', phone: '+91 98450 77004', experience: 6, source: 'Referral', applied_at: ago(11),
    skills: ['Python', 'Django', 'PostgreSQL', 'REST APIs'], projects: 3, status: 'withdrawn', reject_reason: 'Candidate accepted another offer.', updated_at: ago(6) }),
  cand({ name: 'Gaurav Sinha', job_id: 4, email: 'gaurav.s@mail.com', phone: '+91 98450 77005', location: 'Bengaluru', experience: 4, source: 'Naukri', applied_at: ago(9),
    skills: ['Playwright', 'Java', 'API testing', 'CI/CD'], projects: 2, status: 'shortlisted', updated_at: ago(5) }),
  cand({ name: 'Fatima Begum', job_id: 4, email: 'fatima.b@mail.com', phone: '+91 98450 77006', location: 'Mysuru', experience: 3, source: 'Career page', applied_at: ago(8),
    skills: ['Selenium', 'Java', 'API testing'], projects: 2, status: 'shortlisted', updated_at: ago(6) }),
  cand({ name: 'Manish Tiwari', job_id: 6, email: 'manish.t@mail.com', phone: '+91 98450 77007', experience: 2.5, source: 'Indeed', applied_at: ago(5),
    skills: ['SQL', 'Excel', 'Python'], projects: 2, status: 'shortlisted', updated_at: ago(4) }),
  cand({ name: 'Sunita Rao', job_id: 10, email: 'sunita.r@mail.com', phone: '+91 98450 77008', location: 'Bengaluru', experience: 4, source: 'LinkedIn', applied_at: ago(58),
    skills: ['Figma', 'User research', 'Prototyping', 'Design systems'], projects: 3, status: 'joined', updated_at: ago(20),
    stage: { aptitude: { score: 75, integrity: 100, at: ago(54), minutes: 40 }, round1: { score: 77, pass: true, at: ago(50), questions: 9 }, hr: { decision: 'selected', at: ago(40) } } }),
  cand({ name: 'Aisha Khan', job_id: 1, email: 'aisha.k@mail.com', phone: '+91 98450 77009', location: 'Bengaluru', experience: 5, source: 'LinkedIn', applied_at: ago(2),
    skills: ['React 18', 'TypeScript', 'Redux', 'REST APIs', 'Tailwind CSS'], projects: 2, status: 'aptitude_invited', updated_at: ago(1), links: { test_token: 'demo-token' } }),
  cand({ name: 'Varun Reddy', job_id: 1, email: 'varun.r@mail.com', phone: '+91 98450 77010', location: 'Hyderabad', experience: 5, source: 'Naukri', applied_at: ago(2),
    skills: ['React', 'TypeScript', 'REST APIs'], projects: 3, status: 'shortlisted', updated_at: ago(1) }),
  cand({ name: 'Pranav Shetty', job_id: 1, email: 'pranav.s@mail.com', phone: '+91 98450 77011', location: 'Mangaluru', experience: 3, source: 'Career page', applied_at: ago(1),
    skills: ['React', 'JavaScript', 'CSS'], projects: 2, status: 'recruiter_review', updated_at: ago(1) }),
  // M6 (Round 2) demo: one invited, one waiting for a plagiarism review, one below the pass mark
  cand({ name: 'Asha Thomas', job_id: 1, email: 'asha.t@mail.com', phone: '+91 98450 77012', location: 'Chennai', experience: 5.5, source: 'Career page', applied_at: ago(15),
    skills: ['React 18', 'TypeScript', 'Redux', 'REST APIs', 'Jest'], projects: 3, status: 'round1_passed', updated_at: ago(0, 5),
    stage: { aptitude: { score: 79, integrity: 100, at: ago(9), minutes: 37 }, round1: { score: 84, pass: true, at: ago(1), questions: 10 } }, links: { r2_token: 'r2-asha' }, assigned: ['km'] }),
  cand({ name: 'Rohan Kapoor', job_id: 7, email: 'rohan.k@mail.com', phone: '+91 98450 77013', location: 'Pune', experience: 4.5, source: 'Naukri', applied_at: ago(16),
    skills: ['React', 'Node.js', 'PostgreSQL', 'TypeScript'], projects: 2, status: 'round1_passed', updated_at: ago(0, 3),
    stage: { aptitude: { score: 73, integrity: 100, at: ago(10), minutes: 40 }, round1: { score: 77, pass: true, at: ago(4), questions: 11 } }, links: { r2_id: 502 }, assigned: ['ar'] }),
  cand({ name: 'Lakshmi Pillai', job_id: 8, email: 'lakshmi.p@mail.com', phone: '+91 98450 77014', experience: 4, source: 'LinkedIn', applied_at: ago(19),
    skills: ['Python', 'Django', 'Pandas', 'REST APIs'], projects: 2, status: 'rejected', reject_reason: 'Round 2 score 46% – below the 60% pass mark.', updated_at: ago(2),
    stage: { aptitude: { score: 68, integrity: 100, at: ago(12), minutes: 43 }, round1: { score: 66, pass: true, at: ago(7), questions: 9 }, round2: { score: 46, pass: false, at: ago(2), cases: '5/12', plagiarism: 'clear' } }, links: { r2_id: 503 } }),
  // Candidate portal demo: an HR interview to join or move, and an offer that has expired
  cand({ name: 'Nandini Das', job_id: 8, email: 'nandini.d@mail.com', phone: '+91 98450 77015', experience: 4, source: 'Career page', applied_at: ago(20),
    skills: ['Python', 'Django', 'PostgreSQL', 'REST APIs'], projects: 3, status: 'hr_interview', updated_at: ago(1),
    stage: { aptitude: { score: 77, integrity: 100, at: ago(15), minutes: 36 }, round1: { score: 79, pass: true, at: ago(10), questions: 10 }, round2: { score: 81, pass: true, at: ago(4), cases: '10/12', plagiarism: 'clear' } } }),
  cand({ name: 'Ritu Saxena', job_id: 8, email: 'ritu.s@mail.com', phone: '+91 98450 77016', experience: 5, source: 'LinkedIn', applied_at: ago(40),
    skills: ['Python', 'Django', 'REST APIs'], projects: 2, status: 'offer_sent', updated_at: ago(9), offer: { ctc: LPA(15), joining: new Date(now() + 12 * DAY).toISOString(), sent_at: ago(9) },
    stage: { aptitude: { score: 71, integrity: 100, at: ago(34), minutes: 40 }, round1: { score: 74, pass: true, at: ago(28), questions: 9 }, round2: { score: 76, pass: true, at: ago(20), cases: '9/12', plagiarism: 'clear' }, hr: { decision: 'selected', at: ago(11) } } }),
];
// Another company's data, to prove nobody at Zenith Tech can see it (linked by company, not by a fixed job id)
candidates.push({ ...cand({ name: 'Hidden Person', job_id: jobs.find((j) => j.company_id === 2).id, skills: ['Excel'], experience: 2, status: 'shortlisted' }), company_id: 2 });

// M7 fictional offer-preparation candidates. Append after existing seeds to preserve IDs.
[
  { name: 'Meera Krishnan', job_id: 1, experience: 6, expected_ctc: LPA(25), skills: ['React 18', 'TypeScript', 'Redux', 'REST APIs'] },
  { name: 'Aditya Menon', job_id: 7, experience: 4, expected_ctc: LPA(16), skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL'] },
  { name: 'Divya Narayanan', job_id: 8, experience: 5, expected_ctc: LPA(18), skills: ['Python', 'Django', 'PostgreSQL', 'REST APIs'] },
].forEach((sample) => {
  candidates.push(cand({
    ...sample,
    status: 'selected',
    source: 'Referral',
    projects: 3,
    updated_at: ago(0, 1),
    stage: {
      client: { state: 'approved', at: ago(3) },
      hr: { decision: 'selected', at: ago(1), ratings: [4, 5, 4], notes: 'Strong technical and communication skills.', reason: 'Suitable for the role.' },
    },
  }));
});

// Demo-only pipeline records for every job, including unpublished jobs.
// Keep existing IDs and M7 stage lists intact by using offer_sent for final counts.
jobs.filter((j) => j.company_id === COMPANY_ID).forEach((j) => {
  const stages = ['applied', 'applied', 'screened', 'shortlisted', 'shortlisted', 'round1_passed', 'offer_sent', 'offer_sent'];
  stages.forEach((status, index) => {
    candidates.push(cand({
      name: `Demo Applicant ${j.id}-${index + 1}`,
      email: `demo.jobs.${j.id}.${index + 1}@example.com`,
      job_id: j.id,
      experience: j.exp_min + 1,
      skills: [...j.skills],
      expected_ctc: j.salary_min,
      status,
      source: 'Career page',
    }));
  });
});

// Screening result for each seeded candidate is worked out from the CV facts above (no score without a reason)
candidates.forEach((c) => { const j = jobs.find((x) => x.id === c.job_id); c.match = screen(c, j); });
export const candById = (id) => candidates.find((c) => c.id === Number(id) && c.company_id === COMPANY_ID);
export const candByName = (name) => candidates.find((c) => c.company_id === COMPANY_ID && c.name === name);

// ---------- audit log (rule 6.5) ----------
export const audit = [];
let auditSeq = 0;
export function log(by, action, target, extra = {}) {
  auditSeq += 1;
  const e = { id: auditSeq, at: extra.at || new Date().toISOString(), by, action, target, ...extra };
  audit.unshift(e);
  return e;
}
[
  ['System', 'recordings.delete', '14 recordings older than 90 days', { at: ago(1, 20), detail: '/jobs/recording-cleanup' }],
  ['Rohan Desai', 'role_permissions.update', 'Interviewer permissions', { at: ago(1, 6), detail: 'Recordings: read assigned only' }],
  ['Kiran Rao', 'jobs.create', 'DevOps Engineer', { at: ago(3) }],
  ['Kiran Rao', 'jobs.submit', 'AI/ML Engineer', { at: ago(4) }],
  ['Nisha Kapoor', 'jobs.send_back', 'DevOps Engineer', { at: ago(2), reason: 'Add the on-call expectation and the salary band the client approved.' }],
  ['Aditi Rao', 'recordings.read', 'Proctoring clip · Rahul Verma', { at: ago(0, 3) }],
  ['Kiran Rao', 'screening.override', 'Tarun Gupta · 52% → Shortlisted', { at: ago(0, 5), reason: 'Strong open-source work on GitHub that the CV did not list.' }],
  ['Nisha Kapoor', 'proctoring.review', 'Priya Sharma · Valid', { at: ago(12), reason: 'Glanced at the keyboard only; no help given.' }],
  ['Nisha Kapoor', 'offers.approve', 'Arjun Mehta (demo)', { at: ago(0, 1) }],
  ['Rohan Desai', 'users.invite', 'Manoj Singh (Recruiter)', { at: ago(0, 4), detail: 'One-time setup code · valid 24 h' }],
  ['Lakshmi Narayan', 'jobs.approve', 'Java Developer', { at: ago(19) }],
  ['Divya Nair', 'candidates.bulk_upload', 'Python Developer · 24 CVs', { at: ago(3) }],
  ['Farah Zaidi', 'reports.export', 'Hiring funnel · PDF', { at: ago(5) }],
  ['Rohan Desai', 'settings.update', 'Company defaults · recording retention 90 days', { at: ago(25) }],
  ['Rohan Desai', 'users.deactivate', 'Vikas Menon (Interviewer)', { at: ago(9) }],
  ['Karthik M', 'recordings.read', 'AI interview · Arjun Mehta', { at: ago(6) }],
].forEach(([by, action, target, extra]) => log(by, action, target, extra));
audit.sort((a, b) => b.at.localeCompare(a.at));

// ---------- notifications (in-app bell) ----------
export const notifications = [];
let noteSeq = 0;
export function notify(kind, title, text, link, extra = {}) {
  noteSeq += 1;
  notifications.unshift({ id: noteSeq, kind, title, text, link, at: extra.at || new Date().toISOString(), read: false, roles: extra.roles || null });
}
[
  ['ai', 'AI screening done', '24 CVs scored for Python Developer · 3 need your review', '/candidates?status=recruiter_review', { at: ago(0, 0.05) }],
  ['flag', 'Integrity flag', 'Rahul Verma froze at violation 3', '/proctoring/review/31', { at: ago(0, 0.3), roles: ['admin', 'hr_manager', 'recruiter'] }],
  ['ok', 'Client approved', 'Nova Bank approved Meera Nair for the HR interview', '/candidates/1020', { at: ago(0, 1) }],
  ['offer', 'Offer accepted', 'Arjun Mehta accepted with passkey (demo)', '/candidates/1002', { at: ago(0, 2) }],
  ['clock', 'Offer expiring', 'Ravi Shankar · 2 days left · reminder went out on day 5', '/candidates/1009', { at: ago(0, 3) }],
  ['r1', 'Interview booked', 'Round 1 · Mohammed Javed picked a slot', '/interviews', { at: ago(0, 5) }],
  ['up', 'Document re-uploaded', 'Relieving letter · Sunita Rao', '/candidates/1034', { at: ago(0, 6) }],
  ['flag', 'Fake CV check', '2 possible fake or copied CVs wait for review', '/candidates/fake-cv', { at: ago(0, 8), roles: ['admin', 'hr_manager', 'recruiter'] }],
  ['job', 'Job waiting for approval', 'AI/ML Engineer · created by Kiran Rao', '/jobs/3/approve', { at: ago(0, 20), roles: ['admin', 'hr_manager'] }],
  ['job', 'Job sent back', 'DevOps Engineer · comment from Nisha Kapoor', '/jobs/11/edit', { at: ago(2), roles: ['recruiter', 'admin', 'hr_manager'] }],
  ['r1', 'No-show', 'Farhan Ali missed Round 1 and the extra slot', '/candidates/1019', { at: ago(3) }],
  ['ai', 'Round 1 scorecard ready', 'Arjun Mehta · 90% Pass', '/interviews/scorecards/12', { at: ago(4) }],
].forEach(([k, t, x, l, e]) => notify(k, t, x, l, e));
notifications.sort((a, b) => b.at.localeCompare(a.at));
notifications.slice(7).forEach((n) => { n.read = true; });

// ---------- events from M2 / M4 / M5 (keep the candidate status in step with every module) ----------
export const hooks = { createTestInvite: null, createRound2Invite: null }; // set by the M4 / M6 mocks
export function setStatus(c, status, by = 'System', reason) {
  if (!c || c.status === status) return;
  c.history.push({ from: c.status, to: status, by, at: new Date().toISOString(), reason });
  c.status = status; c.updated_at = new Date().toISOString();
}
const byRef = (ref) => (typeof ref === 'number' ? candById(ref) : candByName(ref)); // application id, or the name in seeded data
const findCand = (who) => (who?.candidate_id ? candById(who.candidate_id) : candByName(who?.name));
export const events = {
  // M4: test submitted or reviewed
  aptitude(a) {
    const c = findCand({ candidate_id: a.candidate_id, name: a.candidate?.name });
    if (!c) return;
    c.stage.aptitude = { score: a.score_pct, integrity: a.integrity, at: a.started_at, minutes: Math.round((a.time_taken_sec || 0) / 60), note: a.review ? `Reviewed: ${a.review.decision}` : a.violations?.length ? `${a.violations.length} flag(s)` : 'No flags' };
    c.links.attempt_id = a.id;
    const flagged = a.violations?.length && !a.review;
    if (a.review?.decision === 'malpractice') { setStatus(c, 'rejected', a.review.by, `Malpractice: ${a.review.reason}`); c.reject_reason = `Integrity review: malpractice. ${a.review.reason}`; return; }
    if (flagged || a.status === 'frozen' || a.status === 'terminated') { setStatus(c, 'integrity_review', 'System'); return; }
    if (a.score_pct > a.pass_mark) setStatus(c, 'aptitude_passed', 'System');
    else { setStatus(c, 'rejected', 'System', `Aptitude ${a.score_pct}% – not above the ${a.pass_mark}% pass mark.`); c.reject_reason = `Aptitude score ${a.score_pct}% – not above the ${a.pass_mark}% pass mark.`; }
  },
  round1Invite(ref, token) { const c = byRef(ref); if (c) { c.links.r1_token = token; } },
  round1Booked(ref) { const c = byRef(ref); if (c && ['aptitude_passed', 'round1_scheduled'].includes(c.status)) setStatus(c, 'round1_scheduled'); },
  hrBooked(c) { if (['client_approved', 'round2_passed'].includes(c.status)) setStatus(c, 'hr_interview'); },
  // M6: Round 2 evaluated (or reviewed). 60 % and above passes; a plagiarism flag waits for a person.
  round2Result(s) {
    const c = candById(s.candidate_id); if (!c) return;
    const cases = s.tasks.reduce((a, t) => [a[0] + (t.cases_passed || 0), a[1] + (t.cases_total || 0)], [0, 0]);
    c.stage.round2 = { score: s.total, pass: s.result === 'pass', at: s.finished_at, cases: cases[1] ? `${cases[0]}/${cases[1]}` : '—', plagiarism: s.plagiarism.state === 'flagged' ? (s.review ? `reviewed: ${s.review.decision}` : 'flagged') : 'clear' };
    c.links.r2_id = s.id;
    if (s.status === 'review') return; // nobody moves on or is rejected before the review
    if (s.review?.decision === 'copied') { setStatus(c, 'rejected', s.review.by, `Round 2 copied code: ${s.review.reason}`); c.reject_reason = `Round 2: copied code confirmed by ${s.review.by}. ${s.review.reason}`; return; }
    if (s.result === 'pass') setStatus(c, 'round2_passed');
    else { setStatus(c, 'rejected', 'System', `Round 2 ${s.total}% – below the ${s.pass_mark}% pass mark.`); c.reject_reason = `Round 2 score ${s.total}% – below the ${s.pass_mark}% pass mark.`; }
  },
  round1NoShow(name) { const c = candByName(name); if (c) setStatus(c, 'no_show'); },
  round1Result(ref, sc) {
    const c = byRef(ref); if (!c) return;
    c.stage.round1 = { score: sc.total, pass: sc.result === 'pass', at: sc.started_at, questions: sc.questions.length };
    c.links.scorecard_id = sc.id;
    if (sc.result === 'pass') { setStatus(c, 'round1_passed'); if (jobById(c.job_id)?.rounds.round2.on) hooks.createRound2Invite?.(c); }
    else { setStatus(c, 'rejected', 'System', `Round 1 ${sc.total}% – below the 60% pass mark.`); c.reject_reason = `Round 1 score ${sc.total}% – below the 60% pass mark (AI interview scorecard).`; }
  },
};
