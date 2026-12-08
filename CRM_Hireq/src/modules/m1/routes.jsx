// M1 routes: sign in, first-time setup, dashboard, notifications, reports and settings.
import { lazy, Suspense } from 'react';
import { Navigate, Route } from 'react-router-dom';
import Allow from '../../shared/components/Allow';
import StateView from '../../shared/components/StateView';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Reports = lazy(() => import('./pages/Reports'));
const SettingsLayout = lazy(() => import('./pages/settings/SettingsLayout'));
const Company = lazy(() => import('./pages/settings/Company'));
const Users = lazy(() => import('./pages/settings/Users'));
const Roles = lazy(() => import('./pages/settings/Roles'));
const Templates = lazy(() => import('./pages/settings/Templates'));
const Audit = lazy(() => import('./pages/settings/Audit'));
const Integrations = lazy(() => import('./pages/settings/More').then((m) => ({ default: m.Integrations })));
const NotifySettings = lazy(() => import('./pages/settings/More').then((m) => ({ default: m.NotifySettings })));
const Subscription = lazy(() => import('./pages/settings/More').then((m) => ({ default: m.Subscription })));

const page = (el) => <Suspense fallback={<StateView kind="loading" />}>{el}</Suspense>;

export const m1Routes = {
  staff: [
    <Route key="dash" element={<Allow perm="reports.read" />}>
      <Route path="/dashboard" element={page(<Dashboard />)} />
      <Route path="/reports" element={page(<Reports />)} />
    </Route>,
    <Route key="notes" path="/notifications" element={page(<Notifications />)} />,
    <Route key="set" element={<Allow perm="users.read" />}>
      <Route path="/settings" element={page(<SettingsLayout />)}>
        <Route index element={<Navigate to="/settings/company" replace />} />
        <Route path="company" element={page(<Company />)} />
        <Route path="users" element={page(<Users />)} />
        <Route path="roles" element={page(<Roles />)} />
        <Route path="templates" element={page(<Templates />)} />
        <Route path="integrations" element={page(<Integrations />)} />
        <Route path="notifications" element={page(<NotifySettings />)} />
        <Route path="subscription" element={page(<Subscription />)} />
        <Route element={<Allow perm="audit.read" />}><Route path="audit" element={page(<Audit />)} /></Route>
      </Route>
    </Route>,
  ],
};
