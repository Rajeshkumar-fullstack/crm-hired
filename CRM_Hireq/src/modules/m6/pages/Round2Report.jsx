// Round 2 report (Janarthanan's page in section 7): task scores, test cases, the code, plagiarism result,
// AI evaluation and the copy-paste / tab-switch log. A plagiarism match is a reason to look, not proof:
// a recruiter or HR marks it "Own work" or "Copied" with a written reason before anything else happens.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { m6 } from '../../../api/m6Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Avatar, Badge, Card, Icon, Modal, Toast } from '../../../shared/components/ui';
import { dayYear } from '../../../shared/utils/when';
import Cases from '../components/Cases';
import TaskKind, { DemoJudgeNote } from '../components/TaskKind';
import { EVENT_LABEL, LANGS, RESULT } from '../constants';

const time = (s) => new Date(s).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export default function Round2Report() {
  const { id } = useParams();
  const q = useLoad(() => m6.report(id), [id], () => false);
  const [review, setReview] = useState(false);
  const [toast, setToast] = useState(null);

  return (
    <>
      <Link to="/assessments/round2/results" className="text-sm font-bold text-brand-600"><Icon name="arrow-left" /> Round 2 results</Link>
      <Load q={q}>{(r) => {
        const [label, kind] = RESULT[r.status === 'review' ? 'review' : r.result];
        const code = r.tasks.filter((t) => t.kind !== 'project');
        const passed = code.reduce((s, t) => s + t.cases_passed, 0);
        const total = code.reduce((s, t) => s + t.cases_total, 0);
        return (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Avatar initials={r.candidate.initials} size={48} />
              <div className="min-w-0 flex-1">
                <h1 className="h1">{r.candidate.name}</h1>
                <p className="sub">{r.job} · {r.assessment} · finished {dayYear(r.finished_at)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge kind={kind}>{label}</Badge>
                <Link to={`/candidates/${r.candidate.id}`} className="btn-ghost"><Icon name="person" />Candidate profile</Link>
              </div>
            </div>

            {r.status === 'review' && (
              <div role="status" className="flex flex-col gap-3 rounded-card border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
                <Icon name="files" className="text-xl text-amber-700" />
                <div className="flex-1 text-sm"><b className="text-amber-800">Plagiarism match – needs a person to review.</b> <span className="text-amber-900">The result is on hold. The candidate is not moved on or rejected until someone decides.</span></div>
                {r.can_review ? <button className="btn-primary" onClick={() => setReview(true)}>Review the match</button> : <span className="text-xs font-semibold text-amber-800">Only recruiters and HR can review.</span>}
              </div>
            )}
            {r.review && (
              <div className={`rounded-card border p-4 text-sm ${r.review.decision === 'copied' ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}`}>
                <b>Reviewed: {r.review.decision === 'copied' ? 'Copied – candidate rejected' : 'Own work – score stands'}</b> · {r.review.by}, {dayYear(r.review.at)}
                <p className="mt-1 text-slate-700">“{r.review.reason}”</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="card rise col-span-2 p-[18px] lg:col-span-1">
                <div className="text-[13px] font-semibold text-muted">Total score</div>
                <div className="mt-1 text-[26px] font-extrabold">{r.total}%</div>
                <ScoreBar value={r.total} mark={r.pass_mark} />
                <div className="mt-1 text-xs font-bold text-muted">Pass mark {r.pass_mark}%</div>
              </div>
              <Stat label="Test cases" value={`${passed}/${total}`} note="Sample + hidden" icon="check2-square" />
              <Stat label="Time taken" value={`${r.time_taken_min} min`} note={`of ${r.minutes} min`} icon="clock" />
              <Stat label="Logged events" value={r.events.length} note="Copy-paste, tab switches" icon="clipboard" />
            </div>
            <DemoJudgeNote judge={r.judge} />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="flex min-w-0 flex-col gap-4">
                {r.tasks.map((t, i) => (
                  <Card key={t.key} title={`${i + 1}. ${t.title}`} right={<div className="flex items-center gap-2"><TaskKind kind={t.kind} /><Badge kind={t.score >= t.points * 0.6 ? 'ok' : 'err'}>{t.score}/{t.points}</Badge></div>}>
                    <ScoreBar value={Math.round((t.score / t.points) * 100)} />
                    {t.kind === 'project' ? (
                      <div className="mt-3 flex flex-col gap-2 text-sm">
                        {t.project?.github_url && <a className="font-bold text-brand-600 underline" href={t.project.github_url} target="_blank" rel="noreferrer noopener"><Icon name="github" /> {t.project.github_url.replace('https://', '')}</a>}
                        {t.project?.file && <span><Icon name="file-zip" /> {t.project.file.name} · {(t.project.file.size / 1048576).toFixed(1)} MB</span>}
                        {!t.project && <span className="text-muted">Nothing was sent.</span>}
                      </div>
                    ) : (
                      <>
                        <p className="mt-2 text-xs text-muted">{LANGS[t.language]} · {t.cases_passed}/{t.cases_total} tests passed · ran {t.runs} time{t.runs === 1 ? '' : 's'} before submitting</p>
                        <div className="mt-3"><Cases cases={t.cases} compileError={t.compile_error} /></div>
                        <details className="mt-3 rounded-xl border border-line">
                          <summary className="cursor-pointer px-3 py-2 text-sm font-bold">Submitted code</summary>
                          <CodeView code={t.code} />
                        </details>
                      </>
                    )}
                    {t.ai_note && <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-sm text-slate-700"><Icon name="stars" className="text-brand-600" /> <b>AI note:</b> {t.ai_note}</p>}
                  </Card>
                ))}
              </div>
              <div className="flex flex-col gap-4">
                <Card title="Plagiarism check" right={<Badge kind={r.plagiarism.state === 'flagged' ? 'warn' : 'ok'}>{r.plagiarism.state === 'flagged' ? `${r.plagiarism.similarity}% match` : 'Clear'}</Badge>}>
                  {r.plagiarism.state === 'flagged' ? (
                    <div className="flex flex-col gap-2 text-sm">
                      <p><b>{r.plagiarism.task}</b> matches code from <b>{r.plagiarism.matched_with}</b>.</p>
                      {!!r.plagiarism.lines?.length && (
                        <div><div className="text-xs font-bold text-muted">Same lines</div>
                          <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-50 p-2 font-mono text-xs">{r.plagiarism.lines.join('\n')}</pre></div>
                      )}
                    </div>
                  ) : <p className="text-sm">Compared with other candidates’ code for the same tasks.</p>}
                  <p className="mt-2 text-xs text-muted">{r.plagiarism.note}</p>
                </Card>
                <Card title="AI evaluation" right={<Badge kind="mut">Recommendation</Badge>}>
                  <p className="text-sm">{r.ai.summary}</p>
                  {!!r.ai.strengths.length && <><div className="mt-3 text-xs font-bold text-green-700">Strong</div><ul className="mt-1 flex flex-col gap-1 text-sm">{r.ai.strengths.map((s) => <li key={s} className="flex gap-2"><Icon name="plus-circle" className="text-green-700" />{s}</li>)}</ul></>}
                  {!!r.ai.concerns.length && <><div className="mt-3 text-xs font-bold text-amber-700">Check</div><ul className="mt-1 flex flex-col gap-1 text-sm">{r.ai.concerns.map((s) => <li key={s} className="flex gap-2"><Icon name="dash-circle" className="text-amber-700" />{s}</li>)}</ul></>}
                  <p className="mt-3 text-xs text-muted">{r.ai.note} Model: {r.ai.model}.</p>
                </Card>
                <Card title="Activity log">
                  {r.events.length ? (
                    <ol className="flex flex-col gap-2.5 text-sm">
                      {r.events.map((e, i) => (
                        <li key={i} className="flex gap-2.5">
                          <Icon name={e.type === 'tab_switch' ? 'window-stack' : 'clipboard'} className="mt-0.5 text-amber-700" />
                          <span className="flex-1">{EVENT_LABEL[e.type]}{e.chars ? ` (${e.chars} characters)` : ''}{e.task_title ? ` · ${e.task_title}` : ''}</span>
                          <time className="text-xs text-muted" dateTime={e.at}>{time(e.at)}</time>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="text-sm text-muted">No copy-paste or tab switch was logged.</p>}
                  <p className="mt-3 text-xs text-muted">Rules accepted {dayYear(r.consent_at)} at {time(r.consent_at)}.</p>
                </Card>
              </div>
            </div>
            {review && <ReviewModal r={r} onClose={() => setReview(false)} onDone={(x) => { setReview(false); setToast(x.review.decision === 'copied' ? `Marked as copied · ${r.candidate.name} is rejected with your reason` : `Marked as own work · ${x.result === 'pass' ? `${r.candidate.name} passes Round 2` : `score ${r.total}% is below the pass mark`}`); q.reload(); }} />}
          </>
        );
      }}</Load>
      {toast && <Toast onClose={() => setToast(null)}>{toast}</Toast>}
    </>
  );
}

function Stat({ label, value, note, icon }) {
  return (
    <div className="card rise p-[18px]">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-muted"><Icon name={icon} className="text-brand-600" />{label}</div>
      <div className="mt-1 text-[26px] font-extrabold">{value}</div>
      <div className="text-xs font-bold text-muted">{note}</div>
    </div>
  );
}

// Score bar that grows from zero on load (data motion; off with reduced motion)
function ScoreBar({ value, mark }) {
  return (
    <div className="relative mt-2 h-2 rounded-full bg-slate-100" role="img" aria-label={`${value}%${mark ? `, pass mark ${mark}%` : ''}`}>
      <div className="grow-x h-2 rounded-full bg-brand-600" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      {mark != null && <span className="absolute -top-1 h-4 w-0.5 bg-slate-700" style={{ left: `${mark}%` }} />}
    </div>
  );
}

function CodeView({ code }) {
  const lines = String(code || '').replace(/\n$/, '').split('\n');
  return (
    <pre className="max-h-80 overflow-auto border-t border-line bg-slate-50 p-3 font-mono text-xs leading-5">
      {lines.map((l, i) => <div key={i} className="flex"><span className="w-8 flex-none select-none pr-3 text-right text-slate-400">{i + 1}</span><code className="whitespace-pre">{l || ' '}</code></div>)}
    </pre>
  );
}

function ReviewModal({ r, onClose, onDone }) {
  const [decision, setDecision] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const short = reason.trim().length < 10;
  const save = async () => {
    setBusy(true); setErr('');
    try { onDone(await m6.review(r.id, { decision, reason: reason.trim() })); } catch (e) { setErr(errorText(e)); setBusy(false); }
  };
  return (
    <Modal title="Review the plagiarism match" onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className={decision === 'copied' ? 'btn-danger' : 'btn-primary'} disabled={!decision || short || busy} onClick={save}>{busy ? 'Saving…' : decision === 'copied' ? 'Mark as copied and reject' : 'Save review'}</button></>}>
      <p className="text-sm text-muted">{r.plagiarism.similarity}% match on “{r.plagiarism.task}” with {r.plagiarism.matched_with}. Look at the code and the activity log before you decide.</p>
      {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
      <fieldset className="mt-4 grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-[13px] font-bold">Decision</legend>
        {[['original', 'Own work', 'The score stands; pass / fail follows the 60% rule.'], ['copied', 'Copied', 'The candidate is rejected with your reason.']].map(([k, l, h]) => (
          <label key={k} className={`flex cursor-pointer gap-2.5 rounded-xl border p-3 ${decision === k ? 'border-brand-600 bg-brand-50' : 'border-line'}`}>
            <input type="radio" name="r2-decision" className="mt-1 h-4 w-4 accent-brand-600" checked={decision === k} onChange={() => setDecision(k)} />
            <span><b className="block text-sm">{l}</b><span className="text-xs text-muted">{h}</span></span>
          </label>
        ))}
      </fieldset>
      <label className="label mt-4">Reason (saved in the audit log)
        <textarea className="input h-24 py-2" value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} aria-invalid={!!reason && short} aria-describedby="r2-reason-help" />
        <span id="r2-reason-help" className={`text-xs font-semibold ${reason && short ? 'text-red-700' : 'text-muted'}`}>At least 10 characters.</span>
      </label>
    </Modal>
  );
}
