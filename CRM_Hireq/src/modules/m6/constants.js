// M6 Round 2 (coding and practical tests): role categories, task types, languages and the pass rule (6.3).
export const CATEGORIES = ['Frontend', 'Backend', 'Full Stack', 'Python', 'Java', 'Data Analytics', 'AI/ML', 'Cloud', 'Testing'];

export const KIND = {
  coding: { label: 'Coding', icon: 'code-slash', help: 'Write a function; it runs on test cases.' },
  debugging: { label: 'Debugging', icon: 'bug', help: 'Find and fix the bug so the tests pass.' },
  realtime: { label: 'Real-time problem', icon: 'lightning-charge', help: 'Solve a problem from a live system.' },
  project: { label: 'Project task', icon: 'folder2-open', help: 'Build something small and send a GitHub link or a zip.' },
};

// Judge0 language ids used by the backend (the frontend sends the key; the backend maps it)
export const LANGS = { javascript: 'JavaScript (Node.js)', python: 'Python 3', java: 'Java 17', sql: 'SQL (PostgreSQL)' };

export const PASS_MARK = 60; // 60 % and above → Pass (rule 6.3)
export const ZIP_MAX_MB = 20;

export const RESULT = {
  pass: ['Pass', 'ok'], fail: ['Fail', 'err'], review: ['Needs review', 'warn'], in_progress: ['In progress', 'info'], invited: ['Invited', 'mut'],
};
export const EVENT_LABEL = { paste: 'Pasted into the editor', copy: 'Copied from the page', tab_switch: 'Left the test tab' };
