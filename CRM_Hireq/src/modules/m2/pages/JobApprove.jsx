// Job approval (design "Job approval"): HR checks the request and approves it (it goes live on the chosen
// channels) or sends it back with a comment the recruiter must act on.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { jobsApi, jobsExtra } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Badge, Icon, Modal, PageHeader, Toast } from '../../../shared/components/ui';
import { ago, dateTime } from '../../../shared/utils/when';
import JobSummary from '../components/JobSummary';
import { JOB_STATUS } from '../constants';

export default function JobApprove() {
  const { id } = useParams();
  const q = useLoad(() => jobsApi.get(id), [id]);
  const nav = useNavigate();
  const [back, setBack] = useState(false);
  const [client, setClient] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const approve = async () => {
    setBusy(true);
    try { const j = await jobsApi.approve(id); nav(`/jobs/${j.id}`, { state: { toast: `${j.title} approved and published to ${j.channels.length} channels` } }); }
    catch (e) { setToast({ kind: 'err', text: errorText(e) }); } finally { setBusy(false); }
  };
  return (
    <Load q={q}>{(j) => {
      if (j.status !== 'pending') return <StateView kind="empty" heading={`This job is ${JOB_STATUS[j.status][0].toLowerCase()}`} sub="It is not waiting for approval." cta="Open the job" onCta={() => nav(`/jobs/${j.id}`)} />;
      const waitingClient = j.client && !j.approval?.client_approved_at;
      return (
        <>
          <PageHeader title={`Approve · ${j.title}`} sub={`Sent by ${j.created_by_name} ${ago(j.approval?.submitted_at || j.created_at)}`}>
            <Link to="/jobs?status=pending" className="btn-ghost">Back</Link>
          </PageHeader>
          {j.client && (
            <div className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm ${waitingClient ? 'bg-amber-50 text-amber-900' : 'bg-green-50 text-green-900'}`}>
              <Icon name={waitingClient ? 'hourglass-split' : 'building-check'} />
              <span className="flex-1">{waitingClient ? <><b>Waiting for {j.client}</b> to approve this job request. Approve after the client has agreed.</> : <><b>{j.client} approved</b> the job request {dateTime(j.approval.client_approved_at)}{j.approval.client_ref ? ` · ${j.approval.client_ref}` : ''}</>}</span>
              {waitingClient && <button className="btn-ghost h-9 px-3" onClick={() => setClient(true)}>Record client approval</button>}
            </div>
          )}
          <JobSummary j={j} />
          <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-end gap-2.5 rounded-xl border border-line bg-white/95 p-3 backdrop-blur sm:bottom-4">
            <Badge kind="warn">Pending approval</Badge><span className="flex-1" />
            <button className="btn-danger" onClick={() => setBack(true)}><Icon name="arrow-return-left" />Send back</button>
            <button className="btn-primary" disabled={busy || waitingClient} title={waitingClient ? `Waiting for ${j.client}` : undefined} onClick={approve}><Icon name="check2-circle" />{busy ? 'Publishing…' : 'Approve & publish'}</button>
          </div>
          {back && <SendBack j={j} onClose={() => setBack(false)} onDone={() => nav('/jobs?status=pending', { replace: true })} />}
          {client && <ClientApproval j={j} onClose={() => setClient(false)} onDone={(x) => { setClient(false); q.setData(x); setToast({ kind: 'ok', text: 'Client approval recorded' }); }} />}
          {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
        </>
      );
    }}</Load>
  );
}

function SendBack({ j, onClose, onDone }) {
  const [c, setC] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = c.trim().length >= 10;
  const go = async () => { setBusy(true); try { await jobsApi.sendBack(j.id, c); onDone(); } catch (e) { setErr(errorText(e)); setBusy(false); } };
  return (
    <Modal title="Send back to the recruiter" onClose={onClose} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-danger" disabled={!ok || busy} onClick={go}>Send back</button></>}>
      {err && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
      <label className="label">What should {j.created_by_name} change?<textarea className="input h-28 py-2" value={c} onChange={(e) => setC(e.target.value)} autoFocus placeholder="e.g. Add the salary band the client approved" />
        <span className={`text-xs font-medium ${ok ? 'text-green-700' : 'text-muted'}`}>Required · at least 10 characters · the job goes back to Draft</span></label>
    </Modal>
  );
}

function ClientApproval({ j, onClose, onDone }) {
  const [r, setR] = useState('');
  const [err, setErr] = useState('');
  const go = async () => { try { onDone(await jobsExtra.clientApproval(j.id, r)); } catch (e) { setErr(errorText(e)); } };
  return (
    <Modal title={`${j.client} approved this job`} onClose={onClose} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={r.trim().length < 5} onClick={go}>Record approval</button></>}>
      {err && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
      <p className="mb-3 text-sm text-muted">When the client portal is live (M7), the client approves there. Until then, note where they agreed. This is saved in the audit log.</p>
      <label className="label">Where did the client approve?<input className="input" value={r} onChange={(e) => setR(e.target.value)} placeholder="e.g. Email from Meena Iyer, 12 Nov" autoFocus /></label>
    </Modal>
  );
}
