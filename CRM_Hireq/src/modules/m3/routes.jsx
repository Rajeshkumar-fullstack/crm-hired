// M3 routes: candidates, profile, override, fake-CV review, compare and the shortlist board.
import { lazy, Suspense } from 'react';
import { Route } from 'react-router-dom';
import Allow from '../../shared/components/Allow';
import StateView from '../../shared/components/StateView';
import ByPath from '../../shared/components/ByPath';

const CandidatesList = lazy(() => import('./pages/CandidatesList'));
const CandidateProfile = lazy(() => import('./pages/CandidateProfile'));
const Override = lazy(() => import('./pages/Override'));
const FakeCvList = lazy(() => import('./pages/FakeCv').then((m) => ({ default: m.FakeCvList })));
const FakeCvReview = lazy(() => import('./pages/FakeCv').then((m) => ({ default: m.FakeCvReview })));
const Compare = lazy(() => import('./pages/Compare'));
const Board = lazy(() => import('./pages/Board'));

const page = (el) => <Suspense fallback={<StateView kind="loading" />}><ByPath>{el}</ByPath></Suspense>;

export const m3Routes = {
  staff: [
    <Route key="cr" element={<Allow perm="candidates.read" />}>
      <Route path="/candidates" element={page(<CandidatesList />)} />
      <Route path="/candidates/compare" element={page(<Compare />)} />
      <Route path="/candidates/:id" element={page(<CandidateProfile />)} />
    </Route>,
    <Route key="so" element={<Allow perm="screening.override" />}>
      <Route path="/candidates/:id/override" element={page(<Override />)} />
      <Route path="/candidates/fake-cv" element={page(<FakeCvList />)} />
      <Route path="/candidates/fake-cv/:id" element={page(<FakeCvReview />)} />
    </Route>,
    <Route key="bd" element={<Allow perm="candidates.update" />}>
      <Route path="/board" element={page(<Board />)} />
      <Route path="/board/:jobId" element={page(<Board />)} />
    </Route>,
  ],
};
