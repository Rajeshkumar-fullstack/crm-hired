// M2 routes: jobs (staff), the public career page and apply. The candidate portal is in modules/portal.
import { lazy, Suspense } from 'react';
import { Route } from 'react-router-dom';
import Allow from '../../shared/components/Allow';
import StateView from '../../shared/components/StateView';
import ByPath from '../../shared/components/ByPath';

const JobsList = lazy(() => import('./pages/JobsList'));
const JobForm = lazy(() => import('./pages/JobForm'));
const JobDetail = lazy(() => import('./pages/JobDetail'));
const JobApprove = lazy(() => import('./pages/JobApprove'));
const Careers = lazy(() => import('./pages/Careers'));
const CareerJob = lazy(() => import('./pages/CareerJob'));
const Apply = lazy(() => import('./pages/Apply'));

const page = (el) => <Suspense fallback={<StateView kind="loading" />}><ByPath>{el}</ByPath></Suspense>;

export const m2Routes = {
  staff: [
    <Route key="jr" element={<Allow perm="jobs.read" />}>
      <Route path="/jobs" element={page(<JobsList />)} />
      <Route path="/jobs/:id" element={page(<JobDetail />)} />
    </Route>,
    <Route key="jc" element={<Allow perm="jobs.create" />}><Route path="/jobs/new" element={page(<JobForm />)} /></Route>,
    <Route key="ju" element={<Allow perm="jobs.update" />}><Route path="/jobs/:id/edit" element={page(<JobForm />)} /></Route>,
    <Route key="ja" element={<Allow perm="jobs.approve" />}><Route path="/jobs/:id/approve" element={page(<JobApprove />)} /></Route>,
  ],
  public: [
    <Route key="c" path="/careers" element={page(<Careers />)} />,
    <Route key="cj" path="/careers/jobs/:id" element={page(<CareerJob />)} />,
    <Route key="ap" path="/careers/jobs/:id/apply" element={page(<Apply />)} />,
  ],
};
