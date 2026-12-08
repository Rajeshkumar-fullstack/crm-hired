// Hides a page from roles that may not open it (section 4A). The API checks again on every call.
import { Outlet } from 'react-router-dom';
import { can } from '../auth';
import NoAccess from './NoAccess';

export default function Allow({ perm, any }) {
  const ok = any ? any.some(can) : can(perm);
  return ok ? <Outlet /> : <NoAccess />;
}
