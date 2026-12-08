// M6 routes (Round 2: coding and practical tests). {m6Routes.staff} goes inside the staff layout route and
// {m6Routes.candidate} inside the candidate portal route. Pages load on demand; only the test page
// downloads the Monaco editor.
import { lazy, Suspense } from 'react';
import { Route } from 'react-router-dom';
import Allow from '../../shared/components/Allow';
import StateView from '../../shared/components/StateView';

const Library = lazy(() => import('./pages/Library'));
const AssessmentDetail = lazy(() => import('./pages/AssessmentDetail'));
const Round2Results = lazy(() => import('./pages/Round2Results'));
const Round2Report = lazy(() => import('./pages/Round2Report'));
const Round2Intro = lazy(() => import('./pages/Round2Intro'));
const Round2Workspace = lazy(() => import('./pages/Round2Workspace'));
const Round2Done = lazy(() => import('./pages/Round2Done'));

const page = (el) => <Suspense fallback={<StateView kind="loading" />}>{el}</Suspense>;

export const m6Routes = {
  staff: [
    <Route key="m6-lib" element={<Allow perm="assessments.read" />}>
      <Route path="/assessments/round2" element={page(<Library />)} />
      <Route path="/assessments/round2/library/:id" element={page(<AssessmentDetail />)} />
    </Route>,
    <Route key="m6-res" element={<Allow perm="interviews.read" />}>
      <Route path="/assessments/round2/results" element={page(<Round2Results />)} />
      <Route path="/assessments/round2/results/:id" element={page(<Round2Report />)} />
    </Route>,
  ],
  candidate: [
    <Route key="r2" path="/round2/:token" element={page(<Round2Intro />)} />,
    <Route key="r2-live" path="/round2/:token/live" element={page(<Round2Workspace />)} />,
    <Route key="r2-done" path="/round2/:token/done" element={page(<Round2Done />)} />,
  ],
};
