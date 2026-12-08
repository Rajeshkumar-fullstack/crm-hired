// Integrity review: watch the clips, then mark the test Valid or Malpractice with a written reason.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { m4 } from '../../../api/m4Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import { can } from '../../../shared/auth';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, PageHeader, Toast } from '../../../shared/components/ui';
import ViolationTimeline from '../components/ViolationTimeline';
import ClipPlayer from '../components/ClipPlayer';

export default function IntegrityReview() {
  const { attemptId } = useParams();
  const nav = useNavigate();
  const rep = useLoad(() => m4.getReport(attemptId), [attemptId], () => false);
  const [picked, setPicked] = useState(null);
  const [decision, setDecision] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(null);

  if (rep.state !== 'data') return <><PageHeader title="Integrity review" /><StateView kind={rep.state} heading="Couldn’t open this review" sub={rep.error} onRetry={rep.reload} /></>;
  const r = rep.data;
  const clip = picked ?? r.violations.at(-1) ?? null;
  const review = saved || r.review;
  const mayReview = can('proctoring.review');
  const onlyEyes = r.violations.length > 0 && r.violations.every((v) => v.type === 'looking_away');
  const ok = decision && reason.trim().length >= 10 && !(decision === 'malpractice' && onlyEyes);
  const passed = r.score_pct > r.pass_mark;
  const when = new Date(r.started_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const stopped = r.status === 'frozen' ? ` · test frozen after violation ${r.violations.length}` : r.status === 'terminated' ? ` · test ended after violation ${r.violations.length}` : '';

  const save = async () => {
    setSaving(true); setErr('');
    try {
      const res = await m4.saveReview(r.id, { decision, reason: reason.trim() });
      setSaved(res || { decision, reason: reason.trim() });
      setTimeout(() => nav('/proctoring/review'), 1500);
    } catch (e) { setErr(errorText(e, 'Couldn’t save your decision. Please try again.')); }
    finally { setSaving(false); }
  };

  const header = (
    <PageHeader title={`Integrity review · ${r.candidate.name}`} sub={`Aptitude test · ${r.job} · ${when}${stopped}`}>
      <div className="rounded-card border border-line bg-white px-4 py-2"><div className="text-xs text-muted">Test score</div><div className="text-xl font-extrabold">{r.score_pct}%</div></div>
      <div className={`rounded-card px-4 py-2 ${r.integrity < 70 ? 'bg-red-50 text-red-700' : 'border border-line bg-white'}`}><div className="text-xs">Integrity score</div><div className="text-xl font-extrabold">{r.integrity}/100</div></div>
      <button className="btn-ghost self-center" onClick={() => nav(`/assessments/reports/${r.id}`)}><Icon name="file-earmark-text" />Full report</button>
    </PageHeader>
  );

  if (!r.violations.length) {
    return <>{header}<StateView kind="success" heading="Nothing to review" sub="No rule breaks were recorded in this test." /></>;
  }

  return (
    <>
      {header}
      <div className="flex flex-wrap items-start gap-5">
        <Card className="min-w-0 flex-[3_1_480px]">
          <ClipPlayer attemptId={r.id} violation={clip} index={r.violations.indexOf(clip)} />
          <div className="mt-4"><ViolationTimeline violations={r.violations} durationSec={r.duration_sec} stoppedAtSec={r.time_taken_sec} selected={clip?.id} onPlay={setPicked} /></div>
        </Card>

        <Card title="Your decision" className="min-w-0 flex-[1_1_300px]">
          {review ? (
            <div className="flex flex-col gap-3 text-sm">
              <Badge kind={review.decision === 'valid' ? 'ok' : 'err'}>{review.decision === 'valid' ? 'Valid' : 'Malpractice'}</Badge>
              <p>“{review.reason}”</p>
              <p className="text-xs text-muted">{review.by ? `Saved by ${review.by}` : 'Saved'}{review.at ? ` · ${new Date(review.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''} · in the audit log</p>
              <p className="text-xs text-muted">{review.decision === 'valid' ? (passed ? 'The candidate moves to Round 1.' : `The score is not above the ${r.pass_mark}% pass mark, so the candidate does not move on.`) : 'The candidate is marked Rejected with this reason.'}</p>
            </div>
          ) : !mayReview ? (
            <p className="text-sm text-muted">Only HR Manager and Recruiter can review flagged tests. You can watch the clips.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {[['valid', 'Valid — continue', 'check-circle'], ['malpractice', 'Malpractice', 'x-octagon']].map(([v, l, ic]) => (
                  <button key={v} aria-pressed={decision === v} onClick={() => setDecision(v)} disabled={v === 'malpractice' && onlyEyes}
                    className={`flex h-12 items-center justify-center gap-2 rounded-ctl border text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 ${decision === v ? (v === 'valid' ? 'border-green-600 bg-green-50 text-green-700' : 'border-red-600 bg-red-50 text-red-700') : 'border-line bg-white text-slate-600'}`}>
                    <Icon name={ic} />{l}
                  </button>
                ))}
              </div>
              <label className="label mt-4">Reason (required)
                <textarea rows={4} className="input h-auto py-2.5 font-normal" value={reason} onChange={(e) => setReason(e.target.value)}
                  placeholder={decision === 'malpractice' ? 'For example: a second person is clearly visible giving answers at 21:47.' : 'For example: the second voice was a family member in another room; no help given.'} />
                <span className={`text-xs font-semibold ${reason.trim().length >= 10 ? 'text-green-700' : 'text-muted'}`}>{reason.trim().length >= 10 ? 'Looks good' : 'At least 10 characters'}</span>
              </label>
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-brand-50 px-3.5 py-3 text-xs text-brand-900">
                <Icon name="info-circle" className="mt-0.5 text-brand-600" />
                <span>Fair-review rule: eye movement alone never rejects a candidate. This decision is saved in the audit log with your name and time.</span>
              </div>
              {onlyEyes && <div className="mt-3 text-xs font-semibold text-amber-700">This test has only “looking away” flags, so it can’t be marked as malpractice.</div>}
              {err && <div className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" />{err}</div>}
              <button className={`mt-4 w-full ${decision === 'malpractice' ? 'btn bg-red-600 text-white hover:bg-red-700 disabled:bg-red-100 disabled:text-red-300' : 'btn-primary'}`} disabled={!ok || saving} onClick={save}>
                {saving ? 'Saving…' : decision === 'malpractice' ? 'Save · mark Rejected (malpractice)' : decision === 'valid' ? (passed ? 'Save · move to Round 1' : `Save · valid (score not above ${r.pass_mark}%)`) : 'Choose a decision'}
              </button>
            </>
          )}
        </Card>
      </div>
      {saved && <Toast kind="ok">Decision saved in the audit log</Toast>}
    </>
  );
}
