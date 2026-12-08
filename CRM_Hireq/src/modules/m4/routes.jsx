// M4 routes. In the team repo, add {m4Routes.staff} inside the staff layout route
// and {m4Routes.candidate} inside the candidate portal route.
// Pages load on demand, so the candidate test pages never download the staff charts.
import { lazy, Suspense } from 'react';
import { Navigate, Route } from 'react-router-dom';
import Allow from './components/Allow';
import StateView from '../../shared/components/StateView';

const QuestionBank = lazy(() => import('./pages/QuestionBank'));
const TestsList = lazy(() => import('./pages/TestsList'));
const TestBuilder = lazy(() => import('./pages/TestBuilder'));
const TestResults = lazy(() => import('./pages/TestResults'));
const TestReport = lazy(() => import('./pages/TestReport'));
const ReviewQueue = lazy(() => import('./pages/ReviewQueue'));
const IntegrityReview = lazy(() => import('./pages/IntegrityReview'));
const PreCheck = lazy(() => import('./pages/PreCheck'));
const TakeTest = lazy(() => import('./pages/TakeTest'));
const TestSubmitted = lazy(() => import('./pages/TestSubmitted'));

const page = (el) => <Suspense fallback={<StateView kind="loading" />}>{el}</Suspense>;

export const m4Routes = {
  staff: [
    <Route key="a" path="/assessments" element={<Navigate to="/assessments/questions" replace />} />,
    <Route key="read" element={<Allow perm="assessments.read" />}>
      <Route path="/assessments/questions" element={page(<QuestionBank />)} />
      <Route path="/assessments/tests" element={page(<TestsList />)} />
      <Route path="/assessments/tests/new" element={page(<TestBuilder />)} />
      <Route path="/assessments/tests/:testId" element={page(<TestBuilder />)} />
    </Route>,
    <Route key="proc" element={<Allow perm="proctoring.read" />}>
      <Route path="/assessments/results" element={page(<TestResults />)} />
      <Route path="/assessments/reports/:attemptId" element={page(<TestReport />)} />
      <Route path="/proctoring/review" element={page(<ReviewQueue />)} />
      <Route path="/proctoring/review/:attemptId" element={page(<IntegrityReview />)} />
    </Route>,
  ],
  candidate: [
    <Route key="pre" path="/test/:token" element={page(<PreCheck />)} />,
    <Route key="take" path="/test/:token/live" element={page(<TakeTest />)} />,
    <Route key="done" path="/test/:token/submitted" element={page(<TestSubmitted />)} />,
  ],
};
