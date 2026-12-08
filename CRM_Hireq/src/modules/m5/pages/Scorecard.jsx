// AI interview scorecard (Round 1): five weighted scores with reason and evidence, Pass / Fail at 60 %,
// recording and transcript, panel feedback, and the HR Manager's override with a written reason.
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { m5 } from '../../../api/m5Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import { can } from '../../../shared/auth';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, PageHeader, Toast } from '../../../shared/components/ui';
import { fmt } from '../../../shared/utils/time';
import { fmtDate, fmtTime } from '../../../shared/utils/ist';
import RecordingPlayer from '../components/RecordingPlayer';
import { CRITERIA_HELP } from '../constants';

const bar = (s) => (s >= 75 ? 'bg-green-600' : s >= 60 ? 'bg-brand-600' : 'bg-red-500');

export default function Scorecard() {
  const { id } = useParams();
  const sc = useLoad(() => m5.getScorecard(id), [id], () => false);
  if (sc.state !== 'data') return <><PageHeader title="Scorecard" /><StateView kind={sc.state} heading="Couldn’t open this scorecard" sub={sc.error} onRetry={sc.reload} /></>;
  return <Card_ key={id} s={sc.data} update={(patch) => sc.setData((d) => ({ ...d, ...patch(d) }))} />;
}

