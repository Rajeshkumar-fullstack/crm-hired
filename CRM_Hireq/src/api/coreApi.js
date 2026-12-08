// API calls for M1 (login, settings), M2 (jobs, career page, apply) and M3 (candidates, screening).
// Paths match the Swagger contract in the README; the mock adapter serves them until Django is ready.
import { api } from './client';

const get = (url, params) => api.get(url, { params }).then((r) => r.data);
const post = (url, data) => api.post(url, data).then((r) => r.data);
const put = (url, data) => api.put(url, data).then((r) => r.data);
const patch = (url, data) => api.patch(url, data).then((r) => r.data);
const del = (url) => api.delete(url).then((r) => r.data);

export const auth = {
  login: (kind, email, password) => post('/auth/login/', { kind, email, password }),
  secondFactor: (ticket, method, extra) => post('/auth/second-factor/', { ticket, method, ...extra }),
  passkey: (kind, user_id, assertion) => post('/auth/passkey/', { kind, user_id, assertion }),
  passkeyAccounts: (kind) => get('/auth/passkeys/', { kind }),
  totp: (kind, email, code) => post('/auth/totp/', { kind, email, code }),
  me: () => get('/auth/me/'),
  checkSetup: (code) => post('/auth/setup/check/', { code }),
  completeSetup: (body) => post('/auth/setup/complete/', body),
};

export const settings = {
  company: () => get('/settings/company/'),
  saveCompany: (b) => put('/settings/company/', b),
  users: (role) => get('/users/', role ? { role } : undefined),
  invite: (b) => post('/users/', b),
  updateUser: (id, b) => patch(`/users/${id}/`, b),
  newSetupCode: (id) => post(`/users/${id}/setup-code/`),
  roles: () => get('/roles/'),
  saveRole: (role, perms) => put(`/roles/${role}/`, perms),
  templates: () => get('/templates/'),
  saveTemplate: (id, b) => put(`/templates/${id}/`, b),
  testTemplate: (id) => post(`/templates/${id}/test/`),
  integrations: () => get('/integrations/'),
  setIntegration: (key, connected) => post(`/integrations/${key}/`, { connected }),
  notifyPrefs: () => get('/settings/notifications/'),
  saveNotifyPrefs: (b) => put('/settings/notifications/', b),
  audit: (params) => get('/audit/', params),
  subscription: () => get('/subscription/'),
};

export const marketplace = {
  subscription: (token) => get('/marketplace/subscription/', { token }),
  activate: (token) => post('/marketplace/activate/', { token }),
};

export const home = {
  dashboard: () => get('/dashboard/'),
  reports: (params) => get('/reports/', params),
  exportReport: (format) => post('/reports/export/', { format }),
  notifications: () => get('/notifications/'),
  markRead: (b) => post('/notifications/read/', b),
  search: (q) => get('/search/', { q }),
};

export const jobsApi = {
  list: (params) => get('/jobs/', params),
  get: (id) => get(`/jobs/${id}/`),
  create: (b) => post('/jobs/', b),
  update: (id, b) => put(`/jobs/${id}/`, b),
  approve: (id) => post(`/jobs/${id}/approve/`),
  sendBack: (id, comment) => post(`/jobs/${id}/send-back/`, { comment }),
  setStatus: (id, b) => post(`/jobs/${id}/status/`, b),
  remove: (id) => del(`/jobs/${id}/`),
  blind: (id, on) => post(`/jobs/${id}/blind/`, { on }),
  board: (id) => get(`/board/${id}/`),
};

export const careers = {
  jobs: (params) => get('/public/jobs/', params),
  job: (id) => get(`/public/jobs/${id}/`),
  check: (b) => post('/public/apply/check/', b),
  apply: (b) => post('/public/apply/', b),
};

export const candidatesApi = {
  list: (params) => get('/candidates/', params),
  get: (id) => get(`/candidates/${id}/`),
  override: (id, b) => post(`/candidates/${id}/override/`, b),
  pool: (id, b) => post(`/candidates/${id}/pool/`, b),
  move: (id) => post(`/candidates/${id}/move/`),
  share: (ids) => post('/candidates/share/', { ids }),
  compare: (ids) => get('/candidates/compare/', { ids: ids.join(',') }),
  fakeList: () => get('/candidates/fake-cv/'),
  fakeReview: (id, b) => post(`/candidates/${id}/fake-review/`, b),
  bulkUpload: (job_id, files) => post('/candidates/bulk-upload/', { job_id, files }),
  create: (b) => post('/candidates/', b),
};

export const portal = {
  me: () => get('/portal/me/'),
  exportData: () => post('/portal/export/'),
  requestDelete: () => post('/portal/delete-request/'),
  updates: () => get('/portal/updates/'),
  rounds: () => get('/portal/rounds/'),
  hrSlots: (id) => get(`/portal/applications/${id}/hr-slots/`),
  hrReschedule: (id, start) => post(`/portal/applications/${id}/hr-reschedule/`, { start }),
  offers: () => get('/portal/offers/'),
  acceptOffer: (id, assertion) => post(`/portal/offers/${id}/accept/`, { assertion }),
  rejectOffer: (id, reason) => post(`/portal/offers/${id}/reject/`, { reason }),
  documents: () => get('/portal/documents/'),
  uploadDocument: (id, key, file) => { const fd = new FormData(); fd.append('file', file, file.name); return api.post(`/portal/documents/${id}/${key}/`, fd, { timeout: 120000 }).then((r) => r.data); },
  profile: () => get('/portal/profile/'),
  saveProfile: (b) => patch('/portal/profile/', b),
  addPasskey: (credential) => post('/portal/passkey/', { credential }),
};

export const jobsExtra = {
  defaults: () => get('/jobs/defaults/'),
  draftDescription: (f) => post('/jobs/draft-description/', f),
  clientApproval: (id, reference) => post(`/jobs/${id}/client-approval/`, { reference }),
  requests: () => get('/job-requests/'),
};

// Client portal (agency clients): own jobs, shared candidates, job requests, offers and joinings
export const clientPortal = {
  summary: () => get('/client/summary/'),
  candidates: (params) => get('/client/candidates/', params),
  candidate: (id) => get(`/client/candidates/${id}/`),
  decide: (id, decision, comment) => post(`/client/candidates/${id}/decision/`, { decision, comment }),
  comment: (id, text) => post(`/client/candidates/${id}/comments/`, { text }),
  jobs: () => get('/client/jobs/'),
  approveJob: (id) => post(`/client/jobs/${id}/approve/`),
  requestJob: (b) => post('/client/job-requests/', b),
  offers: () => get('/client/offers/'),
};

// M7 client administration; live endpoints require backend confirmation.
export const m7Clients = { list: () => get("/m7/clients/"), invite: b => post("/m7/clients/", b), remove: id => del(`/m7/clients/${id}/`) };

export const m7Hiring = { remove: (kind, id) => del(`/m7/${kind}/${id}/`), feedback:(id,b)=>post(`/m7/candidates/${id}/feedback/`,b), offer:(id,b)=>post(`/m7/candidates/${id}/offer/`,b), documents:(id,b)=>post(`/m7/candidates/${id}/documents/`,b) };
