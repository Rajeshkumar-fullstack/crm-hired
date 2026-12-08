// Assessment preview (what the candidate will see, plus how it is scored) and "Send to candidate":
// only candidates who passed Round 1 can get the Round 2 link. The email / WhatsApp carries the link only.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { m6 } from '../../../api/m6Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { can } from '../../../shared/auth';
import { Avatar, Badge, Card, Icon, Modal, PageHeader, Toast } from '../../../shared/components/ui';
import TaskKind from '../components/TaskKind';
import { KIND, LANGS } from '../constants';

export default function AssessmentDetail() {
  const { id } = useParams();
  const q = useLoad(() => m6.assessment(id), [id], () => false);
  const [send, setSend] = useState(false);
  const [toast, setToast] = useState(null);

  return (
    <>
      <Link to="/assessments/round2" className="text-sm font-bold text-brand-600"><Icon name="arrow-left" /> Round 2 library</Link>
      <Load q={q}>{(a) => (
        <>
          <PageHeader title={a.title} sub={`${a.category} · ${a.level} · ${a.minutes} minutes · pass ${a.pass_mark}% and above`}>
            {can('interviews.create') && <button className="btn-primary" onClick={() => setSend(true)}><Icon name="send" />Send to candidate</button>}
          </PageHeader>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="flex flex-col gap-4">
              {a.tasks.map((t, i) => (
                <Card key={t.key} title={`${i + 1}. ${t.title}`} right={<div className="flex items-center gap-2"><TaskKind kind={t.kind} /><Badge kind="mut">{t.points} pts</Badge></div>}>
                  <div className="flex flex-col gap-2 text-sm text-slate-700">{t.statement.map((p) => <p key={p}>{p}</p>)}</div>
                  {t.signature && <p className="mt-3 text-xs text-muted">Function: {Object.entries(t.signature).map(([l, s]) => <span key={l} className="mr-3"><b className="text-slate-600">{LANGS[l]}</b> <code className="font-mono">{s}</code></span>)}</p>}
                  {t.kind === 'project' ? (
                    <div className="mt-3">
                      <div className="text-xs font-bold uppercase tracking-wide text-muted">What we check</div>
                      <ul className="mt-1.5 flex flex-col gap-1 text-sm">{t.deliverables.map((d) => <li key={d} className="flex gap-2"><Icon name="check2" className="text-brand-600" />{d}</li>)}</ul>
                      <p className="mt-2 text-xs text-muted">Sent as a public GitHub link or a .zip up to {t.accept.zip_mb} MB. The AI reads it and writes a note; a person reviews it.</p>
                    </div>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[420px] text-left text-sm">
                        <caption className="sr-only">Sample tests for {t.title}</caption>
                        <thead><tr className="text-xs text-muted"><th className="py-1.5 pr-3 font-bold">Sample test</th><th className="py-1.5 pr-3 font-bold">Input</th><th className="py-1.5 font-bold">Expected</th></tr></thead>
                        <tbody>{t.tests.map((c) => <tr key={c.name} className="border-t border-line align-top"><td className="py-2 pr-3 font-semibold">{c.name}</td><td className="py-2 pr-3 font-mono text-xs">{c.input}</td><td className="whitespace-pre-wrap py-2 font-mono text-xs">{c.expected}</td></tr>)}</tbody>
                      </table>
                      <p className="mt-2 text-xs text-muted"><Icon name="eye-slash" /> Plus {t.hidden_count} hidden tests that run only when the candidate finishes. Score = points × tests passed.</p>
                    </div>
                  )}
                </Card>
              ))}
            </div>
            <div className="flex flex-col gap-4">
              <Card title="How it is scored">
                <ul className="flex flex-col gap-2 text-sm">
                  <li className="flex gap-2"><Icon name="check2-circle" className="text-brand-600" />Code tasks: share of test cases passed (sample + hidden), run by Judge0.</li>
                  <li className="flex gap-2"><Icon name="check2-circle" className="text-brand-600" />Project task: AI reads the repo or zip against the checklist; a person reviews.</li>
                  <li className="flex gap-2"><Icon name="check2-circle" className="text-brand-600" />Total {a.pass_mark}% and above → Pass.</li>
                  <li className="flex gap-2"><Icon name="shield-exclamation" className="text-amber-700" />Copy-paste and tab switches are logged. A plagiarism match holds the result for a person to review.</li>
                </ul>
              </Card>
              <Card title="Used for">
                {a.jobs.length ? <ul className="flex flex-col gap-1.5 text-sm">{a.jobs.map((j) => <li key={j} className="flex gap-2"><Icon name="briefcase" className="text-muted" />{j}</li>)}</ul> : <p className="text-sm text-muted">No job uses this assessment yet.</p>}
                <p className="mt-3 text-xs text-muted">Languages: {a.langs.map((l) => LANGS[l]).join(', ')}</p>
              </Card>
              <Card title="Task types">
                <ul className="flex flex-col gap-2 text-sm">{Object.entries(KIND).map(([k, v]) => <li key={k} className="flex items-start gap-2"><TaskKind kind={k} compact /><span><b>{v.label}.</b> {v.help}</span></li>)}</ul>
              </Card>
            </div>
          </div>
          {send && <SendModal a={a} onClose={() => setSend(false)} onSent={(r) => { setSend(false); setToast(`Round 2 link sent to ${r.candidate} · valid until ${new Date(r.valid_until).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`); }} />}
        </>
      )}</Load>
      {toast && <Toast onClose={() => setToast(null)}>{toast}</Toast>}
    </>
  );
}

function SendModal({ a, onClose, onSent }) {
  const list = useLoad(() => m6.eligible(), []);
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async () => {
    setBusy(true); setErr('');
    try { onSent(await m6.invite({ candidate_id: pick, assessment_id: a.id })); } catch (e) { setErr(errorText(e)); setBusy(false); }
  };
  const rows = (list.data || []).filter((c) => !c.in_progress);
  return (
    <Modal title={`Send “${a.title}”`} onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!pick || busy} onClick={send}><Icon name="send" />{busy ? 'Sending…' : 'Send link'}</button></>}>
      <p className="text-sm text-muted">Candidates who passed Round 1. They get a portal link by email and WhatsApp (links only) and have 5 days to start.</p>
      {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
      <div className="mt-3">
        {list.state === 'loading' ? <div className="skeleton h-24" />
          : list.state === 'error' ? <p className="text-sm text-red-700">{list.error} <button className="font-bold underline" onClick={list.reload}>Try again</button></p>
            : !rows.length ? <p className="rounded-xl bg-page px-3 py-4 text-center text-sm text-muted">Nobody is waiting for a Round 2 link right now.</p>
              : (
                <fieldset className="flex flex-col gap-2">
                  <legend className="sr-only">Candidate</legend>
                  {rows.map((c) => (
                    <label key={c.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${pick === c.id ? 'border-brand-600 bg-brand-50' : 'border-line'}`}>
                      <input type="radio" name="r2-cand" className="h-4 w-4 accent-brand-600" checked={pick === c.id} onChange={() => setPick(c.id)} />
                      <Avatar initials={c.initials} size={32} />
                      <span className="min-w-0 flex-1"><b className="block text-sm">{c.name}</b><span className="text-xs text-muted">{c.job}{c.invite ? ` · link sent: ${c.invite.assessment} (sending replaces it)` : ''}</span></span>
                      {c.suggested === a.id && <Badge kind="ok">Matches role</Badge>}
                    </label>
                  ))}
                </fieldset>
              )}
      </div>
    </Modal>
  );
}
