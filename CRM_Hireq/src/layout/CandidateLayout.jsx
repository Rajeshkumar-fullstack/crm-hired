// Candidate portal frame. Tests and interviews open only for a signed-in candidate (section 3A): the
// email / WhatsApp link brings them here and they sign in with password + passkey first.
import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { signOut } from '../shared/auth';
import { Icon } from '../shared/components/ui';
import useSession from './useSession';

// After "Sign out" the candidate goes to the main sign-in page, not the candidate-only login
const SIGNED_OUT = '/login?as=staff&next=%2Fdashboard';

const MENU = [['house', 'Home', '/portal'], ['camera-video', 'Tests & interviews', '/portal/interviews', 'Tests'], ['envelope-paper', 'Offers', '/portal/offers'],
  ['folder-check', 'Documents', '/portal/documents'], ['person', 'Profile', '/portal/profile']];

export default function CandidateLayout() {
  const { user, ok, out } = useSession('candidate');
  const { pathname } = useLocation();
  // Set together with signOut() in one click, so the redirect below goes here and not to `out`
  const [leaving, setLeaving] = useState(null);
  if (!ok) return <Navigate to={leaving || out} replace />;
  const inRoom = /\/(live)$/.test(pathname); // no menu during a live test or interview
  const wide = /^\/round2\/[^/]+\/live$/.test(pathname); // the Round 2 code editor needs the full width
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex min-h-[68px] max-w-[1120px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-8">
          <Link to="/portal" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-brand-900 font-extrabold text-white">Z</span>
            <div><div className="font-extrabold leading-tight">Zenith Tech</div><div className="text-xs text-muted">Candidate portal</div></div>
          </Link>
          {!inRoom && (
            <nav className="flex items-center gap-1 text-sm font-bold" aria-label="Portal">
              {MENU.map(([, label, to]) => <NavLink key={to} to={to} end={to === '/portal'} className={({ isActive }) => `hidden rounded-lg px-3 py-2 lg:block ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-brand-50'}`}>{label}</NavLink>)}
              <NavLink to="/careers" className="rounded-lg px-3 py-2 text-slate-600">Open jobs</NavLink>
              <span className="ml-2 hidden items-center gap-2 sm:flex"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-[13px] font-extrabold text-brand-700" title={user.name}>{user.initials}</span></span>
              <button className="rounded-lg px-3 py-2 text-slate-600" onClick={() => { setLeaving(SIGNED_OUT); signOut(); }}><Icon name="box-arrow-right" /><span className="sr-only sm:not-sr-only sm:ml-1">Sign out</span></button>
            </nav>
          )}
        </div>
      </header>
      <main className={`mx-auto flex w-full ${wide ? 'max-w-[1440px]' : 'max-w-[1120px]'} flex-1 flex-col gap-5 px-4 py-6 sm:px-8 sm:py-7 ${inRoom ? '' : 'max-lg:pb-24'}`}><Outlet /></main>
      {!inRoom && (
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white lg:hidden" aria-label="Phone menu">
          {MENU.map(([icon, label, to, short]) => (
            <NavLink key={to} to={to} end={to === '/portal'} aria-label={label} className={({ isActive }) => `flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${isActive ? 'text-brand-600' : 'text-muted'}`}><Icon name={icon} className="text-lg" />{short || label}</NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
