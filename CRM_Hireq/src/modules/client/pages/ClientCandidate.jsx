// One shared candidate for the client: scores with their evidence, Hire Confidence, comments, and the
// approve / reject decision. No phone number or email: the recruiter arranges every contact.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { clientPortal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Avatar, Badge, Card, Icon, Toast } from '../../../shared/components/ui';
import { ago, dateTime, lpa, yrs } from '../../../shared/utils/when';
import MatchRing from '../../m3/components/MatchRing';
import Decision from '../components/Decision';
import { CLIENT_STATE } from '../constants';

export default function ClientCandidate() {
  const { id } = useParams();
  const q = useLoad(() => clientPortal.candidate(id), [id]);
  const [toast, setToast] = useState('');
  return (
    <>
      <Link to="/client" className="text-sm font-bold text-brand-600"><Icon name="arrow-left" /> Candidates</Link>
      <Load q={q}>{(c) => <Profile c={c} onChange={(next, msg) => { q.setData(next); setToast(msg); }} />}</Load>
      {toast && <Toast onClose={() => setToast('')}>{toast}</Toast>}
    </>
  );
}

function Profile({ c, onChange }) {
  const [label, kind] = CLIENT_STATE[c.client_state] || CLIENT_STATE.pending;
  const sc = c.scores;
  return (
    <>
      <section className="card rise flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Avatar initials={c.initials} size={56} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h1 className="h1 truncate">{c.name}</h1><Badge kind={kind}>{label}</Badge></div>
            <p className="sub">{c.job.title} · {c.location} · {yrs(c.experience)} experience · notice {c.notice_days ? `${c.notice_days} days` : 'immediate'} · expects {lpa(c.expected_ctc)}</p>
            <p className="text-xs text-muted">Shared {ago(c.shared_at)}{c.decided_by && c.client_state !== 'pending' ? ` · ${label.toLowerCase()} by ${c.decided_by}` : ''}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2"><Decision c={c} onDone={(r, how) => onChange(r, how === 'approve' ? 'Approved for the HR interview' : 'Rejected · the recruiter has your comment')} /></div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Scores and reports">
            <div className="grid gap-3 sm:grid-cols-3">
              <Score title="Aptitude test" value={sc.aptitude ? `${sc.aptitude.score}%` : '—'} sub={sc.aptitude ? `Integrity ${sc.aptitude.integrity}/100 · proctored` : 'Not taken'} />
              <Score title="AI interview · Round 1" value={sc.round1 ? `${sc.round1.score}%` : '—'} sub={sc.round1 ? (sc.round1.pass ? 'Pass · pass mark 60%' : 'Fail') : 'Not taken'} ok={sc.round1?.pass} />
              <Score title="Coding test · Round 2" value={sc.round2 ? `${sc.round2.score}%` : '—'} sub={sc.round2 ? `${sc.round2.cases || ''} test cases · plagiarism ${sc.round2.plagiarism || 'clear'}` : 'Not taken'} ok={sc.round2?.pass} />
            </div>
          </Card>
          <Card title="AI match with your job">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <MatchRing score={c.match} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{c.reason}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">{c.matched.map((s) => <Badge key={s} kind="ok">✓ {s}</Badge>)}{c.missing.map((s) => <Badge key={s} kind="mut">✗ {s}</Badge>)}</div>
                {c.weights?.length > 0 && <p className="mt-3 text-xs text-muted">{c.weights.map((w) => `${w.label} ${w.points}/${w.weight}`).join(' · ')}</p>}
              </div>
            </div>
            {c.evidence?.length > 0 && (
              <div className="mt-4"><div className="text-xs font-extrabold uppercase tracking-wide text-muted">Evidence from the CV</div>
                <ul className="mt-2 flex flex-col gap-2">{c.evidence.map((e) => <li key={e} className="rounded-xl bg-page px-3.5 py-2.5 text-sm">{e}</li>)}</ul></div>
            )}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Hire Confidence">
            {c.hire_confidence ? (
              <div className="flex items-center gap-4">
                <div className="text-4xl font-extrabold text-brand-700">{c.hire_confidence.score}</div>
                <div className="text-sm"><b>{c.hire_confidence.level}</b><p className="text-muted">From the AI match, the proctored test and both interview rounds.</p></div>
              </div>
            ) : <p className="sub">Shown once two rounds after screening are done.</p>}
          </Card>
          <Card title="Skills and education">
            <div className="flex flex-wrap gap-1.5">{c.skills.map((s) => <Badge key={s} kind="info">{s}</Badge>)}</div>
            <p className="mt-3 text-sm text-muted">{c.education}</p>
          </Card>
          <Comments c={c} onChange={onChange} />
        </div>
      </div>
    </>
  );
}

function Score({ title, value, sub, ok }) {
  return (
    <div className="rounded-xl bg-page p-3.5">
      <div className="text-xs font-bold text-muted">{title}</div>
      <div className={`mt-1 text-2xl font-extrabold ${ok === false ? 'text-red-700' : ''}`}>{value}</div>
      <div className="text-xs text-muted">{sub}</div>
    </div>
  );
}

function Comments({ c, onChange }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await clientPortal.comment(c.id, text.trim()); setText(''); onChange(r, 'Comment sent to the recruiter'); }
    catch (er) { setErr(errorText(er)); } finally { setBusy(false); }
  };
  return (
    <Card title="Comments">
      {!c.comments.length && <p className="sub">No comments yet. Ask the recruiter anything about this candidate.</p>}
      <ul className="flex flex-col gap-2.5">
        {c.comments.map((m, i) => <li key={i} className="rounded-xl bg-page px-3.5 py-2.5 text-sm"><div className="text-xs text-muted"><b className="text-ink">{m.by}</b> · {dateTime(m.at)}</div>{m.text}</li>)}
      </ul>
      <form onSubmit={send} className="mt-3 flex flex-col gap-2">
        <label className="label">Add a comment<textarea className="input h-20 py-2" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="e.g. Can the candidate join within 30 days?" /></label>
        {err && <p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}
        <button className="btn-ghost self-end" disabled={busy || text.trim().length < 2}><Icon name="send" />{busy ? 'Sending…' : 'Send comment'}</button>
      </form>
    </Card>
  );
}
