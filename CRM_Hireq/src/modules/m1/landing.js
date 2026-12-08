// Where each kind of user lands after signing in
import { ROLE_DEFAULTS } from '../../shared/permissions';

export function landingFor(user) {
  if (user.kind === 'candidate') return '/portal';
  if (user.kind === 'client') return '/client';
  const p = user.permissions || ROLE_DEFAULTS[user.role] || {};
  if (p.reports?.actions.includes('read')) return '/dashboard';
  return '/interviews';
}

// A "next" page from the sign-in link is used only when it belongs to the kind of account that signed in.
// (A guest sent from /dashboard who then picks the Client or Candidate tab goes to their own home,
// not back to a staff page that would bounce them to the login again.)
const CANDIDATE_AREA = /^\/(portal|test|interview|round2|careers)(\/|$)/;
const CLIENT_AREA = /^\/client(\/|$)/;
const NEVER = /^\/(login|setup|session-ended|portal\/login)(\/|$|\?)/;
export function afterSignIn(user, next) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || NEVER.test(next)) return landingFor(user);
  const path = next.split(/[?#]/)[0];
  const fits = user.kind === 'candidate' ? CANDIDATE_AREA.test(path)
    : user.kind === 'client' ? CLIENT_AREA.test(path)
      : !CANDIDATE_AREA.test(path) && !CLIENT_AREA.test(path) && path !== '/marketplace';
  return fits ? next : landingFor(user);
}
