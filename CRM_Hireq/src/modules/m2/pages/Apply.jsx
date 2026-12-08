// Apply (design "Apply"): 1 your details + password → 2 CV and consent → 3 passkey. No OTP anywhere (3A).
// Same email or phone for the same job is blocked. Someone who already has a candidate account signs in
// first; the new application then links to their existing profile (workflow step 2).
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { careers, portal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { currentUser, signIn } from '../../../shared/auth';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import PasskeySheet from '../../../shared/components/PasskeySheet';
import { createPasskey, passkeySupported } from '../../../shared/passkey';
import { Card, Icon } from '../../../shared/components/ui';
import { strong } from '../../m1/pages/Setup';

const SOURCES = ['Career page', 'LinkedIn', 'Naukri', 'Indeed', 'Referral', 'WhatsApp'];

export default function Apply() {
  const { id } = useParams();
  const signedIn = currentUser().kind === 'candidate';
  const q = useLoad(() => Promise.all([careers.job(id), signedIn ? portal.me() : null]), [id, signedIn]);
  // Fresh form for each job and each signed-in person (no state carried over from another job)
  return <Load q={q}>{([j, me]) => <Wizard key={`${j.id}-${me?.email || ''}`} j={j} me={me} />}</Load>;
}

function Wizard({ j, me }) {
  const nav = useNavigate();
  const file = useRef(null);
  const steps = me ? ['Your details', 'Your CV'] : ['Your details', 'Your CV', 'Passkey'];
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: me?.name || '', email: me?.email || '', phone: me?.phone?.replace(/^\+91\s?/, '').replace(/\s/g, '') || '', source: 'Career page' });
  const [pw, setPw] = useState('');
  const [cv, setCv] = useState(null);
  const [consent, setConsent] = useState(false);
  const [passkey, setPasskey] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const back = `/careers/jobs/${j.id}/apply`;

  const digits = f.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  const rules = strong(pw);
  const bad = { name: f.name.trim().length < 3 && 'Enter your full name', email: !/^\S+@\S+\.\S+$/.test(f.email) && 'Enter a full email address, like name@mail.com',
    phone: !/^[6-9]\d{9}$/.test(digits) && 'Enter your 10-digit mobile number', pw: !me && !rules.every(Boolean) && 'Use at least 10 characters with a capital letter and a number' };
  const cvBad = cv && (!/\.(pdf|docx?)$/i.test(cv.name) ? 'Upload a PDF or Word file' : cv.size > 5 * 1024 * 1024 ? 'The file is over 5 MB' : '');

  const next1 = async (e) => {
    e.preventDefault(); setTouched({ name: 1, email: 1, phone: 1, pw: 1 });
    if (Object.values(bad).some(Boolean)) return;
    setBusy(true); setErr(null);
    try {
      const r = await careers.check({ job_id: j.id, email: f.email.trim(), phone: digits });
      if (r.existing_profile && !me) setErr({ text: 'You already have a candidate account with this email or mobile number. Sign in, and this application links to your profile.', signin: true });
      else setStep(1);
    } catch (er) { setErr({ text: errorText(er), signin: er?.response?.status === 409 }); } finally { setBusy(false); }
  };
  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await careers.apply({ job_id: j.id, ...f, phone: digits, cv: { name: cv.name, size: cv.size }, consent, password: me ? undefined : pw, passkey: !!me || passkey });
      signIn(r);
      nav('/portal', { replace: true, state: { applied: j.title, linked: r.linked } });
    } catch (er) { setErr({ text: errorText(er), signin: er?.response?.status === 409 }); } finally { setBusy(false); }
  };
  const field = (k, l, t, ac, extra = {}) => (
    <label key={k} className="label">{l}
      {k === 'phone'
        ? <span className="flex"><span className="flex items-center rounded-l-ctl border border-r-0 border-line bg-slate-50 px-3 text-sm font-bold">+91</span><input className="input rounded-l-none" type={t} autoComplete={ac} inputMode="numeric" value={f.phone} onChange={set(k)} onBlur={() => setTouched({ ...touched, [k]: 1 })} aria-invalid={!!(touched[k] && bad[k])} {...extra} /></span>
        : <input className="input" type={t} autoComplete={ac} value={f[k]} onChange={set(k)} onBlur={() => setTouched({ ...touched, [k]: 1 })} aria-invalid={!!(touched[k] && bad[k])} {...extra} />}
      {touched[k] && bad[k] && <span className="text-xs font-semibold text-red-700">{bad[k]}</span>}
    </label>
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link to={`/careers/jobs/${j.id}`} className="text-sm font-bold text-brand-600"><Icon name="arrow-left" /> {j.title}</Link>
      <div><p className="text-xs font-extrabold uppercase tracking-wide text-brand-600">{j.title} · {j.company}</p><h1 className="h1 mt-1">Apply</h1></div>
      <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0,1fr))` }} aria-label="Steps">
        {steps.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className={`rounded-lg border-t-4 pt-2 text-xs font-bold ${i <= step ? 'border-brand-600 text-brand-700' : 'border-slate-200 text-muted'}`}>{i + 1} · {s}</li>)}
      </ol>
      {err && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" /> {err.text}{err.signin && <> <Link className="underline" to={`/portal/login?next=${encodeURIComponent(err.text.includes('already applied') ? '/portal' : back)}`}>Sign in to your portal</Link></>}</div>}

      {step === 0 && (
        <Card><form className="flex flex-col gap-4" onSubmit={next1} noValidate>
          {me && <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900"><Icon name="person-check" /> Signed in as <b>{me.name}</b>. This application links to your profile.</p>}
          {field('name', 'Full name', 'text', 'name', { readOnly: !!me })}
          {field('email', 'Email', 'email', 'email', { readOnly: !!me })}
          {field('phone', 'Mobile', 'tel', 'tel', { readOnly: !!me })}
          {!me && <>
            {field('pw', 'Create password', 'password', 'new-password', { value: pw, onChange: (e) => setPw(e.target.value) })}
            <ul className="-mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">{['10+ characters', 'A capital letter', 'A number'].map((t, i) => <li key={t} className={rules[i] ? 'text-green-700' : 'text-muted'}><Icon name={rules[i] ? 'check-circle-fill' : 'circle'} /> {t}</li>)}</ul>
          </>}
          <label className="label">How did you hear about this job?<select className="input" value={f.source} onChange={set('source')}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <button className="btn-primary h-12" disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button>
          {!me && <p className="text-center text-xs text-muted">Already applied before? <Link className="font-bold text-brand-600" to={`/portal/login?next=${encodeURIComponent(back)}`}>Sign in first</Link></p>}
        </form></Card>
      )}

      {step === 1 && (
        <Card>
          <div className="flex flex-col gap-4">
            <button type="button" onClick={() => file.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setCv(e.dataTransfer.files[0]); }}
              className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50 px-4 py-8 text-center">
              <Icon name={cv ? 'file-earmark-check' : 'cloud-arrow-up'} className="text-3xl text-brand-600" />
              <b>{cv ? cv.name : 'Upload your CV'}</b><span className="text-xs text-muted">{cv ? 'Choose another file' : 'PDF or Word · up to 5 MB'}</span>
            </button>
            <input ref={file} type="file" accept=".pdf,.doc,.docx" className="hidden" aria-label="CV file" onChange={(e) => setCv(e.target.files[0] || null)} />
            {cvBad && <span className="text-sm font-semibold text-red-700">{cvBad}</span>}
            <label className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>I agree that Zenith Tech uses my CV and details for this and similar jobs, and that tests and interviews are recorded for review. I can download or delete my data from my portal any time (DPDP Act 2023).</span></label>
            <div className="flex justify-between gap-2.5"><button className="btn-ghost" onClick={() => setStep(0)}>Back</button>
              {me ? <button className="btn-primary" disabled={!cv || !!cvBad || !consent || busy} onClick={submit}>{busy ? 'Sending…' : 'Submit application'}</button>
                : <button className="btn-primary" disabled={!cv || !!cvBad || !consent} onClick={() => setStep(2)}>Continue</button>}</div>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-3xl text-brand-600"><Icon name="fingerprint" /></span>
            <b className="text-lg">Add a passkey</b>
            <p className="max-w-md text-sm text-muted">Next time, sign in with your fingerprint, face or phone PIN. You’ll take tests, join interviews and accept your offer in the portal. We never send OTPs.</p>
            {passkey ? <span className="font-bold text-green-700"><Icon name="check-circle-fill" /> Passkey added</span>
              : <button className="btn-primary" onClick={() => setSheet(true)} disabled={!passkeySupported()}><Icon name="fingerprint" />Add passkey</button>}
            {!passkeySupported() && <p className="text-xs text-amber-800">This browser can’t create passkeys. Add one later from a phone or laptop that supports them.</p>}
          </div>
          <div className="mt-5 flex justify-between gap-2.5"><button className="btn-ghost" onClick={() => setStep(1)}>Back</button><button className="btn-primary" disabled={busy || (!passkey && passkeySupported())} onClick={submit}>{busy ? 'Sending…' : 'Submit application'}</button></div>
        </Card>
      )}
      {sheet && <PasskeySheet kind="candidate" mode="confirm" title="Add a passkey" name={f.name} onClose={() => setSheet(false)} onDone={async () => { await createPasskey(); setPasskey(true); setSheet(false); }} />}
    </div>
  );
}
