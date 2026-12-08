// Jobs list (design "Jobs"): tabs by status with counts, search, and the next step for each job.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { jobsApi } from '../../../api/coreApi';
import { can } from '../../../shared/auth';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Badge, Icon, PageHeader } from '../../../shared/components/ui';
import { ago, lpaRange } from '../../../shared/utils/when';
import { JOB_STATUS, JOB_TABS } from '../constants';
import ClientRequests from '../components/ClientRequests';

export default function JobsList() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const t = setTimeout(() => setTerm(q), 250); return () => clearTimeout(t); }, [q]);
  const r = useLoad(() => jobsApi.list({ status, q: term }), [status, term]);
  const nav = useNavigate();
  const counts = r.data?.counts || {};

  return (
    <>
      <PageHeader title="Jobs" sub={r.data ? `${r.data.total} jobs · ${counts.open || 0} open · ${counts.pending || 0} waiting for HR approval` : 'All jobs'}>
        {can('jobs.create') && <button className="btn-primary" onClick={() => nav('/jobs/new')}><Icon name="plus-lg" />Create job</button>}
      </PageHeader>
      {can('jobs.create') && <ClientRequests />}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-2 relative overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Job status">
          {JOB_TABS.map(([k, l]) => {
            const n = k ? counts[k] || 0 : r.data?.total || 0;
            return <button key={k} role="tab" aria-selected={status === k} className={`${status === k ? 'chip-on' : 'chip-off'} flex-none gap-1.5`} onClick={() => setParams(k ? { status: k } : {})}>{l}<span className={`rounded-full px-1.5 text-[11px] ${status === k ? 'bg-white/25' : 'bg-slate-100'}`}>{n}</span></button>;
          })}
        </div>
        <label className="relative lg:w-72"><span className="sr-only">Search jobs</span><Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9" placeholder="Search title, client or city" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <Load q={r}>{(d) => {
        if (!d.total) return <StateView kind="empty" heading="No jobs yet" sub="Create your first job. HR approves it and it goes live on the career page and job portals." cta={can('jobs.create') ? 'Create job' : null} onCta={() => nav('/jobs/new')} />;
        if (!d.results.length) return <StateView kind="empty" heading="No jobs here" sub={term ? `Nothing matches “${term}”.` : 'No jobs with this status.'} />;
        return (
          <section className="card overflow-hidden p-0!">
            <ul className="divide-y divide-line">
              {d.results.map((j) => <JobRow key={j.id} j={j} />)}
            </ul>
          </section>
        );
      }}</Load>
    </>
  );
}

function JobRow({ j }) {
  const [label, kind] = JOB_STATUS[j.status];
  const next = j.status === 'pending' && can('jobs.approve') ? ['Review & approve', `/jobs/${j.id}/approve`]
    : j.status === 'draft' && can('jobs.update') ? [j.approval?.sent_back ? 'Fix and resend' : 'Continue draft', `/jobs/${j.id}/edit`] : null;
  return (
    <li className="flex flex-col gap-3 px-5 py-4 hover:bg-brand-50/40 md:flex-row md:items-center">
      <Link to={`/jobs/${j.id}`} className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><b className="text-[15px]">{j.title}</b><Badge kind={kind}>{label}{j.status === 'closed' && j.close_reason ? ` · ${j.close_reason}` : ''}</Badge>{j.blind && <Badge kind="mut">Blind</Badge>}{j.approval?.sent_back && j.status === 'draft' && <Badge kind="err">Sent back</Badge>}</div>
        <div className="mt-1 text-xs text-muted">{j.client ? `${j.client} · ` : 'Internal · '}{j.location} · {j.work_mode} · {j.exp_min}–{j.exp_max} yrs · {lpaRange(j.salary_min, j.salary_max)} · by {j.created_by_name} · {ago(j.created_at)}</div>
      </Link>
      <div className="flex items-center gap-5 text-center text-xs text-muted">
        <span><b className="block text-base text-ink">{j.pipeline.applied}</b>Applied</span>
        <span><b className="block text-base text-ink">{j.pipeline.shortlisted}</b>Shortlisted</span>
        <span><b className="block text-base text-ink">{j.pipeline.final}</b>Final</span>
        {next ? <Link to={next[1]} className="btn-primary h-9 px-3">{next[0]}</Link> : <Link to={`/jobs/${j.id}`} className="btn-ghost h-9 px-3">Open</Link>}
      </div>
    </li>
  );
}
