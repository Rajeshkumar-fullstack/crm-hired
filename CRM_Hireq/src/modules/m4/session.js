// Keeps the live media streams and the started attempt in memory between
// the pre-check page and the test page (streams cannot go in the URL or storage).
export const testSession = { token: null, cam: null, screen: null, attempt: null, invite: null };

export function clearSession() {
  testSession.cam?.getTracks().forEach((t) => t.stop());
  testSession.screen?.getTracks().forEach((t) => t.stop());
  Object.assign(testSession, { cam: null, screen: null, attempt: null });
}

// The submit result is kept for this browser tab, so the "Test submitted" page survives a refresh.
export function saveResult(token, result) {
  sessionStorage.setItem(`m4-result-${token}`, JSON.stringify({ ...result, candidate: testSession.invite?.candidate, job: testSession.invite?.job }));
}
export function loadResult(token) {
  try { return JSON.parse(sessionStorage.getItem(`m4-result-${token}`) || 'null'); } catch { return null; }
}
