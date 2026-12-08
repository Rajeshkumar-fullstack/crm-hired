// Sign in (design "sign in and home"): password + passkey, passkey only, or the authenticator code as
// backup. No OTP by SMS, email or WhatsApp – ever (section 3A).
import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { auth } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { signIn } from '../../../shared/auth';
import { Icon } from '../../../shared/components/ui';
import PasskeySheet from '../../../shared/components/PasskeySheet';
import { demoPasskeys } from '../../../shared/passkey';
import { afterSignIn } from '../landing';

const KINDS = [['staff', 'Staff'], ['candidate', 'Candidate'], ['client', 'Client']];
const SUB = { staff: 'Sign in to your staff workspace', candidate: 'Track your applications, tests and offers', client: 'Review the candidates shared with you' };
const EMAIL_LABEL = { staff: 'Work email', candidate: 'Email', client: 'Work email' };

// A link to /login?as=client from /login?as=staff starts a fresh form for that kind
export default function Login({ fixedKind }) {
  const [params] = useSearchParams();
  return <SignIn key={fixedKind || params.get('as') || 'staff'} fixedKind={fixedKind} />;
}

function SignIn({ fixedKind }) {
  const [params] = useSearchParams();
  const loc = useLocation();
  const nav = useNavigate();
  const [kind, setKind] = useState(fixedKind || params.get('as') || 'staff');
  const [step, setStep] = useState('password'); // password | confirm | totp | forgot
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [ticket, setTicket] = useState(null);
  const [sheet, setSheet] = useState(null); // 'signin' | 'confirm'
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [touched, setTouched] = useState(false);
  const next = params.get('next') || loc.state?.from;

  const emailBad = touched && email && !/^\S+@\S+\.\S+$/.test(email);
  const done = (r) => { signIn(r); nav(afterSignIn(r.user, next), { replace: true }); };
  const run = async (fn) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } };

  const submitPassword = (e) => { e.preventDefault(); setTouched(true); run(async () => {
    const r = await auth.login(kind, email.trim(), password);
    setTicket(r); setStep('confirm'); setSheet('confirm');
  }); };
  const submitTotp = (e) => { e.preventDefault(); run(async () => {
    done(ticket ? await auth.secondFactor(ticket.ticket, 'totp', { code: code.trim() }) : await auth.totp(kind, email.trim(), code.trim()));
  }); };
  const switchKind = (k) => { setKind(k); setStep('password'); setErr(''); setTicket(null); };

  const form = (<>
          {!fixedKind && (
            <div role="tablist" aria-label="Sign in as" className="mt-6 grid grid-cols-3 rounded-xl bg-slate-100 p-1">
              {KINDS.map(([k, l]) => <button key={k} role="tab" aria-selected={kind === k} onClick={() => switchKind(k)} className={`h-10 rounded-lg text-sm font-bold ${kind === k ? 'bg-white shadow-sm' : 'text-muted'}`}>{l}</button>)}
            </div>
          )}

          {err && <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" className="mt-0.5" />{err}</div>}

          {step === 'password' && (
            <form className="mt-5 flex flex-col gap-4" onSubmit={submitPassword} noValidate>
              <label className="label">{EMAIL_LABEL[kind]}
                <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={!!emailBad} />
                {emailBad && <span className="text-xs font-semibold text-red-700">Enter a full email address, like name@company.com</span>}
              </label>
              <div className="label"><span className="flex justify-between"><label htmlFor="login-password">Password</label><button type="button" className="text-brand-600" onClick={() => setStep('forgot')}>Forgot?</button></span>
                <input id="login-password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <button className="btn-primary h-12" disabled={busy || !email || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
              <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
              <button type="button" className="btn h-12 border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100" onClick={() => setSheet('signin')}><Icon name="fingerprint" />Sign in with passkey</button>
              <button type="button" className="text-sm font-semibold text-brand-600" onClick={() => { setTicket(null); setStep('totp'); }}>Use authenticator app code instead</button>
            </form>
          )}

          {step === 'confirm' && ticket && (
            <div className="mt-5 flex flex-col gap-4">
              <div className="rounded-xl border border-line bg-white px-4 py-3 text-sm"><b>{ticket.name}</b> · password checked. Confirm it’s you with your passkey.</div>
              <button className="btn-primary h-12" onClick={() => setSheet('confirm')}><Icon name="fingerprint" />Confirm with passkey</button>
              <button className="text-sm font-semibold text-brand-600" onClick={() => setStep('totp')}>Use authenticator app code instead</button>
              <button className="text-sm font-semibold text-muted" onClick={() => { setStep('password'); setTicket(null); }}>Back</button>
            </div>
          )}

          {step === 'totp' && (
            <form className="mt-5 flex flex-col gap-4" onSubmit={submitTotp}>
              {!ticket && <label className="label">{EMAIL_LABEL[kind]}<input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>}
              <label className="label">6-digit code from your authenticator app
                <input className="input font-mono tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                <span className="text-xs font-medium text-muted">Open Google Authenticator or Microsoft Authenticator on your phone.</span>
              </label>
              <button className="btn-primary h-12" disabled={busy || code.length !== 6 || (!ticket && !email)}>{busy ? 'Checking…' : 'Sign in'}</button>
              <button type="button" className="text-sm font-semibold text-muted" onClick={() => setStep(ticket ? 'confirm' : 'password')}>Back</button>
            </form>
          )}

          {step === 'forgot' && (
            <div className="mt-5 flex flex-col gap-3 rounded-xl border border-line bg-white p-5 text-sm">
              <b className="text-base">Forgot your password?</b>
              <p>We never send a reset code by SMS, email or WhatsApp. You can:</p>
              <ul className="flex flex-col gap-2">
                <li className="flex gap-2"><Icon name="fingerprint" className="text-brand-600" />Sign in with your passkey, then change your password.</li>
                <li className="flex gap-2"><Icon name="phone" className="text-brand-600" />Sign in with your authenticator app code.</li>
                <li className="flex gap-2"><Icon name="person-badge" className="text-brand-600" />{kind === 'candidate' ? 'Contact the recruiter for your job.' : 'Ask your Admin for a new one-time setup code.'}</li>
              </ul>
              <div className="mt-2 flex flex-wrap gap-2"><button className="btn-primary" onClick={() => { setStep('password'); setSheet('signin'); }}><Icon name="fingerprint" />Use passkey</button><button className="btn-ghost" onClick={() => setStep('totp')}>Use code</button><button className="btn-ghost" onClick={() => setStep('password')}>Back</button></div>
            </div>
          )}

          <div className="mt-6 flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-3 text-xs font-semibold text-brand-900"><Icon name="shield-check" className="text-green-700" />No OTP by SMS or email</div>
          <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
            {kind === 'candidate' && <Link className="font-semibold text-brand-600" to="/careers">New here? Apply for a job</Link>}
            {kind !== 'candidate' && <Link className="font-semibold text-brand-600" to="/setup">First time? Use your setup code</Link>}
            <Link className="font-semibold text-muted" to="/careers">Career page</Link>
          </div>
          {demoPasskeys && (
            <details className="mt-6 rounded-xl border border-dashed border-line bg-white px-4 py-3 text-xs text-muted">
              <summary className="cursor-pointer font-bold text-ink">Demo sign-in (fictional accounts)</summary>
              <p className="mt-2">Password for every demo account: <code className="font-bold text-ink">Demo@1234</code> · authenticator code: <code className="font-bold text-ink">246810</code>. Or use “Sign in with passkey” and pick an account.</p>
              <p className="mt-1">Staff: rohan.desai@hireiq.in (Admin) · nisha.kapoor@hireiq.in (HR) · kiran.rao@hireiq.in (Recruiter) · karthik.m@hireiq.in (Interviewer) · farah.zaidi@hireiq.in (Management)</p>
              <p className="mt-1">Candidate: aisha.k@mail.com (aptitude test) · divya.m@mail.com (Round 1) · asha.t@mail.com (Round 2) · nandini.d@mail.com (HR interview) · ravi.s@mail.com (offer) · arjun.m@mail.com (documents)</p>
              <p className="mt-1">Client: meena.iyer@novabank.example</p>
            </details>
          )}
  </>);
  const sheetEl = sheet && (
        <PasskeySheet kind={kind} mode={sheet} name={sheet === 'confirm' ? ticket?.name : undefined} onClose={() => setSheet(null)}
          onDone={async ({ assertion, userId }) => {
            try {
              const r = sheet === 'confirm' ? await auth.secondFactor(ticket.ticket, 'passkey', { assertion }) : await auth.passkey(kind, userId, assertion);
              setSheet(null); done(r);
            } catch (e) { setSheet(null); setErr(errorText(e)); }
          }} />
  );

  // Candidate login sits inside the career site (design "Candidate login")
  if (fixedKind === 'candidate') return (
    <div className="mx-auto w-full max-w-md py-4">
      <h1 className="text-2xl font-extrabold">Candidate login</h1>
      <p className="sub mt-1">Track your applications, tests and offers. Sign in with passkey or use your password.</p>
      {form}
      {sheetEl}
    </div>
  );

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-brand-900 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-32 -top-40 h-[520px] w-[520px] rounded-full bg-brand-600/60" />
        <div className="relative flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl text-brand-600"><Icon name="stars" /></span>
          <div><div className="text-lg font-extrabold">HireIQ</div><div className="text-xs text-blue-100">AI Recruitment CRM</div></div></div>
        <div className="relative mt-auto mb-auto max-w-lg">
          <h1 className="text-4xl font-extrabold leading-tight">Hire faster with AI that explains every score.</h1>
          <p className="mt-4 text-blue-100">From CV to offer letter — AI screening, proctored tests, AI interviews and client approvals in one candidate timeline.</p>
          <ul className="mt-6 flex flex-col gap-2.5 font-semibold">
            {['Explainable AI match score on every CV', 'Passkey login — no OTP by SMS or email, ever', 'Proctored tests with fair recruiter review'].map((t) => <li key={t} className="flex gap-2.5"><Icon name="check2" className="text-sky-400" />{t}</li>)}
          </ul>
        </div>
      </aside>

      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden"><span className="flex h-10 w-10 items-center justify-center rounded-ctl bg-brand-600 text-white"><Icon name="stars" /></span><b className="text-lg">HireIQ</b></div>
          <h1 className="text-3xl font-extrabold">Welcome back</h1>
          <p className="sub mt-1">{SUB[kind]}</p>
          {form}
        </div>
      </main>
      {sheetEl}
    </div>
  );
}
