// Staff job page: pipeline numbers, next step, status changes (hold / reopen / close), blind mode,
// bulk CV upload (AI screening starts for every CV) and links to the candidates and the board.
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { jobsApi } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { can } from '../../../shared/auth';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Badge, Icon, Kpi, Modal, PageHeader, Toast } from '../../../shared/components/ui';
import { dateTime } from '../../../shared/utils/when';
import JobSummary from '../components/JobSummary';
import BulkUpload from '../components/BulkUpload';
import { JOB_STATUS } from '../constants';

export default function JobDetail() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const q = useLoad(() => jobsApi.get(id), [id]);
  const [toast, setToast] = useState(loc.state?.toast ? { kind: 'ok', text: loc.state.toast } : null);
  const [modal, setModal] = useState(null); // 'hold' | 'close' | 'upload'
  const run = async (fn, ok) => { try { const j = await fn(); if (j?.id) q.setData(j); setToast({ kind: 'ok', text: ok }); return true; } catch (e) { setToast({ kind: 'err', text: errorText(e) }); return false; } };

  return (
    <Load q={q}>{(j) => {
      const [label, kind] = JOB_STATUS[j.status];
      const upd = can('jobs.update');
      return (
        <>
          <PageHeader title={j.title} sub={<span className="flex flex-wrap items-center gap-2"><Badge kind={kind}>{label}{j.close_reason ? ` · ${j.close_reason}` : ''}</Badge>{j.client ? `${j.client} · ` : 'Internal · '}{j.location}{j.posted_at && ` · live since ${dateTime(j.posted_at)}`}</span>}>
            {j.status === 'pending' && can('jobs.approve') && <Link className="btn-primary" to={`/jobs/${j.id}/approve`}><Icon name="check2-circle" />Review & approve</Link>}
            {['draft', 'pending', 'open', 'on_hold'].includes(j.status) && upd && <Link className="btn-ghost" to={`/jobs/${j.id}/edit`}><Icon name="pencil" />Edit</Link>}
            {j.status === 'open' && can('candidates.create') && <button className="btn-primary" onClick={() => setModal('upload')}><Icon name="upload" />Upload CVs</button>}
            {j.status === 'open' && upd && <button className="btn-ghost" onClick={() => setModal('hold')}><Icon name="pause-circle" />Put on hold</button>}
            {j.status === 'on_hold' && upd && <button className="btn-primary" onClick={() => run(() => jobsApi.setStatus(j.id, { status: 'open' }), 'Job is open again')}><Icon name="play-circle" />Reopen</button>}
            {['open', 'on_hold'].includes(j.status) && upd && <button className="btn-danger" onClick={() => setModal('close')}><Icon name="x-circle" />Close job</button>}
            {j.status === 'draft' && can('jobs.delete') && <button className="btn-danger" onClick={async () => { if (!window.confirm(`Delete the draft “${j.title}”?`)) return; try { await jobsApi.remove(j.id); nav('/jobs', { replace: true }); } catch (e) { setToast({ kind: 'err', text: errorText(e) }); } }}><Icon name="trash" />Delete draft</button>}
          </PageHeader>

          {j.status === 'draft' && j.approval?.sent_back && <Note icon="arrow-return-left" tone="amber" title={`Sent back by ${j.approval.sent_back.by}`} text={j.approval.sent_back.comment} />}
          {j.status === 'draft' && !j.approval?.sent_back && <Note icon="pencil-square" tone="slate" title="Draft" text="Finish the details and send it for HR approval. It is not visible to candidates yet." />}
          {j.status === 'pending' && <Note icon="hourglass-split" tone="amber" title="Waiting for HR approval" text={j.client && !j.approval?.client_approved_at ? `${j.client} must approve the job request first.` : 'It goes live on the chosen channels as soon as HR approves.'} />}
          {j.status === 'on_hold' && <Note icon="pause-circle" tone="amber" title="On hold" text={`${j.hold_reason || ''} Candidates can’t apply while the job is on hold.`} />}

          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Kpi icon="people" label="Applied" value={j.pipeline.applied} />
            <Kpi icon="person-check" label="Shortlisted" value={j.pipeline.shortlisted} />
            <Kpi icon="hourglass-split" label="Waiting for review" value={j.pipeline.review} noteKind="warn" note={j.pipeline.review ? 'CVs in the 40–59% band' : null} />
            <Kpi icon="trophy" label="Final round" value={j.pipeline.final} />
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link className="btn-ghost" to={`/candidates?job=${j.id}`}><Icon name="people" />Candidates</Link>
            {can('candidates.update') && <Link className="btn-ghost" to={`/board/${j.id}`}><Icon name="kanban" />Shortlist board</Link>}
            {j.status === 'open' && j.channels.includes('career') && <a className="btn-ghost" href={`/careers/jobs/${j.id}`} target="_blank" rel="noreferrer"><Icon name="box-arrow-up-right" />Career page</a>}
            {upd && j.status !== 'closed' && (
              <label className="btn-ghost cursor-pointer"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={j.blind} onChange={(e) => run(() => jobsApi.blind(j.id, e.target.checked), e.target.checked ? 'Blind screening on' : 'Blind screening off')} />Blind screening</label>
            )}
          </div>
          <JobSummary j={j} />
          {j.approval?.by && <p className="text-xs text-muted">Approved by {j.approval.by} · {dateTime(j.approval.at)}{j.approval.client_approved_at && ` · client approved ${dateTime(j.approval.client_approved_at)}`}</p>}

          {modal === 'hold' && <StatusModal j={j} to="on_hold" onClose={() => setModal(null)} onSave={(b) => run(() => jobsApi.setStatus(j.id, b), 'Job put on hold').then((ok) => ok && setModal(null))} />}
          {modal === 'close' && <StatusModal j={j} to="closed" onClose={() => setModal(null)} onSave={(b) => run(() => jobsApi.setStatus(j.id, b), 'Job closed').then((ok) => ok && setModal(null))} />}
          {modal === 'upload' && <BulkUpload j={j} onClose={() => setModal(null)} onDone={() => q.reload()} />}
          {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
        </>
      );
    }}</Load>
  );
}

