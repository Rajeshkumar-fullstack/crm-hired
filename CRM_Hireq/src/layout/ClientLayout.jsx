// Client portal frame (design "Client portal · powered by HireIQ"): Candidates · Job requests ·
// Offers & joinings, "Raise job request" and the account menu. Clients sign in separately (3A) and
// can never open the staff screens; the API checks this again on every call.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { signOut } from '../shared/auth';
import { Icon } from '../shared/components/ui';
import useSession from './useSession';

const TABS = [['Candidates', '/client', true], ['Job requests', '/client/jobs'], ['Offers & joinings', '/client/offers']];

export default function ClientLayout() {
  const { user, ok, out } = useSession('client');
  if (!ok) return <Navigate to={out} replace />;
  const tab = ({ isActive }) => `whitespace-nowrap rounded-lg px-3.5 py-2 text-[15px] font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:text-brand-600'}`;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-4 px-4 sm:px-8">
          <Link to="/client" className="flex flex-none items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-ctl bg-brand-600 text-lg font-extrabold text-white">Z</span>
            <div><div className="font-extrabold leading-tight">Zenith Tech</div><div className="whitespace-nowrap text-xs text-muted">Client portal · powered by HireIQ</div></div>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Client portal">
            {TABS.map(([l, to, end]) => <NavLink key={to} to={to} end={end} className={tab}>{l}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-2.5">
            <Link to="/client/jobs/new" className="btn-primary h-11" aria-label="Raise job request"><Icon name="plus-lg" /><span className="hidden sm:inline">Raise job request</span></Link>
            <AccountMenu user={user} />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-line px-3 py-2 md:hidden" aria-label="Client portal sections">
          {TABS.map(([l, to, end]) => <NavLink key={to} to={to} end={end} className={tab}>{l}</NavLink>)}
        </nav>
      </header>
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 px-4 py-6 sm:px-8 sm:py-7"><Outlet /></main>
      <footer className="py-6 text-center text-xs text-muted">Zenith Tech · You see only your own jobs and the candidates our recruiters share with you.</footer>
    </div>
  );
}

function AccountMenu({ user }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const nav = useNavigate();
  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label="Your account"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-700">{user.initials}</button>
      {open && (
        <div role="menu" className="absolute right-0 top-13 z-30 w-60 rounded-xl border border-line bg-white p-1.5 shadow-lift">
          <div className="px-3 py-2"><div className="text-sm font-bold">{user.name}</div><div className="text-xs text-muted">{user.client} · {user.email}</div></div>
          <button role="menuitem" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
            onClick={() => { signOut(); nav('/login?as=client', { replace: true }); }}><Icon name="box-arrow-right" />Sign out</button>
        </div>
      )}
    </div>
  );
}
