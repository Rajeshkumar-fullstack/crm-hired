// Candidate portal pages: home, tests and interviews, offers, joining documents and own profile.
import { lazy, Suspense } from 'react';
import { Route } from 'react-router-dom';
import StateView from '../../shared/components/StateView';

const Portal = lazy(() => import('../m2/pages/Portal'));
const Interviews = lazy(() => import('./pages/Interviews'));
const Offers = lazy(() => import('./pages/Offers'));
const Documents = lazy(() => import('./pages/Documents'));
const Profile = lazy(() => import('./pages/Profile'));

const page = (el) => <Suspense fallback={<StateView kind="loading" />}>{el}</Suspense>;

export const portalRoutes = [
  <Route key="p" path="/portal" element={page(<Portal />)} />,
  <Route key="pi" path="/portal/interviews" element={page(<Interviews />)} />,
  <Route key="po" path="/portal/offers" element={page(<Offers />)} />,
  <Route key="poi" path="/portal/offers/:id" element={page(<Offers />)} />,
  <Route key="pd" path="/portal/documents" element={page(<Documents />)} />,
  <Route key="pp" path="/portal/profile" element={page(<Profile />)} />,
];
