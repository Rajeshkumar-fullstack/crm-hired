// M5 API calls (scheduling and AI interview, Round 1). Agree with Vishnuvardhan and keep in sync with Swagger.
import { api } from './client';

const d = (r) => r.data;

export const m5 = {
  // ---- Staff: calendar and scheduling ----
  listInterviews: (from, to) => api.get('/m5/interviews/', { params: { from, to } }).then(d),
  waitingInvites: () => api.get('/m5/invites/', { params: { status: 'waiting' } }).then(d),
  readyCandidates: () => api.get('/m5/candidates/ready/').then(d),
  staffSlots: (kind, from) => api.get('/m5/slots/', { params: { kind, from } }).then(d),
  schedule: (body) => api.post('/m5/interviews/', body).then(d),

  // ---- Staff: interviewer availability ----
  getAvailability: (week) => api.get('/m5/availability/', { params: { week } }).then(d),
  saveAvailability: (body) => api.put('/m5/availability/', body).then(d),

  // ---- Staff: scorecard ----
  getScorecard: (id) => api.get(`/m5/scorecards/${id}/`).then(d),
  // Short-lived address from the file service; the backend logs every view (rule 6.5 audit)
  getRecording: (id) => api.get(`/m5/scorecards/${id}/recording/`).then(d),
  overrideResult: (id, body) => api.post(`/m5/scorecards/${id}/override/`, body).then(d),
  addFeedback: (id, body) => api.post(`/m5/scorecards/${id}/feedback/`, body).then(d),

  // ---- Candidate (link token from the invite) ----
  getInvite: (token) => api.get(`/m5/invites/${token}/`).then(d),
  inviteSlots: (token, from) => api.get(`/m5/invites/${token}/slots/`, { params: { from } }).then(d),
  book: (token, body) => api.post(`/m5/invites/${token}/book/`, body).then(d),
  faceMatch: (token, imageBlob) => {
    const fd = new FormData();
    fd.append('photo', imageBlob, 'live.jpg');
    return api.post(`/m5/invites/${token}/face-match/`, fd).then(d);
  },
  startInterview: (token, body) => api.post(`/m5/invites/${token}/start/`, body).then(d),
  sendAnswer: (sessionId, body) => api.post(`/m5/sessions/${sessionId}/answers/`, body).then(d),
  uploadChunk: (sessionId, index, chunk) => {
    const fd = new FormData();
    fd.append('index', String(index));
    fd.append('chunk', chunk, `part-${index}.webm`);
    return api.post(`/m5/sessions/${sessionId}/recording/`, fd, { timeout: 60000 }).then(d);
  },
  finishInterview: (sessionId) => api.post(`/m5/sessions/${sessionId}/finish/`).then(d),
};
