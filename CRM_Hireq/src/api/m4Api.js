// M4 API calls. Endpoint names agreed with Vignesh (backend) – keep in sync with Swagger.
import { api } from './client';

export const m4 = {
  // ---- Question bank (Admin, HR Manager, Recruiter) ----
  listQuestions: (params) => api.get('/m4/questions/', { params }).then((r) => r.data),
  bankSummary: () => api.get('/m4/questions/summary/').then((r) => r.data),
  createQuestion: (body) => api.post('/m4/questions/', body).then((r) => r.data),
  updateQuestion: (id, body) => api.put(`/m4/questions/${id}/`, body).then((r) => r.data),
  deleteQuestion: (id) => api.delete(`/m4/questions/${id}/`).then((r) => r.data),
  importQuestions: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post('/m4/questions/import/', fd).then((r) => r.data);
  },

  // ---- Test builder ----
  listJobs: () => api.get('/m4/jobs/').then((r) => r.data),
  listTests: () => api.get('/m4/tests/').then((r) => r.data),
  getTest: (id) => api.get(`/m4/tests/${id}/`).then((r) => r.data),
  saveTest: (id, body) => (id ? api.put(`/m4/tests/${id}/`, body) : api.post('/m4/tests/', body)).then((r) => r.data),
  publishTest: (id) => api.post(`/m4/tests/${id}/publish/`).then((r) => r.data),

  // ---- Candidate test (link token from the invite) ----
  getInvite: (token) => api.get(`/m4/attempts/invite/${token}/`).then((r) => r.data),
  faceMatch: (token, imageBlob) => {
    const fd = new FormData();
    fd.append('photo', imageBlob, 'live.jpg');
    return api.post(`/m4/attempts/invite/${token}/face-match/`, fd).then((r) => r.data);
  },
  startAttempt: (token, body) => api.post(`/m4/attempts/invite/${token}/start/`, body).then((r) => r.data),
  saveAnswer: (attemptId, body) => api.put(`/m4/attempts/${attemptId}/answer/`, body).then((r) => r.data),
  reportViolation: (attemptId, body) => api.post(`/m4/attempts/${attemptId}/violations/`, body).then((r) => r.data),
  uploadClip: (attemptId, violationId, { clip, screenshot }) => {
    const fd = new FormData();
    if (clip) fd.append('clip', clip, `violation-${violationId}.webm`);
    if (screenshot) fd.append('screenshot', screenshot, `violation-${violationId}.jpg`);
    return api.post(`/m4/attempts/${attemptId}/violations/${violationId}/clip/`, fd).then((r) => r.data);
  },
  submitAttempt: (attemptId) => api.post(`/m4/attempts/${attemptId}/submit/`).then((r) => r.data),

  // ---- Results, report and review (Admin, HR Manager, Recruiter) ----
  listAttempts: () => api.get('/m4/attempts/').then((r) => r.data),
  getReport: (attemptId) => api.get(`/m4/attempts/${attemptId}/report/`).then((r) => r.data),
  // Short-lived clip address from the file service; the backend logs every view (rule 6.5 audit)
  getClip: (attemptId, violationId) => api.get(`/m4/attempts/${attemptId}/violations/${violationId}/clip/`).then((r) => r.data),
  reviewQueue: () => api.get('/m4/reviews/', { params: { status: 'pending' } }).then((r) => r.data),
  saveReview: (attemptId, body) => api.post(`/m4/attempts/${attemptId}/review/`, body).then((r) => r.data),
};
