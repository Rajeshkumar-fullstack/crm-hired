// Coding test instructions (Tyagarajan's page in section 7). The candidate sees the tasks, time and rules,
// accepts them, and starts. The test opens only for the signed-in candidate the link was sent to.
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { m6 } from '../../../api/m6Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon } from '../../../shared/components/ui';
import { dayYear } from '../../../shared/utils/when';
import TaskKind from '../components/TaskKind';
import { LANGS } from '../constants';

const RULES = [
  ['clock', 'The timer starts when you press Start and doesn’t pause. Your work is saved as you type; when time is up, what you saved is submitted.'],
  ['play-fill', '“Run” checks your code on the sample tests. Hidden tests run when you finish – make sure edge cases work.'],
  ['clipboard', 'Copy-paste and leaving this tab are logged and shown to the recruiter.'],
  ['files', 'Your code is compared with other candidates’ code. A match is checked by a person before any decision.'],
  ['stars', 'An AI writes an evaluation of your work. It is a recommendation; a recruiter or HR makes the decision.'],
  ['laptop', 'Use a laptop or desktop with a keyboard. The editor works on a phone, but it is hard to use.'],
];

export default function Round2Intro() {
  const { token } = useParams();
  const nav = useNavigate();
  const q = useLoad(() => m6.getInvite(token), [token], () => false);
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (q.state === 'loading') return <StateView kind="loading" rows={3} />;
  if (q.state === 'error') {
    const st = q.err?.response?.status;
    return <StateView kind="error" heading={st === 410 ? 'This link has expired' : st === 403 ? 'This link isn’t yours' : st === 404 ? 'Link not valid' : 'Couldn’t open the coding test'}
      sub={q.error} onRetry={[404, 403, 410].includes(st) ? undefined : q.reload} cta="Go to my applications" onCta={() => nav('/portal')} />;
  }
  const inv = q.data;
  if (inv.status === 'submitted') return <Navigate to={`/round2/${token}/done`} replace />;
  const a = inv.assessment;
  const resume = inv.status === 'in_progress';

  const start = async () => {
    setBusy(true); setErr('');
    try { await m6.start(token, { consent: true }); nav(`/round2/${token}/live`); }
    catch (e) { setErr(errorText(e)); setBusy(false); }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <Link to="/portal" className="text-sm font-bold text-brand-600"><Icon name="arrow-left" /> My applications</Link>
      <div>
        <Badge kind="info">Round 2 · {inv.job}</Badge>
        <h1 className="h1 mt-2">{a.title} coding test</h1>
        <p className="sub mt-1">{a.minutes} minutes · {a.tasks.length} tasks · pass mark {a.pass_mark}% · {a.langs.map((l) => LANGS[l]).join(' or ')}{!resume ? ` · start before ${dayYear(inv.valid_until)}` : ''}</p>
      </div>
      {resume && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800"><Icon name="hourglass-split" /> Your test has started and the timer is running. Continue where you left off.</p>}
      <Card title="Your tasks">
        <ol className="flex flex-col divide-y divide-line">
          {a.tasks.map((t, i) => (
            <li key={t.key} className="flex flex-wrap items-center gap-3 py-3">
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand-50 text-sm font-extrabold text-brand-700">{i + 1}</span>
              <span className="min-w-0 flex-1 font-bold">{t.title}</span>
              <TaskKind kind={t.kind} />
              <span className="w-14 text-right text-sm font-bold text-muted">{t.points} pts</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card title="Before you start">
        <ul className="flex flex-col gap-3 text-sm">
          {RULES.map(([i, t]) => <li key={i} className="flex gap-3"><Icon name={i} className="mt-0.5 text-brand-600" /><span>{t}</span></li>)}
        </ul>
        {!resume && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-page p-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5 flex-none accent-brand-600" checked={ok} onChange={(e) => setOk(e.target.checked)} />
            <span>I have read the rules. I will do this test on my own, and I agree that copy-paste and tab switches are logged and my code is compared with other candidates’ code.</span>
          </label>
        )}
      </Card>
      {err && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{err}</p>}
      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        <Link to="/portal" className="btn-ghost">Not now</Link>
        <button className="btn-primary" disabled={(!resume && !ok) || busy} onClick={start} title={!resume && !ok ? 'Accept the rules first' : undefined}>
          <Icon name={resume ? 'arrow-right' : 'play-fill'} />{busy ? 'Starting…' : resume ? 'Continue the test' : 'Start the test'}
        </button>
      </div>
    </div>
  );
}
