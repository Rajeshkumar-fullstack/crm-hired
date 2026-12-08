// Remounts a page when its path changes (/candidates/1001 → /candidates/1003), so the previous
// record is never shown, or acted on, while the next one loads. Query-string changes (filters) keep it.
import { Fragment } from 'react';
import { useLocation } from 'react-router-dom';

export default function ByPath({ children }) {
  const { pathname } = useLocation();
  return <Fragment key={pathname}>{children}</Fragment>;
}
