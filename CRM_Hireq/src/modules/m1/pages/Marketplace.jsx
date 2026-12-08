// Microsoft Marketplace landing page (design "Marketplace"): after a company subscribes, the admin
// confirms the account and the workspace is created. The admin then signs in with a one-time setup code.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { marketplace } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Icon } from '../../../shared/components/ui';

const POINTS = [['stars', 'Explainable AI screening', 'Every score shows matched skills, missing skills and CV evidence.'], ['shield-check', 'Fair proctoring', 'Clips with time; a recruiter reviews before any rejection.'],
  ['camera-video', 'AI interviews', 'Questions from the CV, recording, transcript and scorecard.'], ['fingerprint', 'Passkey login', 'No OTPs by SMS or email, ever.']];

export default function Marketplace() {
  const [p] = useSearchParams();
  const token = p.get('token') || 'demo-marketplace-token';
  const q = useLoad(() => marketplace.subscription(token), [token]);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); setErr(''); try { setDone(await marketplace.activate(token)); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } };
  return (
    <div className="min-h-screen bg-page px-5 py-10">
      <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5"><span className="flex h-10 w-10 items-center justify-center rounded-ctl bg-brand-600 text-white"><Icon name="stars" /></span><b className="text-lg">HireIQ</b><span className="ml-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-muted"><Icon name="microsoft" /> Available on Microsoft Marketplace</span></div>
          <h1 className="mt-8 text-4xl font-extrabold leading-tight">Welcome to HireIQ. Let’s set up your hiring workspace.</h1>
          <Load q={q}>{(s) => (done ? (
            <div role="status" className="mt-6 rounded-card border border-green-200 bg-green-50 p-5 text-green-900">
              <b className="text-lg"><Icon name="check-circle-fill" /> Your workspace is being created</b>
              <p className="mt-1 text-sm">{done.company} will be ready in about {done.minutes} minutes. {done.admin} ({done.email}) gets a one-time setup code (valid 24 hours) to set a password and add a passkey on first sign-in. No OTP is sent.</p>
            </div>
          ) : (
            <>
              <p className="mt-4 text-muted">Your {s.plan} subscription is active for <b className="text-ink">{s.company}</b>. Confirm the admin account and we’ll create your workspace in about 2 minutes.</p>
              {err && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{err}</p>}
              <div className="mt-6 flex flex-wrap gap-2.5"><button className="btn-primary h-12 px-6" disabled={busy} onClick={go}>{busy ? 'Setting up…' : 'Set up workspace'}</button><a className="btn-ghost h-12" href="mailto:sales@hireiq.example">Talk to sales</a></div>
            </>
          ))}</Load>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">{POINTS.map(([ic, t, s]) => <div key={t}><Icon name={ic} className="text-xl text-brand-600" /><b className="mt-1 block">{t}</b><p className="text-sm text-muted">{s}</p></div>)}</div>
        </div>
        <Load q={q}>{(s) => (
          <aside className="card self-start">
            <h2 className="h2 mb-3">Subscription details</h2>
            <dl className="grid grid-cols-[110px_1fr] gap-y-2.5 text-sm">
              <dt className="text-muted">Plan</dt><dd className="font-bold">{s.plan} · {s.term}</dd>
              <dt className="text-muted">Purchased by</dt><dd className="font-bold">{s.purchased_by} · {s.company}</dd>
              <dt className="text-muted">Seats</dt><dd className="font-bold">{s.seats}</dd>
              <dt className="text-muted">Status</dt><dd className="font-bold text-green-700">{done ? 'Provisioning' : s.status}</dd>
            </dl>
          </aside>
        )}</Load>
      </div>
    </div>
  );
}
