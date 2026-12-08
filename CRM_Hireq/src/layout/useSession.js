// Keeps the signed-in session alive while the person works and ends it after 30 idle minutes.
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { currentUser, endSession, isIdle, sessionWasEnded, signOut, touch, updateUser } from '../shared/auth';
import { auth } from '../api/coreApi';

export default function useSession(kind) {
  const loc = useLocation();
  const [, bump] = useState(0);
  const user = currentUser();
  const ok = user.kind === kind;

  useEffect(() => {
    const h = () => bump((n) => n + 1);
    window.addEventListener('hireiq-auth', h);
    return () => window.removeEventListener('hireiq-auth', h);
  }, []);

  useEffect(() => {
    if (!ok) return undefined;
    const end = () => {
      if (isIdle()) endSession(); // the layout re-renders signed out and sends the person to `out`
    };
    end();
    const act = () => touch();
    const ev = ['pointerdown', 'keydown', 'scroll'];
    ev.forEach((e) => window.addEventListener(e, act, { passive: true }));
    const id = setInterval(end, 30000);
    return () => { ev.forEach((e) => window.removeEventListener(e, act)); clearInterval(id); };
  }, [ok]);

  // Permissions come from role_permissions: refresh them once per visit (Admin may have changed them)
  useEffect(() => {
    if (!ok) return;
    auth.me().then((u) => updateUser({ permissions: u.permissions, name: u.name })).catch((e) => {
      if (e?.response?.status === 401) signOut(); // the layout then sends the person to sign in
    });
  }, [ok]);

  const next = loc.pathname + loc.search;
  const login = kind === 'candidate' ? '/portal/login' : `/login?as=${kind}`;
  // Where a signed-out visitor goes: the "session ended" page after the idle timeout, otherwise sign-in
  const out = sessionWasEnded() ? `/session-ended?as=${kind}&next=${encodeURIComponent(next)}`
    : `${login}${login.includes('?') ? '&' : '?'}next=${encodeURIComponent(next)}`;
  return { user, ok, next, out };
}
