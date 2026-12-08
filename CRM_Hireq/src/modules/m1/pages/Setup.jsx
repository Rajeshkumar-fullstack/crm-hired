// First-time setup with the one-time code from the Admin (valid 24 hours): set a password, add a
// passkey and, as a backup, the authenticator app (section 3A). Nothing is sent by SMS or email.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { auth } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { signIn } from '../../../shared/auth';
import { Icon } from '../../../shared/components/ui';
import PasskeySheet from '../../../shared/components/PasskeySheet';
import { createPasskey } from '../../../shared/passkey';
import { landingFor } from '../landing';

export const strong = (p) => [p.length >= 10, /[A-Z]/.test(p), /\d/.test(p)];

export default function Setup() {
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [code, setCode] = useState('');
  const [who, setWho] = useState(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [passkey, setPasskey] = useState(false);
  const [totp, setTotp] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);
  const rules = strong(pw);

  const check = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { setWho(await auth.checkSetup(code)); setStep(2); } catch (x) { setErr(errorText(x)); } finally { setBusy(false); } };
  const finish = async () => { setBusy(true); setErr(''); try { const r = await auth.completeSetup({ code, password: pw, passkey, totp }); setResult(r); setStep(4); } catch (x) { setErr(errorText(x)); } finally { setBusy(false); } };

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-10">
      <div className="card w-full max-w-lg p-7">
        <div className="mb-6 flex items-center gap-2.5"><span className="flex h-10 w-10 items-center justify-center rounded-ctl bg-brand-600 text-white"><Icon name="stars" /></span><b className="text-lg">HireIQ · first-time setup</b></div>
        <ol className="mb-6 grid grid-cols-4 gap-2 text-center text-xs font-bold">
          {['Setup code', 'Password', 'Passkey', 'Done'].map((t, i) => <li key={t} className={`rounded-lg py-2 ${step > i ? 'bg-brand-600 text-white' : step === i + 1 ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-muted'}`}>{i + 1} · {t}</li>)}
        </ol>
        {err && <div role="alert" className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">{err}</div>}

        {step === 1 && (
          <form onSubmit={check} className="flex flex-col gap-4">
            <p className="sub">Your Admin gave you a one-time code in person. It works for 24 hours.</p>
            <label className="label">One-time setup code<input className="input font-mono uppercase tracking-widest" placeholder="K7Q4-29XM" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></label>
            <button className="btn-primary h-12" disabled={busy || code.replace('-', '').length < 8}>{busy ? 'Checking…' : 'Continue'}</button>
            <Link to="/login" className="text-center text-sm font-semibold text-muted">Back to sign in</Link>
          </form>
        )}
        {step === 2 && who && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl bg-brand-50 px-4 py-3 text-sm"><b>{who.name}</b> · {who.email} · {who.role}</div>
            <label className="label">Create a password<input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
            <ul className="flex flex-col gap-1 text-xs font-semibold">
              {['At least 10 characters', 'One capital letter', 'One number'].map((t, i) => <li key={t} className={rules[i] ? 'text-green-700' : 'text-muted'}><Icon name={rules[i] ? 'check-circle-fill' : 'circle'} /> {t}</li>)}
            </ul>
            <label className="label">Type it again<input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
              {pw2 && pw2 !== pw && <span className="text-xs font-semibold text-red-700">The passwords don’t match.</span>}</label>
            <button className="btn-primary h-12" disabled={!rules.every(Boolean) || pw !== pw2} onClick={() => setStep(3)}>Continue</button>
          </div>
        )}
        {step === 3 && (
          <div className="flex flex-col gap-4">
            <p className="sub">A passkey lets you sign in with your fingerprint, face or phone PIN. You need one to finish.</p>
            {passkey ? <div className="flex items-center gap-2 rounded-xl bg-green-50 px-4 py-3 text-sm font-bold text-green-700"><Icon name="check-circle-fill" />Passkey added on this device</div>
              : <button className="btn-primary h-12" onClick={() => setSheet(true)}><Icon name="fingerprint" />Add a passkey</button>}
            <label className="flex items-start gap-3 rounded-xl border border-line px-4 py-3 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-brand-600" checked={totp} onChange={(e) => setTotp(e.target.checked)} />
              <span><b>Also set up an authenticator app</b> (recommended backup). You scan a QR code on the next screen.</span></label>
            <button className="btn-primary h-12" disabled={!passkey || busy} onClick={finish}>{busy ? 'Saving…' : 'Finish setup'}</button>
          </div>
        )}
        {step === 4 && result && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 rounded-xl bg-green-50 px-4 py-3 text-sm font-bold text-green-700"><Icon name="check-circle-fill" />You’re all set, {result.user.name.split(' ')[0]}.</div>
            {totp && (
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line p-4">
                <div className="grid h-28 w-28 flex-none grid-cols-7 gap-0.5 bg-white p-1" aria-label="QR code for the authenticator app">
                  {Array.from({ length: 49 }).map((_, i) => <span key={i} className={(i * 7 + (i % 5) * 3) % 4 < 2 ? 'bg-ink' : 'bg-white'} />)}
                </div>
                <div className="min-w-0 flex-1 text-sm">Scan this in Google or Microsoft Authenticator, or type the key:<div className="mt-1 font-mono font-bold">{result.totp_secret}</div></div>
              </div>
            )}
            <button className="btn-primary h-12" onClick={() => { signIn(result); nav(landingFor(result.user), { replace: true }); }}>Open HireIQ</button>
          </div>
        )}
      </div>
      {sheet && <PasskeySheet mode="confirm" title="Add a passkey" name={who?.name} onClose={() => setSheet(false)} onDone={async () => { await createPasskey(); setPasskey(true); setSheet(false); }} />}
    </div>
  );
}
