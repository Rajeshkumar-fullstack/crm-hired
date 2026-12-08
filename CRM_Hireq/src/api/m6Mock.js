// M6 fictional mock backend (VITE_USE_MOCK=true): Round 2 coding and practical tests.
// It follows the rules the Django + Judge0 backend must follow (6.3), so the flow can be tried end to end:
//   · assessment library by role; a job's Round 2 uses the assessment for its role
//   · "Run" checks the sample tests only; hidden tests run when the candidate finishes
//   · 60 % and above → Pass; a plagiarism match (code compared with other candidates') waits for a person
//   · copy-paste and tab switches are logged; the AI evaluation is a recommendation, never the decision
// IMPORTANT: this mock never runs candidate code. Its "demo judge" looks for the idea of the fix in the code
// and returns sample outputs, and every result says judge: 'demo'. The real backend runs Judge0.
import { candById, candidates, events, hooks, jobs as allJobs, log, notify, rolePermissions } from './store';
import { ROLE_NAME } from '../shared/permissions';
import { PASS_MARK, ZIP_MAX_MB } from '../modules/m6/constants';

const DAY = 86400000;
const iso = (t = Date.now()) => new Date(t).toISOString();
const ago = (d, h = 0) => iso(Date.now() - d * DAY - h * 3600000);

