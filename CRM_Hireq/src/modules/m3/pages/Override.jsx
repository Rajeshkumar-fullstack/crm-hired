// Override the AI screening (rule 6.1): pick a different decision and write why. Saved in the audit log.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { candidatesApi } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Card, Icon, PageHeader } from '../../../shared/components/ui';
import MatchRing from '../components/MatchRing';
import { DECISIONS } from '../constants';

export default function Override() {
  const { id } = useParams();
  const q = useLoad(() => candidatesApi.get(id), [id]);
  return <Load q={q}>{(c) => (c.can.override ? <Form c={c} /> : <StateView kind="error" heading="This result can’t be changed" sub="The candidate is past screening, closed, or your role can’t override AI results." />)}</Load>;
}

function Form({ c }) {
  const nav = useNavigate();
  const current = c.override?.decision || c.match.result;
  const [d, setD] = useState('');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = d && reason.trim().length >= 10;
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await candidatesApi.override(c.id, { decision: d, reason });
      nav(`/candidates/${c.id}`, { replace: true, state: { toast: r.status === 'aptitude_invited' ? 'Shortlisted · aptitude test link sent' : 'Decision saved · logged in the audit trail' } });
    } catch (er) { setErr(errorText(er)); setBusy(false); }
  };
  return (
    <form onSubmit={save} className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <PageHeader title="Override AI decision" sub={`${c.name} · ${c.job.title}`}><Link className="btn-ghost" to={`/candidates/${c.id}`}>Cancel</Link></PageHeader>
      {err && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{err}</p>}
      <Card>
        <div className="flex items-center gap-4"><MatchRing score={c.match.score} size={72} /><div className="text-sm"><b>AI result: {DECISIONS.find((x) => x[0] === c.match.result)?.[1] || c.match.result}</b><p className="text-muted">{c.match.reason}</p></div></div>
      </Card>
      <Card title="Your decision">
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Decision</legend>
          {DECISIONS.filter(([k]) => k !== current).map(([k, l, s]) => (
            <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${d === k ? 'border-brand-600 bg-brand-50' : 'border-line'}`}>
              <input type="radio" name="d" className="mt-1 accent-brand-600" checked={d === k} onChange={() => setD(k)} /><span><b>{l}</b><span className="block text-xs text-muted">{s}</span></span>
            </label>
          ))}
        </fieldset>
        <label className="label mt-4">Reason<textarea className="input h-28 py-2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Strong open-source React work on GitHub that the CV did not list" />
          <span className={`text-xs font-medium ${reason.trim().length >= 10 ? 'text-green-700' : 'text-muted'}`}>Required · at least 10 characters · saved in the audit log with your name</span></label>
      </Card>
      <div className="flex justify-end"><button className="btn-primary" disabled={!ok || busy}><Icon name="check2" />{busy ? 'Saving…' : 'Save decision'}</button></div>
    </form>
  );
}
