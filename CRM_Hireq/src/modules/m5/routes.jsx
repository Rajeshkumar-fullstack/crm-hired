// M5 routes (scheduling and AI interview, Round 1). In the team repo, add {m5Routes.staff} inside the
// staff layout route and {m5Routes.candidate} inside the candidate portal route.
import { lazy, Suspense } from 'react';
import { Route } from 'react-router-dom';
import Allow from '../m4/components/Allow';
import StateView from '../../shared/components/StateView';

const InterviewCalendar = lazy(() => import('./pages/InterviewCalendar'));
const Availability = lazy(() => import('./pages/Availability'));
const Scorecard = lazy(() => import('./pages/Scorecard'));
const SlotPicker = lazy(() => import('./pages/SlotPicker'));
const InterviewConsent = lazy(() => import('./pages/InterviewConsent'));
const InterviewRoom = lazy(() => import('./pages/InterviewRoom'));
const InterviewDone = lazy(() => import('./pages/InterviewDone'));

const page = (el) => <Suspense fallback={<StateView kind="loading" />}>{el}</Suspense>;

export const m5Routes = {
  staff: [
    <Route key="m5" element={<Allow perm="interviews.read" />}>
      <Route path="/interviews" element={page(<InterviewCalendar />)} />
      <Route path="/interviews/availability" element={page(<Availability />)} />
      <Route path="/interviews/scorecards/:id" element={page(<Scorecard />)} />
    </Route>,
  ],
  candidate: [
    <Route key="slot" path="/interview/:token" element={page(<SlotPicker />)} />,
    <Route key="consent" path="/interview/:token/consent" element={page(<InterviewConsent />)} />,
    <Route key="live" path="/interview/:token/live" element={page(<InterviewRoom />)} />,
    <Route key="done" path="/interview/:token/done" element={page(<InterviewDone />)} />,
  ],
};
