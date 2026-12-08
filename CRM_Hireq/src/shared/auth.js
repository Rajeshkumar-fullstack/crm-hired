// M1 sign-in state for the browser: the signed-in user (staff, candidate or client), their permissions
// (from role_permissions, sent by the login API), the JWT and the 30-minute idle timeout.
// The frontend only hides buttons and pages; every API checks login, role and company again (section 4A).
import { ALIAS, ROLE_NAME, SPECIAL } from './permissions';

const KEY = 'hireiq-session';
export const IDLE_MS = 30 * 60 * 1000;

let cache = null;
function read() {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { cache = null; }
  return cache;
}
function write(s) {
  cache = s;
  if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event('hireiq-auth'));
}

// Saves what the login API returned: { access, user: { id, kind, name, initials, role, person_id, permissions } }
export function signIn({ access, user }) {
  ended = false;
  localStorage.setItem('access_token', access);
  write({ user, at: Date.now(), last: Date.now() });
}
export function signOut() { localStorage.removeItem('access_token'); write(null); }
// Signed out by the 30-minute idle rule: the layouts then show "Your session has ended", not the login page
let ended = false;
export function endSession() { ended = true; signOut(); }
export const sessionWasEnded = () => ended;
export function clearEnded() { ended = false; }
export function updateUser(patch) { const s = read(); if (s) write({ ...s, user: { ...s.user, ...patch } }); }

export function session() { return read(); }
export function isIdle() { const s = read(); return !!s && Date.now() - s.last > IDLE_MS; }
export function touch() { const s = read(); if (s && Date.now() - s.last > 15000) { s.last = Date.now(); localStorage.setItem(KEY, JSON.stringify(s)); } }

const GUEST = { id: null, kind: 'guest', role: 'guest', name: 'Guest', initials: '?', roleName: 'Guest', person_id: null, permissions: {} };
export function currentUser() {
  const u = read()?.user;
  return u ? { ...u, roleName: ROLE_NAME[u.role] || u.role } : GUEST;
}
export const isStaff = () => currentUser().kind === 'staff';

// can('jobs.create'), can('screening.override'), can('tests.set_terminate') …
export function can(perm) {
  const u = currentUser();
  if (SPECIAL[u.role]?.includes(perm)) return true;
  let [mod, action, test] = perm.split('.');
  if (ALIAS[perm]) [mod, action, test] = ALIAS[perm];
  const cell = u.permissions?.[mod];
  if (!cell || !cell.actions.includes(action)) return false;
  return typeof test === 'function' ? test(cell.scope) : true;
}
export const scopeOf = (mod) => currentUser().permissions?.[mod]?.scope || 'none';
