// Job requests (client portal flow): the client raises a request, the recruiter turns it into a job,
// the client approves the job, then HR publishes it. Also lists the client's live jobs.
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { clientPortal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Badge, Card, Icon, Modal, Toast } from '../../../shared/components/ui';
import { ago, dayYear, lpaRange } from '../../../shared/utils/when';

const JOB_STATE = { pending: ['Waiting for approval', 'warn'], open: ['Open', 'ok'], on_hold: ['On hold', 'mut'], closed: ['Closed', 'mut'] };

export default function ClientJobs() {
  const loc = useLocation();
  const [toast, setToast] = useState(loc.state?.toast || '');
  const q = useLoad(() => clientPortal.jobs(), []);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="h1">Job requests</h1><p className="sub mt-1">Ask for a new role, approve the job our recruiter writes for you, and follow your open jobs.</p></div>
        <Link to="/client/jobs/new" className="btn-primary"><Icon name="plus-lg" />Raise job request</Link>
      </div>
      <Load q={q}>{(d) => <Body d={d} onApproved={(msg) => { setToast(msg); q.reload(); }} />}</Load>
      {toast && <Toast onClose={() => setToast('')}>{toast}</Toast>}
    </>
  );
}

function Body({ d, onApproved }) {
  const toApprove = d.jobs.filter((j) => j.needs_my_approval);
  const others = d.jobs.filter((j) => !j.needs_my_approval);
  const open = d.requests.filter((r) => r.status === 'new');
  return (
    <>
      {toApprove.length > 0 && (
        <Card title={`Jobs waiting for your approval · ${toApprove.length}`}>
          <p className="sub -mt-2 mb-3">Our recruiter turned your request into this job. Check it; once you approve, HR publishes it.</p>
          <div className="flex flex-col gap-3">{toApprove.map((j) => <ApproveRow key={j.id} j={j} onApproved={onApproved} />)}</div>
        </Card>
      )}
      <Card title="Your jobs">
        {!others.length ? <p className="sub">No live jobs yet. Raise a job request to start.</p> : (
          <div className="-mx-5 relative overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted"><th className="px-5 py-3">Job</th><th>Status</th><th>Applied</th><th>Shared with you</th><th className="pr-5">Approved</th></tr></thead>
              <tbody>{others.map((j) => {
                const [l, k] = JOB_STATE[j.status] || [j.status, 'mut'];
                return (
                  <tr key={j.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3"><b>{j.title}</b><div className="text-xs text-muted">{j.location} · {j.openings} opening{j.openings > 1 ? 's' : ''} · {lpaRange(j.salary_min, j.salary_max)}</div></td>
                    <td><Badge kind={k}>{l}</Badge>{j.status === 'pending' && j.client_approved_at && <div className="mt-1 text-xs text-muted">You approved · HR publishes next</div>}</td>
                    <td className="font-bold">{j.counts.applied}</td>
                    <td><Link className="font-bold text-brand-600" to={`/client?state=all&job=${j.id}`}>{j.counts.shared}</Link></td>
                    <td className="pr-5 font-bold">{j.counts.approved}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Your requests" right={open.length > 0 && <Badge kind="info">{open.length} with the recruiter</Badge>}>
        {!d.requests.length ? <p className="sub">You haven’t raised a job request yet.</p> : (
          <ul className="flex flex-col divide-y divide-line">
            {d.requests.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><b>{r.title}</b><div className="text-xs text-muted">{r.location} · {r.exp_min}–{r.exp_max} yrs · {lpaRange(r.salary_min, r.salary_max)} · raised by {r.by} {ago(r.at)}</div></div>
                {r.status === 'new' ? <Badge kind="info">With the recruiter</Badge> : <Badge kind="ok">Job created</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function ApproveRow({ j, onApproved }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const approve = async () => {
    setBusy(true); setErr('');
    try { await clientPortal.approveJob(j.id); setOpen(false); onApproved(`${j.title} approved · HR publishes it next`); }
    catch (e) { setErr(errorText(e)); setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1"><b>{j.title}</b><div className="text-sm text-muted">{j.location} · {j.work_mode} · {j.exp_min}–{j.exp_max} yrs · {lpaRange(j.salary_min, j.salary_max)} · {j.openings} opening{j.openings > 1 ? 's' : ''}</div></div>
      <button className="btn-primary" onClick={() => setOpen(true)}><Icon name="check2" />Review & approve</button>
      {open && (
        <Modal title={`Approve ${j.title}?`} onClose={() => setOpen(false)}
          footer={<><button className="btn-ghost" onClick={() => setOpen(false)}>Not yet</button><button className="btn-primary" disabled={busy} onClick={approve}>{busy ? 'Approving…' : 'Approve job'}</button></>}>
          <dl className="grid gap-2 text-sm">
            {[['Location', `${j.location} · ${j.work_mode}`], ['Experience', `${j.exp_min}–${j.exp_max} years`], ['Salary', lpaRange(j.salary_min, j.salary_max)], ['Openings', j.openings], ['Written', dayYear(j.created_at)]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>))}
          </dl>
          <div className="mt-3 flex flex-wrap gap-1.5">{j.skills.map((s) => <Badge key={s} kind="info">{s}</Badge>)}</div>
          {j.description && <p className="mt-3 rounded-xl bg-page px-3.5 py-2.5 text-sm">{j.description}</p>}
          <p className="mt-3 text-xs text-muted">Something to change? Write to your recruiter instead of approving. Your approval is saved in the audit log.</p>
          {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">{err}</p>}
        </Modal>
      )}
    </div>
  );
}
