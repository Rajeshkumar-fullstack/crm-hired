// "Test submitted" (or paused / ended for review) – what happens next for the candidate.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../../../shared/components/ui';
import { fmt } from '../../../shared/utils/time';
import { loadResult } from '../session';

export default function TestSubmitted() {
  const { token } = useParams();
  const [r] = useState(() => loadResult(token) || { answered: 0, total: 0, time_taken_sec: 0, warnings: 0, reason: 'submitted', submitted_at: new Date().toISOString() });
  const name = r.candidate?.name?.split(' ')[0] || 'there';
  const job = r.job || 'this role';
  const paused = r.reason === 'freeze' || r.status === 'frozen';
  const stopped = r.reason === 'terminate' || r.status === 'terminated';
  const flagged = paused || stopped || r.warnings > 0;
  const when = new Date(r.submitted_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const steps = [
    ['Your answers are scored', 'Results usually take under 10 minutes.'],
    ['A recruiter reviews flagged moments', flagged ? 'A recruiter watches the recorded moments before any decision. Eye movement alone never rejects you.' : 'Only if the system flagged anything. Eye movement alone never rejects you.'],
    ['You hear from us in your portal', 'We email a link to your portal. We never send scores or codes by email.'],
  ];
  const title = paused ? 'Test paused for review' : stopped ? 'Test ended for review' : 'Test submitted';
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <section className="card flex flex-col items-center gap-3 py-8 text-center rise">
        <span className={`flex h-16 w-16 items-center justify-center rounded-full text-3xl ${paused || stopped ? 'bg-amber-50 text-amber-700' : 'bg-brand-600 text-white'}`}><Icon name={paused || stopped ? 'pause-circle' : 'check-lg'} /></span>
        <h1 className="h1">{title}</h1>
        <p className="sub max-w-md">Thank you, {name}. Your aptitude test for {job} was {paused ? 'paused' : stopped ? 'ended' : 'submitted'} on {when}.</p>
        <div className="mt-2 grid w-full grid-cols-3 gap-3">
          {[[`${r.answered} / ${r.total}`, 'Answered'], [fmt(r.time_taken_sec), 'Time taken'], [r.warnings, r.warnings === 1 ? 'Warning' : 'Warnings']].map(([v, l]) => (
            <div key={l} className="rounded-xl bg-page px-3 py-3"><div className="text-xl font-extrabold">{v}</div><div className="text-xs text-muted">{l}</div></div>
          ))}
        </div>
      </section>
      <section className="card rise">
        <h2 className="h2 mb-3">What happens next</h2>
        <ol className="flex flex-col gap-3">
          {steps.map(([t, s], n) => (
            <li key={t} className="flex gap-3">
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-brand-100 text-sm font-extrabold text-brand-700">{n + 1}</span>
              <div><div className="text-sm font-bold">{t}</div><div className="text-xs text-muted">{s}</div></div>
            </li>
          ))}
        </ol>
      </section>
      {/* In the team repo this goes to the candidate portal status page (M2/M3). */}
      <Link to="/" className="btn-primary self-center">Back to my status</Link>
    </div>
  );
}
