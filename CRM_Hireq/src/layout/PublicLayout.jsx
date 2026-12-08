// Public career site frame (design "Career page"): company header, open roles, candidate login.
import { Link, NavLink, Outlet } from 'react-router-dom';
import { currentUser } from '../shared/auth';

export default function PublicLayout() {
  const u = currentUser();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-8">
          <Link to="/careers" className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-brand-900 text-lg font-extrabold text-white">Z</span><span className="whitespace-nowrap font-extrabold">Zenith Tech<span className="hidden font-semibold text-muted sm:inline"> · Careers</span></span></Link>
          <nav className="flex items-center gap-1 text-sm font-bold sm:gap-3">
            <NavLink to="/careers" end className={({ isActive }) => `hidden rounded-lg px-3 py-2 sm:block ${isActive ? 'text-brand-600' : 'text-slate-600'}`}>Open roles</NavLink>
            {u.kind === 'candidate' ? <Link to="/portal" className="btn-ghost h-10">My applications</Link> : <Link to="/portal/login" className="btn-ghost h-10">Candidate login</Link>}
          </nav>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-5 px-4 py-6 sm:px-8 sm:py-8"><Outlet /></main>
      <footer className="border-t border-line bg-white py-5 text-center text-xs text-muted">Zenith Tech · We never ask for money or send OTPs. Your data is used only for hiring (DPDP Act 2023).</footer>
    </div>
  );
}
