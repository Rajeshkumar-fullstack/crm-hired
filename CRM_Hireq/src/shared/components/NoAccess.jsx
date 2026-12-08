// Design "No access": shown when a role opens a page it may not use (section 4A).
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, errorText } from '../../api/client';
import { currentUser } from '../auth';
import { landingFor } from '../../modules/m1/landing';
import { Icon } from './ui';

const HOME = { '/dashboard': 'Go to my dashboard', '/interviews': 'Go to my interviews', '/portal': 'Go to my applications' };

export default function NoAccess({ text }) {
  const u = currentUser();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [sent, setSent] = useState('');
  const ask = () => api.post('/access-requests/', { page: pathname }).then(() => setSent('Request sent. Your Admin will see it in their notifications.')).catch((e) => setSent(errorText(e)));
  return (
    <div className="card flex flex-col items-center gap-3 py-14 text-center rise">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-3xl text-red-700"><Icon name="shield-lock" /></span>
      <h1 className="text-xl font-extrabold">You don’t have access to this page</h1>
      <p className="sub max-w-md">{text || (u.role === 'interviewer' ? 'Your role (Interviewer) can see only the candidates assigned to you. Ask your admin if you need more access.' : `Your role (${u.roleName}) can’t open this page. Ask your admin if you need more access.`)}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        <button className="btn-primary" onClick={() => nav(landingFor(u))}><Icon name="house" />{HOME[landingFor(u)] || 'Go to my home'}</button>
        {u.kind === 'staff' && <button className="btn-ghost" disabled={!!sent} onClick={ask}><Icon name="send" />Request access</button>}
      </div>
      {sent && <p role="status" className="text-sm font-semibold text-green-700">{sent}</p>}
    </div>
  );
}
