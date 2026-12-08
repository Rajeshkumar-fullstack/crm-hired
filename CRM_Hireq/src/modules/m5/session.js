// Keeps the camera stream and the started interview in memory between the consent page and the
// interview room (streams cannot go in the URL or storage). A refresh resumes through the start API.
export const interviewSession = { token: null, cam: null, session: null, invite: null };

export function clearInterviewSession() {
  interviewSession.cam?.getTracks().forEach((t) => t.stop());
  Object.assign(interviewSession, { cam: null, session: null });
}

// The finish result is kept for this browser tab, so the "Interview finished" page survives a refresh.
export function saveInterviewResult(token, result) {
  sessionStorage.setItem(`m5-result-${token}`, JSON.stringify({ ...result, candidate: interviewSession.invite?.candidate, job: interviewSession.invite?.job }));
}
export function loadInterviewResult(token) {
  try { return JSON.parse(sessionStorage.getItem(`m5-result-${token}`) || 'null'); } catch { return null; }
}
