// Candidate: read the offer letter, accept it with a passkey, or reject it with a reason (sections 3A, 6.4).
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { portal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import PasskeySheet from '../../../shared/components/PasskeySheet';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, Modal, PageHeader } from '../../../shared/components/ui';
import { dateTime, dayYear, rupees } from '../../../shared/utils/when';

const STATE = { open: ['Waiting for your answer', 'warn'], accepted: ['Accepted', 'ok'], declined: ['Rejected by you', 'mut'], expired: ['Expired', 'err'] };

export default function Offers() {
  const { id } = useParams();
  const q = useLoad(() => portal.offers(), [], () => false);
  const [accept, setAccept] = useState(null);
  const [reject, setReject] = useState(null);
  const put = (next) => q.setData((now) => now.map((o) => (o.id === next.id ? next : o)));
  return (
    <>
      <PageHeader title="Offers" sub="Read your offer letter and send your answer." />
      <Load q={q}>{(all) => {
        const list = id ? all.filter((o) => o.id === +id) : all;
        if (!list.length) return <StateView kind="empty" heading="No offer yet" sub="When you are selected, your offer letter appears here." />;
        return list.map((o) => <Letter key={o.id} o={o} onAccept={() => setAccept(o)} onReject={() => setReject(o)} />);
      }}</Load>
      {accept && <PasskeySheet kind="candidate" mode="confirm" title="Accept the offer" name={accept.name} onClose={() => setAccept(null)}
        onDone={async ({ assertion }) => { put(await portal.acceptOffer(accept.id, assertion)); setAccept(null); }} />}
      {reject && <RejectModal o={reject} onClose={() => setReject(null)} onDone={(next) => { put(next); setReject(null); }} />}
    </>
  );
}

function Letter({ o, onAccept, onReject }) {
  const facts = [['Designation', o.designation], ['Joining date', dayYear(o.joining)], ['Location', o.location], ['Probation', o.probation]];
  return (
    <Card title={`${o.job.title} at ${o.company}`} right={<Badge kind={STATE[o.state][1]}>{STATE[o.state][0]}</Badge>}>
      <p className="text-sm">Dear {o.name}, we are happy to offer you this role. Sent on {dayYear(o.sent_at)}{o.state === 'open' && <>, valid until <b>{dateTime(o.valid_until)}</b></>}.</p>
      <dl className="mt-4 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 text-sm lg:grid-cols-4">
        {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>)}
      </dl>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <table className="w-full self-start text-sm">
          <caption className="mb-2 text-left font-bold">Salary per year (CTC)</caption>
          <tbody>{o.breakup.map((b) => <tr key={b.label} className="border-b border-line"><th scope="row" className="py-2 text-left font-normal text-muted">{b.label}</th><td className="py-2 text-right font-semibold">{rupees(b.amount)}</td></tr>)}</tbody>
          <tfoot><tr><th scope="row" className="py-2.5 text-left">Total</th><td className="py-2.5 text-right text-base font-extrabold">{rupees(o.ctc)}</td></tr></tfoot>
        </table>
        <div>
          <h3 className="mb-2 text-sm font-bold">Terms</h3>
          <ul className="list-disc space-y-1.5 pl-5 text-sm">{o.terms.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="mt-3 text-xs text-muted">Approved by {o.approved_by}, HR Manager</p>
        </div>
      </div>
      <div className="mt-5 border-t border-line pt-4">
        {o.state === 'open' && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm text-muted">You confirm with your passkey. We save the time, device and IP address.</p>
            <button className="btn-danger" onClick={onReject}>Reject offer</button>
            <button className="btn-primary" onClick={onAccept}><Icon name="fingerprint" />Accept offer</button>
          </div>
        )}
        {o.state === 'accepted' && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm"><Icon name="patch-check-fill" className="text-green-700" /> Accepted on {dateTime(o.acceptance.at)} · {o.acceptance.device} · IP {o.acceptance.ip}</p>
            <Link to="/portal/documents" className="btn-primary">See your documents<Icon name="arrow-right" /></Link>
          </div>
        )}
        {o.state === 'declined' && <p className="text-sm">You rejected this offer{o.declined ? <> on {dateTime(o.declined.at)}. Reason: {o.declined.reason}</> : '.'}</p>}
        {o.state === 'expired' && <p className="text-sm">This offer expired on {dateTime(o.valid_until)}. Contact your recruiter if you are still interested.</p>}
      </div>
    </Card>
  );
}

function RejectModal({ o, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async () => {
    setBusy(true); setErr('');
    try { onDone(await portal.rejectOffer(o.id, reason)); } catch (e) { setErr(errorText(e)); setBusy(false); }
  };
  return (
    <Modal title="Reject this offer?" onClose={onClose} footer={<><button className="btn-ghost" onClick={onClose}>Go back</button><button className="btn-danger" disabled={busy || reason.trim().length < 5} onClick={send}>{busy ? 'Sending…' : 'Reject offer'}</button></>}>
      <p className="mb-4 text-sm">You can’t accept the {o.job.title} offer after you reject it.</p>
      <label className="label">Reason<textarea className="input h-24 py-2.5" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: I accepted another role" /></label>
      {err && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{err}</p>}
    </Modal>
  );
}
