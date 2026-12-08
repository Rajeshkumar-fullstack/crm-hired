// Shared staff app layout (M1, Karan Raja): sidebar, header with search, notifications and the user
// menu, phone bottom bar. Menu items follow the signed-in role's permissions (section 4A).
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../shared/components/ui';
import { can, signOut } from '../shared/auth';
import useSession from './useSession';
import NotificationBell from '../modules/m1/components/NotificationBell';
import { home } from '../api/coreApi';
import GlobalSearch from '../modules/m1/components/GlobalSearch';

const NAV = [
  ['house', 'Dashboard', '/dashboard', 'reports.read'], ['briefcase', 'Jobs', '/jobs', 'jobs.read'], ['people', 'Candidates', '/candidates', 'candidates.read'],
  ['kanban', 'Shortlist board', '/board', 'candidates.update'], ['ui-checks', 'Assessments', '/assessments', 'assessments.read'],
  ['shield-check', 'Proctoring', '/proctoring/review', 'proctoring.read'], ['camera-video', 'Interviews', '/interviews', 'interviews.read'],
  ['camera-video', 'HR interviews', '/m7/interviews', 'interviews.read'], ['file-earmark-text', 'Offers', '/m7/offers', 'offers.read'], ['person-check', 'Onboarding', '/m7/onboarding', 'onboarding.read'],
  ['building', 'Client portal', '/m7/clients', 'users.read'], ['bar-chart', 'Reports', '/reports', 'reports.read'], ['gear', 'Settings', '/settings', 'users.read'],
];
// Page titles for the header (longest prefix wins)
const TITLES = [
  ['/m7/interviews', 'HR Interviews', 'Manage HR interviews and candidate decisions'],
  ['/m7/offers', 'Offers', 'Manage offer letters and approvals'],
  ['/m7/onboarding', 'Onboarding', 'Manage candidate documents and onboarding'],
  ['/m7/clients', 'Client Setup', 'Manage client invitations and portal access'],
  ['/dashboard', 'Dashboard'], ['/jobs/new', 'Jobs', 'Create a job'], ['/jobs', 'Jobs', 'All jobs'], ['/candidates/fake-cv', 'Candidates', 'Fake CV review'],
  ['/candidates/compare', 'Candidates', 'Compare candidates'], ['/candidates', 'Candidates', 'All candidates and talent pool'], ['/board', 'Shortlist board'],
  ['/assessments/round2', 'Assessments', 'Round 2 · coding and practical tests'], ['/assessments', 'Assessments', 'Aptitude tests'], ['/proctoring', 'Proctoring', 'Integrity review'], ['/interviews', 'Interviews', 'Scheduling and AI interview'],
  ['/reports', 'Reports', 'Hiring analytics'], ['/settings', 'Settings'], ['/notifications', 'Notifications'],
];

