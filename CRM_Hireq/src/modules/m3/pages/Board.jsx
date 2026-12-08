// Shortlist board (design "Shortlist board"): one column per stage for a job. "Move" only does what the
// workflow allows (send test link, share to client, move to HR); results from tests and interviews move
// cards on their own. Blind mode hides names until shortlisted.
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { candidatesApi, jobsApi } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { can } from '../../../shared/auth';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Avatar, Badge, Icon, PageHeader, Toast } from '../../../shared/components/ui';
import { MatchPill } from '../../m1/pages/Dashboard';

export default function Board() {
  const { jobId } = useParams();
  const jobs = useLoad(() => jobsApi.list({ status: 'open' }), []);
  if (!jobId) {
    if (jobs.data?.results.length) return <Navigate to={`/board/${jobs.data.results[0].id}`} replace />;
    return <Load q={jobs}>{() => <StateView kind="empty" heading="No open jobs" sub="The board shows candidates for an open job." />}</Load>;
  }
  return <JobBoard key={jobId} jobId={jobId} jobs={jobs.data?.results || []} />;
}

function JobBoard({ jobId, jobs }) {
  const nav = useNavigate();
  const q = useLoad(() => jobsApi.board(jobId), [jobId]);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(null);
  const say = (kind, text) => setToast({ kind, text });
  const move = async (c) => { setBusy(c.id); try { const r = await candidatesApi.move(c.id); if (r.status === c.status && r.note) say('err', r.note); else say('ok', `${c.name} · ${r.status_label}`); q.reload(); } catch (e) { say('err', errorText(e)); } finally { setBusy(null); } };

  return (
    <Load q={q}>{(d) => {
      const shareIds = d.columns.find((c) => c.key === 'client')?.cards.filter((c) => c.move.action === 'share').map((c) => c.id) || [];
      return (
        <>
          <PageHeader title="Shortlist board" sub={`${d.job.title} · ${d.job.client ? `${d.job.client} (agency job)` : 'internal job'} · ${d.job.openings} openings · cutoff ${d.job.screening.cutoff}% · click “Move” to advance a card`}>
            <select className="input w-64" aria-label="Job" value={jobId} onChange={(e) => nav(`/board/${e.target.value}`)}>
              {!jobs.some((j) => String(j.id) === String(jobId)) && <option value={jobId}>{d.job.title}</option>}
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
            {can('jobs.update') && <label className="btn-ghost cursor-pointer"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={d.job.blind}
              onChange={async (e) => { try { await jobsApi.blind(d.job.id, e.target.checked); q.reload(); say('ok', e.target.checked ? 'Blind mode on · names hidden until shortlisted' : 'Blind mode off'); } catch (er) { say('err', errorText(er)); } }} />Blind mode</label>}
            {d.job.client && d.can_move && <button className="btn-primary" disabled={!shareIds.length} title={shareIds.length ? undefined : 'Nobody has passed Round 2 yet'} onClick={async () => { try { const r = await candidatesApi.share(shareIds); say('ok', `${r.shared} shared with ${r.client}`); q.reload(); } catch (e) { say('err', errorText(e)); } }}><Icon name="send" />Share shortlist to client{shareIds.length ? ` (${shareIds.length})` : ''}</button>}
          </PageHeader>
          {d.job.blind && <p className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700"><Icon name="eye-slash" /> Blind mode: name, photo, gender, age and college stay hidden until a candidate is shortlisted.</p>}
          <div className="-mx-4 flex gap-3.5 relative overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
            {d.columns.map((col) => (
              <section key={col.key} className="flex w-72 flex-none flex-col gap-2.5 rounded-card bg-slate-100/80 p-3" aria-label={col.label}>
                <h2 className="flex items-center justify-between px-1 text-sm font-extrabold">{col.label}<span className="rounded-full bg-white px-2 text-xs">{col.cards.length}</span></h2>
                {col.cards.map((c) => (
                  <article key={c.id} className="rounded-xl border border-line bg-white p-3 shadow-sm">
                    <Link to={`/candidates/${c.id}`} className="flex items-center gap-2.5"><Avatar initials={c.initials} size={32} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{c.name}</b><span className="text-xs text-muted">{c.experience} yrs · {c.location}</span></span><MatchPill score={c.match.score} /></Link>
                    <div className="mt-2 flex flex-wrap gap-1"><Badge kind={c.status_kind}>{c.status_label}</Badge>{c.stage.aptitude && <Badge kind="mut">Apt {c.stage.aptitude.score}%</Badge>}{c.stage.round1 && <Badge kind="mut">R1 {c.stage.round1.score}%</Badge>}</div>
                    {d.can_move && (c.move.ok
                      ? <button className="btn-primary mt-2.5 h-9 w-full" disabled={busy === c.id} onClick={() => move(c)}>{busy === c.id ? 'Working…' : c.move.label}<Icon name="arrow-right" /></button>
                      : c.move.link ? <Link className="btn-ghost mt-2.5 h-9 w-full" to={c.move.link}>{c.move.label}</Link>
                        : <p className="mt-2.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-muted"><Icon name="hourglass-split" /> {c.move.why}</p>)}
                  </article>
                ))}
                {!col.cards.length && <p className="px-1 py-4 text-center text-xs text-muted">Nobody here</p>}
              </section>
            ))}
          </div>
          {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
        </>
      );
    }}</Load>
  );
}
