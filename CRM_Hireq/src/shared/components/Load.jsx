// Shows the skeleton while loading, a readable error (with "Try again"), then the page.
import { errorText } from '../../api/client';
import StateView from './StateView';
import NoAccess from './NoAccess';

export default function Load({ q, rows, children }) {
  if (q.loading && !q.data) return <StateView kind="loading" rows={rows} />;
  if (q.err) {
    const st = q.err?.response?.status;
    if (st === 403) return <NoAccess text={errorText(q.err)} />;
    if (st === 404) return <StateView kind="error" heading="Not found" sub={errorText(q.err)} />;
    return <StateView kind="error" heading="Couldn’t load this page" sub={errorText(q.err)} onRetry={q.reload} />;
  }
  return children(q.data);
}