export default function StaffLayout() {
  const { user, ok, out } = useSession('staff');
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  const [copilot, setCopilot] = useState(null);
  useEffect(() => { if (ok && can('reports.read') && can('candidates.update')) home.dashboard().then((d) => setCopilot(d.kpis)).catch(() => {}); }, [ok, pathname]);
  if (!ok) return <Navigate to={out} replace />;

  const items = NAV.filter(([, , , perm]) => can(perm));
  const [, title, sub] = TITLES.find(([p]) => pathname.startsWith(p)) || ['', 'HireIQ'];
  const today = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date());
  // Phone bar (design): Home · Jobs · Candidates · More
  const mobile = ['Dashboard', 'Jobs', 'Candidates'].map((l) => items.find((i) => i[1] === l)).filter(Boolean);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[248px] flex-none flex-col self-start overflow-y-auto border-r border-line bg-white px-4 py-5 lg:flex">
        <Link to="/dashboard" className="mb-6 flex items-center gap-2.5 px-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-brand-600 text-white"><Icon name="stars" /></span>
          <div><div className="font-extrabold leading-tight">HireIQ</div><div className="text-xs text-muted">AI Recruitment CRM</div></div>
        </Link>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {items.map(([icon, label, to]) => (to ? (
            <NavLink key={label} to={to} className={({ isActive }) => `flex items-center gap-3 rounded-ctl px-3 py-2.5 text-[15px] font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-brand-50 hover:text-brand-600'}`}>
              <Icon name={icon} />{label}
            </NavLink>
          ) : (
            <span key={label} className="flex items-center gap-3 rounded-ctl px-3 py-2.5 text-[15px] font-semibold text-slate-400" title="Built by the M7 team"><Icon name={icon} />{label}</span>
          )))}
        </nav>
        {can('candidates.update') && (
          <div className="mt-auto rounded-card bg-brand-900 p-4 text-white">
            <div className="flex items-center gap-2 text-sm font-extrabold"><span className="h-2 w-2 rounded-full bg-sky-400" />AI Copilot</div>
            <p className="mt-1.5 text-xs text-blue-100">{copilot ? `${copilot.applied_today} CVs screened today · ${copilot.review} wait for your review` : 'CVs between 40% and 59% wait for your review.'}</p>
            <Link to="/candidates?status=recruiter_review" className="mt-3 flex h-9 items-center justify-center rounded-lg bg-white text-sm font-bold text-brand-700">Open review queue</Link>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[76px] flex-none items-center justify-between gap-3 border-b border-line bg-white px-4 lg:px-8">
          <div className="min-w-0">
            <div className="truncate text-lg font-extrabold leading-tight">{title}</div>
            <div className="truncate text-xs text-muted">{sub || today}</div>
          </div>
          <div className="flex items-center gap-2.5">
            <GlobalSearch />
            <NotificationBell />
            <UserMenu user={user} />
          </div>
        </header>
        <main className="flex flex-1 flex-col gap-5 px-4 pb-28 pt-5 sm:px-8 sm:pb-10 sm:pt-7"><Outlet /></main>
        <nav className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-white lg:hidden" style={{ gridTemplateColumns: `repeat(${mobile.length + 1}, minmax(0, 1fr))` }} aria-label="Phone menu">
          {mobile.map(([icon, label, to]) => (
            <NavLink key={label} to={to} className={({ isActive }) => `flex h-[68px] flex-col items-center justify-center gap-1 text-xs font-bold ${isActive ? 'text-brand-600' : 'text-slate-500'}`}>
              <Icon name={icon} className="text-lg" />{label === 'Dashboard' ? 'Home' : label}
            </NavLink>
          ))}
          <button onClick={() => setMore(true)} className="flex h-[68px] flex-col items-center justify-center gap-1 text-xs font-bold text-slate-500"><Icon name="three-dots" className="text-lg" />More</button>
        </nav>
        {more && (
          <div className="fixed inset-0 z-40 flex items-end bg-slate-900/40 lg:hidden" onClick={() => setMore(false)} role="dialog" aria-label="More">
            <div className="w-full rounded-t-2xl bg-white p-4 pb-8" onClick={(e) => e.stopPropagation()}>
              <div className="grid grid-cols-3 gap-2">
                {items.filter(([, , to]) => to).map(([icon, label, to]) => (
                  <NavLink key={label} to={to} onClick={() => setMore(false)} className="flex flex-col items-center gap-1 rounded-xl border border-line px-2 py-3 text-center text-xs font-bold"><Icon name={icon} className="text-lg text-brand-600" />{label}</NavLink>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function UserMenu({ user }) {
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2.5" aria-haspopup="menu" aria-expanded={open} aria-label="Your account">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-[13px] font-extrabold text-white">{user.initials}</span>
        <span className="hidden text-left sm:block"><span className="block text-sm font-bold">{user.name}</span><span className="block text-xs text-muted">{user.roleName}</span></span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-30 w-56 rounded-xl border border-line bg-white p-1.5 shadow-lift">
          <div className="px-3 py-2 text-xs text-muted">{user.email}</div>
          {can('users.read') && <button role="menuitem" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-brand-50" onClick={() => { setOpen(false); nav('/settings'); }}><Icon name="gear" />Settings</button>}
          <button role="menuitem" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50" onClick={() => { signOut(); nav('/login', { replace: true }); }}><Icon name="box-arrow-right" />Sign out</button>
        </div>
      )}
    </div>
  );
}
