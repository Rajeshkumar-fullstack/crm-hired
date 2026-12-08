// Job requests raised by clients in their portal (client portal flow, step 2): the recruiter turns
// each one into a job. The client then approves that job before HR publishes it.
import { useNavigate } from 'react-router-dom';
import { jobsExtra } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import { Badge, Icon } from '../../../shared/components/ui';
import { ago, lpaRange } from '../../../shared/utils/when';

export default function ClientRequests() {
  const q = useLoad(() => jobsExtra.requests(), []);
  const nav = useNavigate();
  if (!q.data?.length) return null;
  return (
    <section className="card rise min-w-0 border-brand-200 bg-brand-50/50" aria-label="Client job requests">
      <div className="mb-3 flex items-center gap-2"><Icon name="building" className="text-brand-600" /><h2 className="h2">Client job requests</h2><Badge kind="info">{q.data.length} new</Badge></div>
      <ul className="flex flex-col gap-2.5">
        {q.data.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-xl bg-white px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1"><b>{r.title}</b> <span className="text-sm text-muted">· {r.client}</span>
              <div className="text-xs text-muted">{r.location} · {r.openings} opening{r.openings > 1 ? 's' : ''} · {r.exp_min}–{r.exp_max} yrs · {lpaRange(r.salary_min, r.salary_max)} · {r.by} · {ago(r.at)}</div>
              {r.notes && <div className="mt-1 text-sm">“{r.notes}”</div>}</div>
            <button className="btn-primary" onClick={() => nav('/jobs/new', { state: { request: r } })}><Icon name="plus-lg" />Create job from request</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
