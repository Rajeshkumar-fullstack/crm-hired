// The device's passkey prompt. In demo mode it lists the fictional accounts that have a passkey on
// "this device" (like the browser's own account picker); otherwise it only explains what to do.
import { useEffect, useState } from 'react';
import { Icon, Modal } from './ui';
import { auth } from '../../api/coreApi';
import { errorText } from '../../api/client';
import { demoPasskeys, getAssertion } from '../passkey';

// mode: 'signin' (pick the account) or 'confirm' (second step after the password / add a passkey)
export default function PasskeySheet({ kind = 'staff', mode = 'signin', name, title, onDone, onClose }) {
  const [accounts, setAccounts] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (mode !== 'signin') return;
    auth.passkeyAccounts(kind).then(setAccounts).catch((e) => setErr(errorText(e)));
  }, [kind, mode]);

  const go = async (userId) => {
    setBusy(true); setErr('');
    try { const assertion = await getAssertion(); await onDone({ assertion, userId }); }
    catch (e) { setErr(e?.name === 'NotAllowedError' ? 'The passkey prompt was closed. Try again.' : errorText(e)); setBusy(false); }
  };

  return (
    <Modal title={title || (mode === 'signin' ? 'Sign in with passkey' : 'Confirm with your passkey')} onClose={onClose}>
      <div className="flex flex-col items-center gap-2 pb-2 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-3xl text-brand-600"><Icon name="fingerprint" /></span>
        <p className="text-sm text-muted">Use your fingerprint, face or phone PIN{name ? ` for ${name}` : ''}.</p>
        {demoPasskeys && <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">Demo mode: your device prompt is simulated.</p>}
      </div>
      {err && <div className="mb-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">{err}</div>}
      {mode === 'signin' ? (
        <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {!accounts && !err && <div className="skeleton h-14" />}
          {accounts?.map((a) => (
            <button key={a.id} disabled={busy} onClick={() => go(a.id)} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5 text-left hover:border-brand-200 hover:bg-brand-50">
              <Icon name="person-circle" className="text-xl text-brand-600" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{a.name}</span><span className="block truncate text-xs text-muted">{a.email} · {a.role}</span></span>
            </button>
          ))}
        </div>
      ) : (
        <button className="btn-primary w-full" disabled={busy} onClick={() => go(null)}><Icon name="fingerprint" />{busy ? 'Waiting for your device…' : 'Use passkey'}</button>
      )}
    </Modal>
  );
}
