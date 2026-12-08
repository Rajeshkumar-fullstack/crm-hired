// Roles and permissions (brief section 4A). This is the default role_permissions table; Admin edits it
// on Settings → Roles & permissions, and every page reads it through can(). The API checks again.
// scope: all · own (records they created) · own_jobs (candidates of their jobs) · assigned (interviewer) · none

export const ROLES = [
  ['admin', 'Admin'], ['hr_manager', 'HR Manager'], ['recruiter', 'Recruiter'], ['interviewer', 'Interviewer'],
  ['management', 'Management'], ['client', 'Client'], ['candidate', 'Candidate'],
];
export const ROLE_NAME = Object.fromEntries(ROLES);
export const STAFF_ROLES = ['admin', 'hr_manager', 'recruiter', 'interviewer', 'management'];

// Modules and the actions each one has (the matrix columns that make sense for it)
export const MODULES = [
  { key: 'jobs', label: 'Jobs', actions: ['create', 'read', 'update', 'delete', 'approve'] },
  { key: 'candidates', label: 'Candidates', actions: ['create', 'read', 'update', 'delete'] },
  { key: 'screening', label: 'AI screening results', actions: ['read', 'override'] },
  { key: 'assessments', label: 'Aptitude tests & questions', actions: ['create', 'read', 'update', 'delete'] },
  { key: 'proctoring', label: 'Proctoring reports & clips', actions: ['read', 'review'] },
  { key: 'interviews', label: 'Interviews (Round 1, 2, HR)', actions: ['create', 'read', 'update', 'delete', 'approve'] },
  { key: 'recordings', label: 'Recordings & transcripts', actions: ['read'] },
  { key: 'offers', label: 'Offers', actions: ['create', 'read', 'update', 'delete', 'approve'] },
  { key: 'onboarding', label: 'Onboarding documents', actions: ['create', 'read', 'update', 'delete', 'approve'] },
  { key: 'reports', label: 'Dashboards & reports', actions: ['read', 'export'] },
  { key: 'users', label: 'Users, roles, settings', actions: ['create', 'read', 'update', 'delete'] },
];
export const ACTION_LABEL = { create: 'Create', read: 'Read', update: 'Update', delete: 'Delete', approve: 'Approve', override: 'Override', review: 'Review', export: 'Export' };
export const SCOPES = { all: 'All', own: 'Own', own_jobs: 'Own jobs', assigned: 'Assigned', shortlisted: 'Shortlisted', none: '—' };

const g = (actions, scope = 'all') => ({ actions, scope });
const CRUD = ['create', 'read', 'update', 'delete'];
export const ROLE_DEFAULTS = {
  admin: {
    jobs: g(CRUD), candidates: g(CRUD), screening: g(['read']), assessments: g(CRUD), proctoring: g(['read']),
    interviews: g(CRUD), recordings: g(['read']), offers: g([...CRUD, 'approve']), onboarding: g(CRUD), reports: g(['read', 'export']), users: g(CRUD),
  },
  hr_manager: {
    jobs: g([...CRUD, 'approve']), candidates: g(CRUD), screening: g(['read', 'override']), assessments: g(CRUD), proctoring: g(['read', 'review']),
    interviews: g([...CRUD, 'approve']), recordings: g(['read']), offers: g([...CRUD, 'approve']), onboarding: g([...CRUD, 'approve']), reports: g(['read', 'export']), users: g(['read']),
  },
  recruiter: {
    jobs: g(['create', 'read', 'update'], 'own'), candidates: g(['create', 'read', 'update'], 'own_jobs'), screening: g(['read', 'override'], 'own_jobs'),
    assessments: g(['create', 'read', 'update']), proctoring: g(['read', 'review'], 'own_jobs'), interviews: g(['create', 'read', 'update']), recordings: g(['read']),
    offers: g(['create'], 'own_jobs'), onboarding: g(['read'], 'own_jobs'), reports: g(['read', 'export'], 'own'), users: g([], 'none'),
  },
  interviewer: {
    jobs: g(['read'], 'assigned'), candidates: g(['read'], 'assigned'), screening: g(['read'], 'assigned'), assessments: g(['read']), proctoring: g([], 'none'),
    interviews: g(['read', 'update'], 'assigned'), recordings: g(['read'], 'assigned'), offers: g([], 'none'), onboarding: g([], 'none'), reports: g(['read'], 'own'), users: g([], 'none'),
  },
  management: {
    jobs: g(['read']), candidates: g(['read']), screening: g(['read']), assessments: g([], 'none'), proctoring: g([], 'none'),
    interviews: g(['read']), recordings: g([], 'none'), offers: g(['read']), onboarding: g([], 'none'), reports: g(['read', 'export']), users: g([], 'none'),
  },
  client: {
    jobs: g(['read', 'approve'], 'own'), candidates: g(['read'], 'shortlisted'), screening: g(['read'], 'shortlisted'), assessments: g([], 'none'), proctoring: g([], 'none'),
    interviews: g(['read', 'update'], 'own'), recordings: g(['read'], 'shortlisted'), offers: g(['read'], 'own'), onboarding: g([], 'none'), reports: g(['read'], 'own_jobs'), users: g([], 'none'),
  },
  candidate: {
    jobs: g(['read'], 'all'), candidates: g(['read', 'update'], 'own'), screening: g(['read'], 'own'), assessments: g([], 'none'), proctoring: g([], 'none'),
    interviews: g(['read', 'update'], 'own'), recordings: g([], 'none'), offers: g(['read', 'update'], 'own'), onboarding: g(['create'], 'own'), reports: g([], 'none'), users: g([], 'none'),
  },
};
// Some role-only rules that are not one cell of the matrix
export const SPECIAL = {
  admin: ['tests.set_terminate', 'settings.edit', 'audit.read'],
  hr_manager: ['audit.read'],
};
// Older permission names used by the M4 / M5 pages → matrix cells
export const ALIAS = {
  'proctoring.review': ['proctoring', 'review'],
  'interviews.override': ['interviews', 'approve'],
  'availability.edit_all': ['interviews', 'update', (s) => s !== 'assigned'],
  'availability.edit_own': ['interviews', 'update', (s) => s === 'assigned'],
};