function Card_({ s, update }) {
  const nav = useNavigate();
  const player = useRef(null);
  const [toast, setToast] = useState(null);
  const final = s.override?.result || s.result;
  const pass = final === 'pass';
  const followUps = s.questions.filter((q) => q.follow_up_of).length;
  const show = (t) => { setToast(t); setTimeout(() => setToast(null), 3500); };
  const jump = (sec) => { player.current?.seek(sec); document.getElementById('recording')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <>
      <button className="flex items-center gap-1.5 self-start text-sm font-semibold text-muted hover:text-brand-600" onClick={() => nav('/interviews')}><Icon name="arrow-left" />Back to calendar</button>
      <PageHeader title={`Scorecard · ${s.candidate.name}`} sub={`${s.round} · ${s.job} · ${fmtDate(s.started_at)}, ${fmtTime(s.started_at)} · ${fmt(s.duration_sec)} · ${s.questions.length} questions${followUps ? ` (${followUps} follow-up${followUps > 1 ? 's' : ''})` : ''}`}>
        <button className="btn-ghost" onClick={() => window.print()}><Icon name="download" />Download PDF</button>
      </PageHeader>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-5">
          <Card>
            <div className="flex flex-wrap items-center gap-5">
              <div className={`flex h-24 w-24 flex-none flex-col items-center justify-center rounded-full border-8 ${pass ? 'border-green-100 text-green-700' : 'border-red-100 text-red-700'}`}>
                <span className="text-2xl font-extrabold">{s.total}%</span>
              </div>
              <div className="min-w-0 flex-1 basis-60">
                <div className="flex flex-wrap items-center gap-2"><Badge kind={pass ? 'ok' : 'err'}>{pass ? 'Pass' : 'Fail'}</Badge>
                  {s.override && <Badge kind="warn">Changed by HR · AI said {s.result === 'pass' ? 'Pass' : 'Fail'}</Badge>}</div>
                <p className="mt-2 text-sm">{pass ? 'At or above the' : 'Below the'} {s.pass_mark}% pass mark. {pass ? 'The candidate moves to Round 2 (coding test).' : 'The candidate is marked Rejected with this scorecard as the reason.'}</p>
                <p className="mt-1 text-xs text-muted">Scored by {s.model_version} · {fmtDate(s.scored_at)}, {fmtTime(s.scored_at)} · scored without name, gender, age or photo</p>
              </div>
            </div>
          </Card>

          <Card title="Scores" right={<span className="text-xs text-muted">Weighted · every score shows its reason and evidence</span>}>
            <div className="flex flex-col gap-4">
              {s.criteria.map((c) => (
                <div key={c.key} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div><span className="font-bold">{c.label}</span> <span className="text-xs text-muted">· {c.weight}% · {CRITERIA_HELP[c.key]}</span></div>
                    <span className="text-sm font-extrabold">{c.score}/100</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${bar(c.score)}`} style={{ width: `${c.score}%` }} /></div>
                  <p className="mt-2 text-sm">{c.reason}</p>
                  {c.evidence && (
                    <button onClick={() => jump(c.evidence.at_sec)} className="mt-1.5 flex w-full items-start gap-2 rounded-lg bg-page px-3 py-2 text-left text-xs hover:bg-brand-50">
                      <Icon name="quote" className="mt-0.5 text-brand-600" />
                      <span className="min-w-0 flex-1 italic text-slate-700">“{c.evidence.text}”</span>
                      <span className="flex-none font-mono font-semibold text-brand-600">Q{c.evidence.question} · {fmt(c.evidence.at_sec)}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card title="Questions and answers">
            <ol className="flex flex-col gap-3">
              {s.questions.map((q) => (
                <li key={q.n} className="rounded-xl border border-line px-3.5 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 text-sm font-bold">Q{q.n}. {q.text}</div>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${q.score >= 60 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{q.score}</span>
                  </div>
                  {q.follow_up_of && <div className="mt-1 text-xs font-semibold text-amber-700">Follow-up on Q{q.follow_up_of} (weak answer)</div>}
                  <p className="mt-1.5 text-sm text-slate-700">{q.answer || <i className="text-muted">No answer</i>}</p>
                  <button className="mt-1 text-xs font-semibold text-brand-600" onClick={() => jump(q.at_sec)}><Icon name="play-fill" /> {fmt(q.at_sec)}</button>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="flex min-w-0 flex-[2_1_360px] flex-col gap-5">
          <Card title="Recording and transcript"><div id="recording" className="scroll-mt-24"><RecordingPlayer ref={player} scorecard={s} /></div></Card>
          <Feedback s={s} onSaved={(f) => { show({ kind: 'ok', msg: 'Feedback saved' }); update((d) => ({ feedback: [...d.feedback, f] })); }} onError={(m) => show({ kind: 'err', msg: m })} />
          {can('interviews.override') && !s.override && <Override s={s} onSaved={(o) => { show({ kind: 'ok', msg: 'Result changed · saved in the audit log' }); update(() => ({ override: o })); }} />}
          {s.override && (
            <Card title="Result changed by HR">
              <p className="text-sm">“{s.override.reason}”</p>
              <p className="mt-1 text-xs text-muted">{s.override.by} · {fmtDate(s.override.at)}, {fmtTime(s.override.at)} · in the audit log</p>
            </Card>
          )}
        </div>
      </div>
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.msg}</Toast>}
    </>
  );
}

function Feedback({ s, onSaved, onError }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const mayWrite = can('interviews.update');
  const save = async () => {
    setBusy(true);
    try { const f = await m5.addFeedback(s.id, { comment: text.trim() }); setText(''); onSaved(f); }
    catch (e) { onError(errorText(e, 'Couldn’t save your feedback.')); }
    finally { setBusy(false); }
  };
  return (
    <Card title="Panel feedback">
      {s.feedback.length === 0 && <p className="text-sm text-muted">No feedback yet.</p>}
      <ul className="flex flex-col gap-2">
        {s.feedback.map((f, i) => <li key={i} className="rounded-xl bg-page px-3.5 py-2.5 text-sm">{f.comment}<div className="mt-1 text-xs text-muted">{f.by} · {fmtDate(f.at)}, {fmtTime(f.at)}</div></li>)}
      </ul>
      {mayWrite && (
        <div className="mt-3 flex flex-col gap-2">
          <textarea rows={2} className="input h-auto py-2.5 font-normal" value={text} onChange={(e) => setText(e.target.value)} placeholder="Your notes for HR, e.g. strong on performance, check testing depth in Round 2." aria-label="Your feedback" />
          <button className="btn-ghost self-end" disabled={text.trim().length < 3 || busy} onClick={save}>{busy ? 'Saving…' : 'Add feedback'}</button>
        </div>
      )}
    </Card>
  );
}

function Override({ s, onSaved }) {
  const to = s.result === 'pass' ? 'fail' : 'pass';
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true); setErr('');
    try { const o = await m5.overrideResult(s.id, { result: to, reason: reason.trim() }); onSaved(o); }
    catch (e) { setErr(errorText(e, 'Couldn’t save. Please try again.')); }
    finally { setBusy(false); }
  };
  return (
    <Card title="Change the result">
      {!open ? (
        <>
          <p className="text-sm text-muted">The AI recommends; an authorised HR person decides. A change needs a written reason and is saved in the audit log.</p>
          <button className="btn-ghost mt-3" onClick={() => setOpen(true)}><Icon name="pencil" />Change to {to === 'pass' ? 'Pass' : 'Fail'}</button>
        </>
      ) : (
        <>
          <label className="label">Reason (required)
            <textarea rows={3} className="input h-auto py-2.5 font-normal" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={to === 'pass' ? 'For example: answers were correct but the audio cut out on Q3 and Q4.' : 'For example: answers were read from notes visible in the recording.'} />
            <span className={`text-xs font-semibold ${reason.trim().length >= 10 ? 'text-green-700' : 'text-muted'}`}>{reason.trim().length >= 10 ? 'Looks good' : 'At least 10 characters'}</span>
          </label>
          {err && <div className="mt-2 text-sm font-semibold text-red-700">{err}</div>}
          <div className="mt-3 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={reason.trim().length < 10 || busy} onClick={save}>{busy ? 'Saving…' : `Save · ${to === 'pass' ? 'Pass' : 'Fail'}`}</button>
          </div>
        </>
      )}
    </Card>
  );
}
