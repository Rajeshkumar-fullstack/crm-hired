// Settings (design "Settings"): one page with tabs. Admin edits; HR Manager can look but not change.
import { NavLink, Outlet } from 'react-router-dom';
import { can } from '../../../../shared/auth';
import { Icon, PageHeader } from '../../../../shared/components/ui';

const TABS = [
  ['company', 'Company', 'building'], ['users', 'Users', 'people'], ['roles', 'Roles & permissions', 'shield-lock'], ['templates', 'Templates', 'envelope'],
  ['integrations', 'Integrations', 'plug'], ['notifications', 'Notifications', 'bell'], ['audit', 'Audit log', 'journal-text', 'audit.read'], ['subscription', 'Subscription', 'credit-card'],
];

export default function SettingsLayout() {
  return (
    <>
      <PageHeader title="Settings" sub={can('settings.edit') ? 'Company, people, permissions and tools' : 'You can view these settings. Only the Admin can change them.'} />
      <nav className="-mx-4 flex gap-1 relative overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0" aria-label="Settings sections">
        {TABS.filter((t) => !t[3] || can(t[3])).map(([to, label, icon]) => (
          <NavLink key={to} to={`/settings/${to}`} className={({ isActive }) => `flex flex-none items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-bold ${isActive ? 'border-brand-600 text-brand-700' : 'border-transparent text-muted hover:text-ink'}`}><Icon name={icon} />{label}</NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}

export function ReadOnlyNote() {
  if (can('settings.edit')) return null;
  return <p className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600"><Icon name="lock" /> View only · ask the Admin to change this.</p>;
}