// ---------- task bank ----------
const T = {
  count_by_status: {
    kind: 'coding', title: 'Count orders by status', langs: ['javascript', 'python'],
    statement: ['You get a list of orders. Each order has an id and a status (for example "paid", "failed", "refunded").',
      'Return an object (a dictionary in Python) with the number of orders for each status. A status that never appears must not be in the result.'],
    signature: { javascript: 'countByStatus(orders)', python: 'count_by_status(orders)' },
    starter: {
      javascript: 'function countByStatus(orders) {\n  // Write your code here\n}\n\nmodule.exports = countByStatus;\n',
      python: 'def count_by_status(orders):\n    # Write your code here\n    pass\n',
    },
    tests: [
      { name: 'Sample 1', input: '[{"id":1,"status":"paid"},{"id":2,"status":"paid"},{"id":3,"status":"failed"}]', expected: '{"paid":2,"failed":1}', wrong: '{"paid":1,"failed":1}' },
      { name: 'Empty list', input: '[]', expected: '{}', easy: true },
    ],
    hidden: { total: 4, easy: 1 },
    markers: [/\+\+|\+=\s*1|\|\|\s*0|\?\?\s*0|\.get\(|getOrDefault|Counter/],
  },
  fix_pagination: {
    kind: 'debugging', title: 'Fix the pagination bug', langs: ['javascript', 'python'],
    statement: ['Bug report from a recruiter: "Page 1 of the candidate list shows people 11–20, and the last page is always empty."',
      'Find the bug in paginate() and fix it. Pages start at 1. Change as little code as you can.'],
    signature: { javascript: 'paginate(items, page, size)', python: 'paginate(items, page, size)' },
    starter: {
      javascript: '// Pages start at 1\nfunction paginate(items, page, size) {\n  const start = page * size;\n  return items.slice(start, start + size);\n}\n\nmodule.exports = paginate;\n',
      python: '# Pages start at 1\ndef paginate(items, page, size):\n    start = page * size\n    return items[start:start + size]\n',
    },
    tests: [
      { name: 'Page 1 of 25', input: 'items = 1…25, page = 1, size = 10', expected: '[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]', wrong: '[11, 12, 13, 14, 15, 16, 17, 18, 19, 20]' },
      { name: 'Last page', input: 'items = 1…25, page = 3, size = 10', expected: '[21, 22, 23, 24, 25]', wrong: '[]' },
    ],
    hidden: { total: 3, easy: 1 },
    markers: [/\(\s*page\s*-\s*1\s*\)\s*\*\s*size|size\s*\*\s*\(\s*page\s*-\s*1\s*\)/],
  },
  rate_limiter: {
    kind: 'realtime', title: 'Rate-limit the jobs API', langs: ['javascript', 'python', 'java'],
    statement: ['Live problem: bots are hitting our public jobs API in bursts and the career page slows down for real candidates.',
      'Write allow(userId, timeMs). It returns true if the request may go through. Each user may make at most 5 requests in any 10-second window (10 000 ms). Requests arrive in time order. Keep memory small: old timestamps must be dropped.'],
    signature: { javascript: 'createLimiter() → allow(userId, timeMs)', python: 'Limiter().allow(user_id, time_ms)', java: 'new Limiter().allow(userId, timeMs)' },
    starter: {
      javascript: 'function createLimiter() {\n  // Keep whatever state you need here\n  return function allow(userId, timeMs) {\n    // Return true or false\n  };\n}\n\nmodule.exports = createLimiter;\n',
      python: 'class Limiter:\n    def __init__(self):\n        pass\n\n    def allow(self, user_id, time_ms):\n        # Return True or False\n        pass\n',
      java: 'import java.util.*;\n\nclass Limiter {\n    public boolean allow(String userId, long timeMs) {\n        // Return true or false\n        return false;\n    }\n}\n',
    },
    tests: [
      { name: 'Five quick requests', input: 'u1 at 0, 100, 200, 300, 400 ms', expected: 'true true true true true', wrong: 'true true true true true', easy: true },
      { name: 'Sixth inside the window', input: 'u1 at 0, 100, 200, 300, 400, 500 ms', expected: 'true true true true true false', wrong: 'true true true true true true' },
      { name: 'Window moves on', input: 'u1 at 0 ×5, then 10 001 ms', expected: '… true', wrong: '… false' },
    ],
    hidden: { total: 4, easy: 1 },
    markers: [/10000|10_000|10\s*\*\s*1000/, /shift|popleft|filter|while|remove|poll/],
  },
  valid_brackets: {
    kind: 'coding', title: 'Balanced brackets', langs: ['javascript', 'python', 'java'],
    statement: ['Our template editor must reject a template whose brackets don’t match.',
      'Write a function that gets a string with the characters ( ) [ ] { } and returns true if every bracket is closed in the right order.'],
    signature: { javascript: 'isBalanced(s)', python: 'is_balanced(s)', java: 'Solution.isBalanced(String s)' },
    starter: {
      javascript: 'function isBalanced(s) {\n  // Write your code here\n}\n\nmodule.exports = isBalanced;\n',
      python: 'def is_balanced(s):\n    # Write your code here\n    pass\n',
      java: 'import java.util.*;\n\nclass Solution {\n    public static boolean isBalanced(String s) {\n        // Write your code here\n        return false;\n    }\n}\n',
    },
    tests: [
      { name: 'Nested', input: '"([]{})"', expected: 'true', wrong: 'false' },
      { name: 'Wrong order', input: '"(]"', expected: 'false', wrong: 'false', easy: true },
      { name: 'Not closed', input: '"(("', expected: 'false', wrong: 'true' },
    ],
    hidden: { total: 4, easy: 1 },
    markers: [/push|append|Stack|Deque|stack/],
  },
  fix_average: {
    kind: 'debugging', title: 'Fix the crash on an empty list', langs: ['python', 'javascript'],
    statement: ['Bug report: the recruiter dashboard crashes for a new recruiter who has no interview scores yet.',
      'Fix average_score() so it returns 0 for an empty list and still rounds to one decimal place.'],
    signature: { python: 'average_score(scores)', javascript: 'averageScore(scores)' },
    starter: {
      python: 'def average_score(scores):\n    return round(sum(scores) / len(scores), 1)\n',
      javascript: 'function averageScore(scores) {\n  return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;\n}\n\nmodule.exports = averageScore;\n',
    },
    tests: [
      { name: 'Three scores', input: '[70, 80, 90]', expected: '80.0', wrong: '80.0', easy: true },
      { name: 'No scores yet', input: '[]', expected: '0', wrong: 'ZeroDivisionError: division by zero' },
    ],
    hidden: { total: 3, easy: 2 },
    markers: [/if\s+not\s+scores|len\(scores\)\s*==\s*0|scores\.length\s*===?\s*0|!scores\.length|if\s*\(\s*!scores/],
  },
  sql_top_customers: {
    kind: 'coding', title: 'Top 3 customers by paid amount', langs: ['sql'],
    statement: ['Table orders(id, customer_id, amount, status). status is "paid", "failed" or "refunded".',
      'Return customer_id and total for the 3 customers with the highest total amount of paid orders, highest first.'],
    signature: { sql: 'SELECT … FROM orders' },
    starter: { sql: '-- Write your query here\nSELECT\n' },
    tests: [
      { name: 'Sample data (8 orders)', input: 'orders: 8 rows', expected: 'C7 | 52000\nC2 | 41000\nC9 | 18500', wrong: 'C7 | 61000\nC2 | 41000\nC4 | 22000' },
    ],
    hidden: { total: 3, easy: 0 },
    markers: [/group\s+by/i, /order\s+by[\s\S]*desc/i, /limit\s+3/i, /paid/i],
  },
  normalise_scores: {
    kind: 'coding', title: 'Scale scores to 0–1', langs: ['python'],
    statement: ['Before training, every feature is scaled to the range 0–1 with min-max scaling.',
      'Write normalise(values). If every value is the same, return a list of 0.0 (don’t divide by zero).'],
    signature: { python: 'normalise(values)' },
    starter: { python: 'def normalise(values):\n    # Write your code here\n    pass\n' },
    tests: [
      { name: 'Three values', input: '[10, 20, 30]', expected: '[0.0, 0.5, 1.0]', wrong: '[0.0, 0.5, 1.0]', easy: true },
      { name: 'All the same', input: '[5, 5, 5]', expected: '[0.0, 0.0, 0.0]', wrong: 'ZeroDivisionError: division by zero' },
    ],
    hidden: { total: 3, easy: 1 },
    markers: [/min\(/, /max\(/, /==|if/],
  },
  dashboard_widget: {
    kind: 'project', title: 'Jobs list page',
    statement: ['Build a small React page that shows the jobs from jobs.json (download it from the brief) with a search box and a status filter (Open / On hold / Closed).'],
    deliverables: ['Search by job title', 'Status filter', 'An empty state when nothing matches', 'README with how to run it'],
  },
  rest_api: {
    kind: 'project', title: 'Notes REST API',
    statement: ['Build a small REST API (Django REST Framework or FastAPI) for notes: create, list and delete. Use any database.'],
    deliverables: ['POST, GET and DELETE endpoints', 'Input validation with clear error messages', 'At least 3 automated tests', 'README with how to run it'],
  },
  model_notebook: {
    kind: 'project', title: 'Customer churn model',
    statement: ['Train a simple model on churn.csv (from the brief). Report accuracy on a held-out set and explain the two most important features in plain words.'],
    deliverables: ['Notebook or script that runs end to end', 'Train / test split and the accuracy', 'Two features explained', 'README'],
  },
  iac: {
    kind: 'project', title: 'Deploy a web app with code',
    statement: ['Write Terraform or Bicep that creates a web app, a PostgreSQL database and a key vault for the database password.'],
    deliverables: ['No secret in the code', 'Variables for the environment name', 'A short README with the deploy steps'],
  },
  test_suite: {
    kind: 'project', title: 'Automate the login page',
    statement: ['Write automated UI tests (Playwright or Selenium) for the demo login page in the brief.'],
    deliverables: ['Valid login', 'Wrong password message', 'Locked account after 5 tries', 'README with how to run the tests'],
  },
};

// ---------- assessment library ----------
const A = (id, title, category, level, minutes, langs, tasks, summary) => ({ id, title, category, level, minutes, langs, pass_mark: PASS_MARK, summary,
  tasks: tasks.map(([key, points]) => ({ key, points })), updated_at: ago(id + 3) });
const library = [
  A(1, 'React frontend developer', 'Frontend', 'Mid–senior', 75, ['javascript'], [['count_by_status', 40], ['fix_pagination', 25], ['dashboard_widget', 35]], 'JavaScript data handling, a real bug from a list page and a small React project.'),
  A(2, 'Django backend developer', 'Backend', 'Mid', 90, ['python'], [['valid_brackets', 30], ['fix_average', 30], ['rest_api', 40]], 'Python basics, a production crash and a small REST API with tests.'),
  A(3, 'Full stack developer', 'Full Stack', 'Mid', 75, ['javascript', 'python'], [['count_by_status', 35], ['rate_limiter', 35], ['fix_pagination', 30]], 'Data handling, a live rate-limit problem and a pagination bug.'),
  A(4, 'Python developer', 'Python', 'Mid', 60, ['python'], [['valid_brackets', 35], ['fix_average', 25], ['rate_limiter', 40]], 'Core Python, debugging and a real-time problem.'),
  A(5, 'Java developer', 'Java', 'Mid–senior', 60, ['java'], [['valid_brackets', 50], ['rate_limiter', 50]], 'Collections and a real-time rate limiter in Java 17.'),
  A(6, 'Data analyst · SQL', 'Data Analytics', 'Junior–mid', 45, ['sql', 'python'], [['sql_top_customers', 60], ['normalise_scores', 40]], 'One SQL query on sales data and one data-cleaning function.'),
  A(7, 'AI/ML engineer', 'AI/ML', 'Mid', 90, ['python'], [['normalise_scores', 40], ['model_notebook', 60]], 'Feature scaling and a small churn model with an explanation.'),
  A(8, 'Cloud engineer', 'Cloud', 'Mid', 60, ['python', 'javascript'], [['rate_limiter', 40], ['iac', 60]], 'A rate limiter and infrastructure as code without secrets.'),
  A(9, 'QA automation engineer', 'Testing', 'Mid', 60, ['javascript', 'python'], [['fix_pagination', 40], ['test_suite', 60]], 'Debugging with tests and a small UI test suite.'),
];
const assessmentOr404 = (id) => { const a = library.find((x) => x.id === Number(id)); if (!a) throw err(404, 'This assessment was not found.'); return a; };
// Job → assessment for its role (in the real backend this is the job's Round 2 setting)
const FOR_JOB = { 1: 1, 2: 2, 3: 7, 4: 9, 5: 8, 7: 3, 8: 4, 9: 5, 11: 8 };
const jobTitle = (id) => allJobs.find((j) => j.id === Number(id))?.title || 'Unknown job';
const langsOf = (a, key) => (T[key].langs || []).filter((l) => a.langs.includes(l));

let err = (s, d) => Object.assign(new Error(d), { response: { status: s, data: { detail: d } } });

// ---------- demo judge (NOT Judge0: it never runs the code) ----------
function balanced(src) {
  const s = src.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '').replace(/\/\/.*|#.*|--.*/g, '');
  const pair = { ')': '(', ']': '[', '}': '{' };
  const st = [];
  for (const ch of s) {
    if ('([{'.includes(ch)) st.push(ch);
    else if (pair[ch]) { if (st.pop() !== pair[ch]) return false; }
  }
  return !st.length;
}
function judge(def, lang, code, withHidden) {
  const src = String(code || '');
  const t0 = Date.now();
  if (!balanced(src)) {
    const line = src.split('\n').length;
    return { judge: 'demo', compile_error: lang === 'python' ? `SyntaxError: '(' was never closed (line ${line})` : lang === 'java' ? `error: reached end of file while parsing (line ${line})` : 'SyntaxError: Unexpected end of input', cases: [], time_ms: 0 };
  }
  const unchanged = src.trim() === String(def.starter[lang] || '').trim();
  const solved = !unchanged && def.markers.every((r) => r.test(src));
  // a debugging task left as it is still has its bug; a coding task left empty returns nothing
  const empty = unchanged && def.kind !== 'debugging';
  const nothing = lang === 'python' ? 'None' : lang === 'java' ? '(no output)' : lang === 'sql' ? '(no rows)' : 'undefined';
  const cases = def.tests.map((t, i) => {
    const passed = solved || (!empty && !!t.easy);
    return { name: t.name, hidden: false, input: t.input, expected: t.expected, output: passed ? t.expected : empty ? nothing : t.wrong, passed, time_ms: 18 + ((i * 37) % 50) };
  });
  if (withHidden) {
    for (let i = 0; i < def.hidden.total; i += 1) {
      const passed = solved || (!empty && i < def.hidden.easy);
      cases.push({ name: `Hidden test ${i + 1}`, hidden: true, passed, time_ms: 22 + ((i * 29) % 60) });
    }
  }
  return { judge: 'demo', compile_error: null, cases, time_ms: cases.reduce((a, c) => a + c.time_ms, 0) || Date.now() - t0, memory_kb: 14200 + src.length * 3 };
}

// ---------- plagiarism: compare with other candidates' code for the same task ----------
const grams = (code) => {
  const tok = String(code || '').replace(/\/\/.*|#.*/g, '').match(/[A-Za-z_]\w*|\d+|[^\s\w]/g) || [];
  const set = new Set();
  for (let i = 0; i + 2 < tok.length; i += 1) set.add(tok.slice(i, i + 3).join(' '));
  return set;
};
// The starter code everyone gets is taken out first (like a "base file" in code-similarity tools), so a
// one-line bug fix that every good candidate makes is not a match. Too little own code → no comparison.
const similarity = (a, b, starter) => {
  const base = grams(starter);
  const own = (x) => new Set([...grams(x)].filter((g) => !base.has(g)));
  const A1 = own(a); const B1 = own(b);
  if (A1.size < 8 || B1.size < 8) return 0;
  let n = 0; A1.forEach((g) => { if (B1.has(g)) n += 1; });
  return n / (A1.size + B1.size - n);
};
const pool = [ // earlier submissions from other candidates (fictional)
  { who: 'Applicant #1093 · Full Stack Developer', task: 'count_by_status', at: ago(20),
    code: 'function countByStatus(orders) {\n  const result = {};\n  for (const order of orders) {\n    result[order.status] = (result[order.status] || 0) + 1;\n  }\n  return result;\n}\n\nmodule.exports = countByStatus;\n' },
];
function plagiarism(att) {
  let best = { similarity: 0 };
  att.tasks.filter((t) => t.code && T[t.key].kind !== 'project').forEach((t) => {
    pool.filter((p) => p.task === t.key && p.attempt_id !== att.id).forEach((p) => {
      const s = similarity(t.code, p.code, T[t.key].starter?.[t.language]);
      if (s > best.similarity) {
        const given = new Set(String(T[t.key].starter?.[t.language] || '').split('\n').map((l) => l.trim()));
        const mine = new Set(p.code.split('\n').map((l) => l.trim()).filter((l) => l.length > 8 && !given.has(l)));
        best = { similarity: s, task: T[t.key].title, matched_with: p.who, lines: t.code.split('\n').map((l) => l.trim()).filter((l) => mine.has(l)).slice(0, 4) };
      }
    });
  });
  const pct = Math.round(best.similarity * 100);
  return pct >= 80
    ? { state: 'flagged', similarity: pct, task: best.task, matched_with: best.matched_with, lines: best.lines, note: 'A match is a reason to look, not proof of copying. A person decides.' }
    : { state: 'clear', similarity: pct, note: `Highest match with other candidates’ code: ${pct}%.` };
}

// ---------- invites, attempts, submissions ----------
const invites = {};
const attempts = {};
let seq = 500;
const MODEL = 'gemini-2.5-pro · round2-eval v1';

function addInvite(token, c, assessmentId, x = {}) {
  invites[token] = { token, candidate_id: c.id, job_id: c.job_id, assessment_id: assessmentId, status: 'invited', attempt_id: null,
    sent_at: iso(), valid_until: iso(Date.now() + 5 * DAY), ...x };
  c.links.r2_token = token;
  return invites[token];
}

function newAttempt(inv, startedAt = Date.now()) {
  seq += 1;
  const a = assessmentOr404(inv.assessment_id);
  const att = {
    id: seq, token: inv.token, candidate_id: inv.candidate_id, job_id: inv.job_id, assessment_id: a.id, status: 'in_progress',
    started_at: iso(startedAt), ends_at: iso(startedAt + a.minutes * 60000), finished_at: null, consent_at: iso(startedAt),
    tasks: a.tasks.map(({ key, points }) => {
      const l = langsOf(a, key);
      return { key, points, language: l[0] || null, code: l[0] ? T[key].starter[l[0]] : null, runs: 0, submitted_at: null, project: null };
    }),
    events: [], total: null, result: null, plagiarism: null, ai: null, review: null,
  };
  attempts[att.id] = att;
  inv.status = 'in_progress'; inv.attempt_id = att.id;
  return att;
}

function evaluate(att) {
  const a = assessmentOr404(att.assessment_id);
  att.tasks.forEach((t) => {
    const def = T[t.key];
    if (def.kind === 'project') {
      const sent = t.project?.github_url || t.project?.file;
      t.score = sent ? Math.round(t.points * (t.project.github_url ? 0.74 : 0.7)) : 0;
      t.cases_passed = 0; t.cases_total = 0;
      t.ai_note = sent ? `${t.project.github_url ? 'Repository' : 'Zip'} read by the AI: ${def.deliverables.length - 1} of ${def.deliverables.length} items found (${def.deliverables.slice(0, -1).join(', ')}). ${def.deliverables.at(-1)} is thin.` : 'Nothing was sent for this task.';
      return;
    }
    const r = judge(def, t.language, t.code, true);
    t.result = r;
    t.cases_total = r.cases.length || def.tests.length + def.hidden.total;
    t.cases_passed = r.cases.filter((c) => c.passed).length;
    t.score = Math.round((t.points * t.cases_passed) / t.cases_total);
    t.ai_note = r.compile_error ? 'The code did not compile, so no test could run.'
      : t.cases_passed === t.cases_total ? 'Correct on every test, including the edge cases. Readable names; no needless work.'
        : t.cases_passed ? `Handles the main case but misses edge cases (${t.cases_total - t.cases_passed} tests failed).` : 'No test passed. The approach does not solve the task yet.';
  });
  const max = att.tasks.reduce((s, t) => s + t.points, 0);
  att.total = Math.round((att.tasks.reduce((s, t) => s + t.score, 0) / max) * 100);
  att.pass_mark = a.pass_mark;
  att.result = att.total >= a.pass_mark ? 'pass' : 'fail';
  att.plagiarism = plagiarism(att);
  att.status = att.plagiarism.state === 'flagged' ? 'review' : 'evaluated';
  const c = candById(att.candidate_id);
  const code = att.tasks.filter((t) => T[t.key].kind !== 'project');
  const pastes = att.events.filter((e) => e.type === 'paste').length;
  const tabs = att.events.filter((e) => e.type === 'tab_switch').length;
  att.ai = {
    model: MODEL, at: att.finished_at,
    summary: `${c?.name || 'The candidate'} passed ${code.reduce((s, t) => s + t.cases_passed, 0)} of ${code.reduce((s, t) => s + t.cases_total, 0)} test cases in ${code.length} code task${code.length === 1 ? '' : 's'}${att.tasks.some((t) => T[t.key].kind === 'project') ? ' and sent the project task' : ''}. Total ${att.total}% against a pass mark of ${a.pass_mark}%.`,
    strengths: att.tasks.filter((t) => t.score >= t.points * 0.7).map((t) => `${T[t.key].title}: ${t.score}/${t.points}`),
    concerns: [
      ...att.tasks.filter((t) => t.score < t.points * 0.7).map((t) => `${T[t.key].title}: ${t.score}/${t.points}`),
      ...(pastes ? [`${pastes} paste${pastes === 1 ? '' : 's'} into the editor – check the code is their own`] : []),
      ...(tabs ? [`Left the test tab ${tabs} time${tabs === 1 ? '' : 's'}`] : []),
    ],
    note: 'The AI evaluation is a recommendation. A recruiter or HR makes the decision.',
  };
  // the candidate's code joins the pool so later candidates are compared with it
  code.forEach((t) => { if (t.code && t.cases_passed) pool.push({ who: `${c?.name || 'Candidate'} · ${jobTitle(att.job_id)}`, task: t.key, code: t.code, attempt_id: att.id, at: att.finished_at }); });
}

function finish(att, at = Date.now()) {
  att.tasks.forEach((t) => { if (!t.submitted_at) t.submitted_at = iso(at); });
  att.finished_at = iso(at);
  evaluate(att);
  const inv = invites[att.token]; if (inv) inv.status = 'submitted';
  events.round2Result(row4event(att));
}
const row4event = (att) => ({ id: att.id, candidate_id: att.candidate_id, total: att.total, result: att.result, pass_mark: att.pass_mark, finished_at: att.finished_at, status: att.status, review: att.review, plagiarism: att.plagiarism, tasks: att.tasks });

// ---------- seed: three finished tests and one open invite ----------
function seed(name, assessmentId, daysAgo, code, x = {}) {
  const c = candidates.find((y) => y.name === name); if (!c) return;
  const inv = addInvite(`r2-seed-${c.id}`, c, assessmentId, { sent_at: ago(daysAgo + 1) });
  const att = newAttempt(inv, Date.now() - daysAgo * DAY);
  att.tasks.forEach((t) => {
    const v = code[t.key];
    if (T[t.key].kind === 'project') t.project = v || null;
    else if (v) t.code = v;
    t.runs = 3;
  });
  att.events = (x.events || []).map((e, i) => ({ ...e, at: iso(Date.now() - daysAgo * DAY + (i + 5) * 240000) }));
  finish(att, Date.now() - daysAgo * DAY + 64 * 60000);
  delete c.links.r2_token;
  if (x.seq) { delete attempts[att.id]; att.id = x.seq; attempts[att.id] = att; inv.attempt_id = att.id; c.links.r2_id = att.id; pool.forEach((p) => { if (p.attempt_id === seq) p.attempt_id = att.id; }); }
}
seed('Vikram Nair', 1, 5, {
  count_by_status: 'function countByStatus(orders) {\n  return orders.reduce((acc, { status }) => {\n    acc[status] = (acc[status] ?? 0) + 1;\n    return acc;\n  }, {});\n}\n\nmodule.exports = countByStatus;\n',
  fix_pagination: '// Pages start at 1\nfunction paginate(items, page, size) {\n  const start = (page - 1) * size;\n  return items.slice(start, start + size);\n}\n\nmodule.exports = paginate;\n',
  dashboard_widget: { github_url: 'https://github.com/demo-vikram/jobs-list-page', sent_at: ago(5) },
}, { seq: 501, events: [{ type: 'tab_switch', task: 'dashboard_widget' }] });
seed('Rohan Kapoor', 3, 0.2, {
  count_by_status: pool[0].code,
  rate_limiter: 'function createLimiter() {\n  const seen = new Map();\n  return function allow(userId, timeMs) {\n    const list = (seen.get(userId) || []).filter((t) => timeMs - t < 10000);\n    if (list.length >= 5) { seen.set(userId, list); return false; }\n    list.push(timeMs);\n    seen.set(userId, list);\n    return true;\n  };\n}\n\nmodule.exports = createLimiter;\n',
  fix_pagination: '// Pages start at 1\nfunction paginate(items, page, size) {\n  const start = (page - 1) * size;\n  return items.slice(start, start + size);\n}\n\nmodule.exports = paginate;\n',
}, { seq: 502, events: [{ type: 'paste', task: 'count_by_status', chars: 212 }, { type: 'tab_switch', task: 'count_by_status' }, { type: 'paste', task: 'rate_limiter', chars: 38 }] });
seed('Lakshmi Pillai', 4, 2, {
  valid_brackets: 'def is_balanced(s):\n    return s.count("(") == s.count(")")\n',
  rate_limiter: 'class Limiter:\n    def __init__(self):\n        self.count = {}\n\n    def allow(self, user_id, time_ms):\n        self.count[user_id] = self.count.get(user_id, 0) + 1\n        return self.count[user_id] <= 5\n',
}, { seq: 503 });
// Open invite for the demo candidate (sign in as asha.t@mail.com)
{ const c = candidates.find((y) => y.name === 'Asha Thomas'); if (c) addInvite('r2-asha', c, 1); }
// Round 1 passed → the backend sends the Round 2 link for the job's role
hooks.createRound2Invite = (c) => {
  if (Object.values(invites).some((i) => i.candidate_id === c.id && i.status !== 'expired')) return;
  const inv = addInvite(`r2-${c.id}-${Date.now().toString(36)}`, c, FOR_JOB[c.job_id] || 3);
  notify('code', 'Round 2 link sent', `${c.name} · ${library.find((a) => a.id === inv.assessment_id).title}`, '/assessments/round2/results', { at: iso() });
};

// ---------- views ----------
const libraryRow = (a) => ({ id: a.id, title: a.title, category: a.category, level: a.level, minutes: a.minutes, pass_mark: a.pass_mark, langs: a.langs, summary: a.summary, updated_at: a.updated_at,
  tasks: a.tasks.map(({ key, points }) => ({ key, kind: T[key].kind, title: T[key].title, points })),
  jobs: Object.entries(FOR_JOB).filter(([, id]) => id === a.id).map(([j]) => jobTitle(j)).filter((t, i, l) => l.indexOf(t) === i),
  taken: Object.values(attempts).filter((x) => x.assessment_id === a.id && x.status !== 'in_progress').length });
const taskBrief = (a, { key, points }) => {
  const d = T[key];
  return { key, kind: d.kind, title: d.title, points, statement: d.statement, deliverables: d.deliverables || null, signature: d.signature || null, langs: d.kind === 'project' ? [] : langsOf(a, key),
    tests: (d.tests || []).map(({ name, input, expected }) => ({ name, input, expected })), hidden_count: d.hidden?.total || 0,
    accept: d.kind === 'project' ? { zip_mb: ZIP_MAX_MB, github: true } : null };
};
const candidateTask = (a, t) => ({ ...taskBrief(a, t), language: t.language, code: t.code, starter: T[t.key].starter || null, runs: t.runs, submitted_at: t.submitted_at, project: t.project });
const attemptView = (att) => {
  const a = assessmentOr404(att.assessment_id);
  return { id: att.id, token: att.token, status: att.status === 'in_progress' ? 'in_progress' : 'submitted', title: a.title, category: a.category, minutes: a.minutes,
    started_at: att.started_at, ends_at: att.ends_at, server_now: iso(), tasks: att.tasks.map((t) => candidateTask(a, t)), judge: 'demo' };
};
const person = (c) => ({ id: c.id, name: c.name, initials: c.initials });
const submissionRow = (att) => {
  const c = candById(att.candidate_id); const a = assessmentOr404(att.assessment_id);
  return { id: att.id, candidate: person(c), job: jobTitle(att.job_id), assessment: a.title, category: a.category, status: att.status, result: att.result, total: att.total, pass_mark: a.pass_mark,
    plagiarism: att.plagiarism?.state || null, events: att.events.length, started_at: att.started_at, finished_at: att.finished_at, reviewed: !!att.review };
};
const inviteRow = (inv) => {
  const c = candById(inv.candidate_id); const a = assessmentOr404(inv.assessment_id);
  return { id: null, token: inv.token, candidate: person(c), job: jobTitle(inv.job_id), assessment: a.title, category: a.category, status: 'invited', sent_at: inv.sent_at, valid_until: inv.valid_until };
};

export function buildM6Routes({ httpError, body, who }) {
  err = httpError;
  const need = (cfg, kind = 'staff') => {
    const u = who(cfg);
    if (!u) throw httpError(401, 'Your session has ended. Sign in again.');
    if (kind && u.kind !== kind) throw httpError(403, kind === 'candidate' ? 'Sign in to your candidate portal to open the coding test.' : 'This page is not part of your portal.');
    return u;
  };
  const perm = (u, mod, action) => {
    const cell = rolePermissions[u.role]?.[mod];
    if (!cell?.actions.includes(action)) throw httpError(403, `Your role (${ROLE_NAME[u.role]}) can’t do this. Ask your Admin if you need access.`);
    return cell.scope;
  };
  // Interviewers see only the candidates assigned to them (4A)
  const visible = (u, scope, candidateId) => scope !== 'assigned' || (candById(candidateId)?.assigned || []).includes(u.person_id);
  const inviteFor = (cfg, token) => {
    if (token === 'r2-expired') throw httpError(410, 'This coding test link has expired. Ask your recruiter for a new one.');
    const inv = invites[token];
    if (!inv) throw httpError(404, 'This coding test link is not valid. Open the test from your candidate portal.');
    const u = need(cfg, 'candidate');
    if (candById(inv.candidate_id)?.email !== u.email) throw httpError(403, 'This coding test link belongs to another candidate. Sign in with your own account.');
    if (inv.status === 'invited' && Date.now() > Date.parse(inv.valid_until)) throw httpError(410, 'This coding test link has expired. Ask your recruiter for a new one.');
    return inv;
  };
  const myAttempt = (cfg, id) => {
    const att = attempts[id]; const u = need(cfg, 'candidate');
    if (!att || candById(att.candidate_id)?.email !== u.email) throw httpError(404, 'This coding test was not found.');
    return att;
  };
  const openTask = (att, key) => {
    if (att.status !== 'in_progress') throw httpError(409, 'This test is already submitted. Answers can no longer change.');
    if (Date.now() > Date.parse(att.ends_at) + 60000) throw httpError(409, 'Time is up. Your last saved work will be submitted.');
    const t = att.tasks.find((x) => x.key === key); if (!t) throw httpError(404, 'Task not found.');
    if (t.submitted_at) throw httpError(409, 'You already submitted this task.');
    return t;
  };
  const codeBody = (cfg, att, t) => {
    const b = body(cfg);
    const a = assessmentOr404(att.assessment_id);
    if (!langsOf(a, t.key).includes(b.language)) throw httpError(400, 'Choose one of the languages allowed for this task.');
    if (typeof b.code !== 'string') throw httpError(400, 'Send the code.');
    if (b.code.length > 50000) throw httpError(400, 'Code is longer than 50 000 characters.');
    return b;
  };

  return [
    // ---- staff: library ----
    ['get', /^\/m6\/assessments\/(\?.*)?$/, (_, cfg) => {
      perm(need(cfg), 'assessments', 'read');
      const { category, kind, q } = cfg.params || {};
      return library.filter((a) => (!category || a.category === category) && (!kind || a.tasks.some((t) => T[t.key].kind === kind))
        && (!q || `${a.title} ${a.category} ${a.tasks.map((t) => T[t.key].title).join(' ')}`.toLowerCase().includes(String(q).toLowerCase()))).map(libraryRow);
    }],
    ['get', /^\/m6\/assessments\/(\d+)\/$/, (m, cfg) => {
      perm(need(cfg), 'assessments', 'read');
      const a = assessmentOr404(m[1]);
      return { ...libraryRow(a), tasks: a.tasks.map((t) => taskBrief(a, t)) };
    }],
    // ---- staff: who can get a Round 2 link (Round 1 passed, no Round 2 result yet) ----
    ['get', /^\/m6\/eligible\/$/, (_, cfg) => {
      const u = need(cfg); const scope = perm(u, 'interviews', 'read');
      return candidates.filter((c) => c.company_id === 1 && c.status === 'round1_passed' && allJobs.find((j) => j.id === c.job_id)?.rounds.round2.on && visible(u, scope, c.id))
        .filter((c) => !Object.values(attempts).some((x) => x.candidate_id === c.id))
        .map((c) => { const inv = Object.values(invites).find((i) => i.candidate_id === c.id && i.status === 'invited');
          return { ...person(c), job: jobTitle(c.job_id), suggested: FOR_JOB[c.job_id] || null, invite: inv ? { token: inv.token, assessment: assessmentOr404(inv.assessment_id).title, in_progress: false } : null,
            in_progress: Object.values(invites).some((i) => i.candidate_id === c.id && i.status === 'in_progress') }; });
    }],
    ['post', /^\/m6\/invites\/$/, (_, cfg) => {
      const u = need(cfg); perm(u, 'interviews', 'create');
      const b = body(cfg);
      const c = candById(b.candidate_id); if (!c) throw httpError(404, 'Candidate not found.');
      const a = assessmentOr404(b.assessment_id);
      if (c.status !== 'round1_passed') throw httpError(409, 'Only candidates who passed Round 1 can get the Round 2 link.');
      if (Object.values(invites).some((i) => i.candidate_id === c.id && i.status !== 'invited')) throw httpError(409, `${c.name} has already started the coding test.`);
      Object.values(invites).filter((i) => i.candidate_id === c.id).forEach((i) => { i.status = 'expired'; });
      const inv = addInvite(`r2-${c.id}-${Date.now().toString(36)}`, c, a.id);
      log(u.name, 'round2.invite', `${c.name} · ${a.title}`, { note: 'Link sent by email and WhatsApp (links only)' });
      return { token: inv.token, candidate: c.name, assessment: a.title, valid_until: inv.valid_until };
    }],
    // ---- staff: results and report ----
    ['get', /^\/m6\/submissions\/(\?.*)?$/, (_, cfg) => {
      const u = need(cfg); const scope = perm(u, 'interviews', 'read');
      const state = cfg.params?.state || 'all';
      const done = Object.values(attempts).filter((x) => visible(u, scope, x.candidate_id)).map(submissionRow);
      const open = Object.values(invites).filter((i) => i.status === 'invited' && visible(u, scope, i.candidate_id)).map(inviteRow);
      const all = [...done, ...open].sort((p, q) => (q.finished_at || q.started_at || q.sent_at).localeCompare(p.finished_at || p.started_at || p.sent_at));
      const pick = { all: () => true, review: (r) => r.status === 'review', pass: (r) => r.status === 'evaluated' && r.result === 'pass', fail: (r) => r.status === 'evaluated' && r.result === 'fail', open: (r) => ['invited', 'in_progress'].includes(r.status) }[state] || (() => true);
      return { rows: all.filter(pick), counts: { all: all.length, review: all.filter((r) => r.status === 'review').length, open: all.filter((r) => ['invited', 'in_progress'].includes(r.status)).length } };
    }],
    ['get', /^\/m6\/submissions\/(\d+)\/$/, (m, cfg) => {
      const u = need(cfg); const scope = perm(u, 'interviews', 'read');
      const att = attempts[m[1]];
      if (!att || !visible(u, scope, att.candidate_id)) throw httpError(404, 'This Round 2 result was not found.');
      if (att.status === 'in_progress') throw httpError(409, 'The candidate is still taking the test. The report is ready when they finish.');
      const a = assessmentOr404(att.assessment_id); const c = candById(att.candidate_id);
      return { ...submissionRow(att), candidate: { ...person(c), status: c.status }, minutes: a.minutes, time_taken_min: Math.round((Date.parse(att.finished_at) - Date.parse(att.started_at)) / 60000),
        consent_at: att.consent_at, judge: 'demo',
        tasks: att.tasks.map((t) => ({ ...taskBrief(a, t), language: t.language, code: t.code, runs: t.runs, submitted_at: t.submitted_at, project: t.project,
          score: t.score, cases_passed: t.cases_passed, cases_total: t.cases_total, cases: t.result?.cases || [], compile_error: t.result?.compile_error || null, ai_note: t.ai_note })),
        events: att.events.map((e) => ({ ...e, task_title: T[e.task]?.title || null })), plagiarism: att.plagiarism, ai: att.ai, review: att.review,
        can_review: att.status === 'review' && (rolePermissions[u.role]?.interviews?.actions.includes('update') && scope !== 'assigned') };
    }],
    ['post', /^\/m6\/submissions\/(\d+)\/review\/$/, (m, cfg) => {
      const u = need(cfg); const scope = perm(u, 'interviews', 'update');
      if (scope === 'assigned') throw httpError(403, 'Only recruiters and HR can review a plagiarism flag.');
      const att = attempts[m[1]]; if (!att) throw httpError(404, 'This Round 2 result was not found.');
      if (att.status !== 'review') throw httpError(409, 'This result has no open plagiarism flag.');
      const b = body(cfg);
      if (!['original', 'copied'].includes(b.decision)) throw httpError(400, 'Choose “Own work” or “Copied”.');
      if (!b.reason || b.reason.trim().length < 10) throw httpError(400, 'Write a reason of at least 10 characters.');
      att.review = { decision: b.decision, reason: b.reason.trim(), by: u.name, at: iso() };
      att.status = 'evaluated';
      log(u.name, 'round2.review', `${candById(att.candidate_id)?.name} · ${b.decision === 'original' ? 'Own work' : 'Copied'}`, { reason: b.reason.trim() });
      events.round2Result(row4event(att));
      return { review: att.review, status: att.status, result: att.result, candidate_status: candById(att.candidate_id)?.status };
    }],

    // ---- candidate: instructions, start, work, finish ----
    ['get', /^\/m6\/invites\/([\w-]+)\/$/, (m, cfg) => {
      const inv = inviteFor(cfg, m[1]); const a = assessmentOr404(inv.assessment_id); const c = candById(inv.candidate_id);
      return { token: inv.token, status: inv.status, attempt_id: inv.attempt_id, company: 'Zenith Tech', candidate: person(c), job: jobTitle(inv.job_id), valid_until: inv.valid_until,
        assessment: { title: a.title, category: a.category, minutes: a.minutes, pass_mark: a.pass_mark, langs: a.langs, tasks: a.tasks.map(({ key, points }) => ({ key, kind: T[key].kind, title: T[key].title, points })) } };
    }],
    ['post', /^\/m6\/invites\/([\w-]+)\/start\/$/, (m, cfg) => {
      const inv = inviteFor(cfg, m[1]);
      if (inv.status === 'submitted') throw httpError(409, 'You have already submitted this coding test.');
      if (inv.status === 'in_progress') return attemptView(attempts[inv.attempt_id]); // resume after a reload
      if (!body(cfg).consent) throw httpError(400, 'Accept the test rules to start.');
      const att = newAttempt(inv);
      log(candById(inv.candidate_id)?.name || 'Candidate', 'round2.start', assessmentOr404(inv.assessment_id).title, { note: 'Accepted the rules: code runs on test cases, copy-paste and tab switches logged' });
      return attemptView(att);
    }],
    ['get', /^\/m6\/attempts\/(\d+)\/$/, (m, cfg) => attemptView(myAttempt(cfg, m[1]))],
    ['put', /^\/m6\/attempts\/(\d+)\/tasks\/(\w+)\/$/, (m, cfg) => {
      const att = myAttempt(cfg, m[1]); const t = openTask(att, m[2]); const b = codeBody(cfg, att, t);
      t.language = b.language; t.code = b.code;
      return { saved_at: iso() };
    }],
    ['post', /^\/m6\/attempts\/(\d+)\/tasks\/(\w+)\/run\/$/, async (m, cfg) => {
      const att = myAttempt(cfg, m[1]); const t = openTask(att, m[2]); const b = codeBody(cfg, att, t);
      if (T[t.key].kind === 'project') throw httpError(400, 'A project task has no tests to run.');
      t.language = b.language; t.code = b.code; t.runs += 1;
      await new Promise((r) => setTimeout(r, 700));
      return { ...judge(T[t.key], b.language, b.code, false), hidden_count: T[t.key].hidden.total, run: t.runs };
    }],
    ['post', /^\/m6\/attempts\/(\d+)\/tasks\/(\w+)\/submit\/$/, (m, cfg) => {
      const att = myAttempt(cfg, m[1]); const t = openTask(att, m[2]);
      if (T[t.key].kind === 'project') { if (!t.project) throw httpError(400, 'Add a GitHub link or a zip first.'); }
      else { const b = codeBody(cfg, att, t); t.language = b.language; t.code = b.code; }
      t.submitted_at = iso();
      return candidateTask(assessmentOr404(att.assessment_id), t);
    }],
    ['post', /^\/m6\/attempts\/(\d+)\/tasks\/(\w+)\/project\/$/, (m, cfg) => {
      const att = myAttempt(cfg, m[1]); const t = openTask(att, m[2]);
      if (T[t.key].kind !== 'project') throw httpError(400, 'This task takes code, not a project.');
      const fd = cfg.data;
      if (fd instanceof FormData) {
        const f = fd.get('file');
        if (!f || !/\.zip$/i.test(f.name)) throw httpError(400, 'Send a .zip file.');
        if (f.size > ZIP_MAX_MB * 1024 * 1024) throw httpError(400, `The zip is larger than ${ZIP_MAX_MB} MB. Remove node_modules or build folders, or send a GitHub link.`);
        t.project = { ...(t.project || {}), file: { name: f.name, size: f.size }, sent_at: iso() };
      } else {
        const url = String(body(cfg).github_url || '').trim();
        if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(url)) throw httpError(400, 'Enter a public GitHub repository link, like https://github.com/your-name/project.');
        t.project = { ...(t.project || {}), github_url: url.replace(/\/$/, ''), sent_at: iso() };
      }
      return candidateTask(assessmentOr404(att.assessment_id), t);
    }],
    ['post', /^\/m6\/attempts\/(\d+)\/events\/$/, (m, cfg) => {
      const att = myAttempt(cfg, m[1]);
      if (att.status !== 'in_progress') return { ok: true };
      const b = body(cfg);
      if (!['paste', 'copy', 'tab_switch'].includes(b.type)) throw httpError(400, 'Unknown event.');
      att.events.push({ type: b.type, task: b.task || null, chars: b.chars || null, at: iso() });
      return { ok: true, count: att.events.length };
    }],
    ['post', /^\/m6\/attempts\/(\d+)\/finish\/$/, (m, cfg) => {
      const att = myAttempt(cfg, m[1]);
      if (att.status !== 'in_progress') return { status: 'submitted' };
      finish(att);
      notify('code', att.status === 'review' ? 'Round 2 needs review' : 'Round 2 result ready', `${candById(att.candidate_id)?.name} · ${att.total}%${att.status === 'review' ? ' · plagiarism match' : ''}`, `/assessments/round2/results/${att.id}`, { at: iso(), roles: ['admin', 'hr_manager', 'recruiter'] });
      return { status: 'submitted', finished_at: att.finished_at };
    }],
  ];
}