function Note({ icon, tone, title, text }) {
  const c = tone === 'amber' ? 'border-amber-200 bg-amber-50' : 'border-line bg-slate-50';
  return <div className={`flex gap-3 rounded-xl border px-4 py-3 text-sm ${c}`}><Icon name={icon} className="mt-0.5" /><div><b>{title}</b><p className="mt-0.5">{text}</p></div></div>;
}

function StatusModal({ j, to, onClose, onSave }) {
  const [reason, setReason] = useState('');
  const [why, setWhy] = useState('filled');
  const ok = reason.trim().length >= 5;
  return (
    <Modal title={to === 'closed' ? `Close ${j.title}` : `Put ${j.title} on hold`} onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className={to === 'closed' ? 'btn-danger' : 'btn-primary'} disabled={!ok} onClick={() => onSave({ status: to, reason, close_reason: why })}>{to === 'closed' ? 'Close job' : 'Put on hold'}</button></>}>
      {to === 'closed' && (
        <fieldset className="mb-4 flex gap-2"><legend className="mb-1.5 text-[13px] font-bold">Why are you closing it?</legend>
          {[['filled', 'Filled'], ['cancelled', 'Cancelled']].map(([k, l]) => <label key={k} className={`${why === k ? 'chip-on' : 'chip-off'} cursor-pointer`}><input type="radio" className="sr-only" name="why" checked={why === k} onChange={() => setWhy(k)} />{l}</label>)}
        </fieldset>
      )}
      <label className="label">Reason<textarea className="input h-24 py-2" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus placeholder={to === 'closed' ? 'e.g. All 4 positions filled' : 'e.g. Budget review – restart in January'} />
        <span className="text-xs font-medium text-muted">Saved in the audit log. {to === 'closed' ? 'The job comes off the career page and portals; candidates in progress are told in their portal.' : 'The job comes off the career page until you reopen it.'}</span></label>
    </Modal>
  );
}
