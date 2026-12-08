// M6 API calls (Round 2: coding and practical tests). Agree with Sriram (assessments, coding_problems, test_cases,
// submissions, Judge0, plagiarism check, Round 2 evaluation) and keep in sync with Swagger.
// The browser never runs candidate code: "Run" and "Finish" go to the backend, which runs Judge0.
import { api } from './client';

const d = (r) => r.data;

export const m6 = {
  // ---- Staff: assessment library ----
  library: (params) => api.get('/m6/assessments/', { params }).then(d),
  assessment: (id) => api.get(`/m6/assessments/${id}/`).then(d),
  eligible: () => api.get('/m6/eligible/').then(d),
  invite: (body) => api.post('/m6/invites/', body).then(d),

  // ---- Staff: results, report, plagiarism review ----
  submissions: (state) => api.get('/m6/submissions/', { params: { state } }).then(d),
  report: (id) => api.get(`/m6/submissions/${id}/`).then(d),
  review: (id, body) => api.post(`/m6/submissions/${id}/review/`, body).then(d),

  // ---- Candidate (link from the portal; signed in as the candidate) ----
  getInvite: (token) => api.get(`/m6/invites/${token}/`).then(d),
  start: (token, body) => api.post(`/m6/invites/${token}/start/`, body).then(d),
  attempt: (id) => api.get(`/m6/attempts/${id}/`).then(d),
  saveDraft: (id, key, body) => api.put(`/m6/attempts/${id}/tasks/${key}/`, body).then(d),
  run: (id, key, body) => api.post(`/m6/attempts/${id}/tasks/${key}/run/`, body, { timeout: 60000 }).then(d),
  submitTask: (id, key, body) => api.post(`/m6/attempts/${id}/tasks/${key}/submit/`, body).then(d),
  projectLink: (id, key, githubUrl) => api.post(`/m6/attempts/${id}/tasks/${key}/project/`, { github_url: githubUrl }).then(d),
  projectZip: (id, key, file, onUploadProgress) => {
    const fd = new FormData();
    fd.append('file', file, file.name);
    return api.post(`/m6/attempts/${id}/tasks/${key}/project/`, fd, { timeout: 120000, onUploadProgress }).then(d);
  },
  logEvent: (id, body) => api.post(`/m6/attempts/${id}/events/`, body).then(d),
  finish: (id) => api.post(`/m6/attempts/${id}/finish/`).then(d),
};
