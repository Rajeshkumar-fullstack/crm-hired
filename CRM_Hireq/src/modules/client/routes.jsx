// Client portal routes (agency clients). Rendered inside ClientLayout, which checks the client sign-in.
import { lazy, Suspense } from 'react';
import { Route } from 'react-router-dom';
import StateView from '../../shared/components/StateView';
import ByPath from '../../shared/components/ByPath';

const ClientCandidates = lazy(() => import('./pages/ClientCandidates'));
const ClientCandidate = lazy(() => import('./pages/ClientCandidate'));
const ClientJobs = lazy(() => import('./pages/ClientJobs'));
const RaiseRequest = lazy(() => import('./pages/RaiseRequest'));
const ClientOffers = lazy(() => import('./pages/ClientOffers'));

const page = (el) => <Suspense fallback={<StateView kind="loading" />}><ByPath>{el}</ByPath></Suspense>;

export const clientRoutes = [
  <Route key="cc" path="/client" element={page(<ClientCandidates />)} />,
  <Route key="cd" path="/client/candidates/:id" element={page(<ClientCandidate />)} />,
  <Route key="cj" path="/client/jobs" element={page(<ClientJobs />)} />,
  <Route key="cr" path="/client/jobs/new" element={page(<RaiseRequest />)} />,
  <Route key="co" path="/client/offers" element={page(<ClientOffers />)} />,
];
