// Users & invites (section 3A): the Admin adds a person with a role; they get a one-time setup code that is
// valid 24 hours and set their own password and passkey. Nothing is sent by SMS or email.
import { useState } from 'react';
import { settings } from '../../../../api/coreApi';
import { errorText } from '../../../../api/client';
import { can, currentUser } from '../../../../shared/auth';
import { ROLE_NAME, STAFF_ROLES } from '../../../../shared/permissions';
import useLoad from '../../../../shared/hooks/useLoad';
import Load from '../../../../shared/components/Load';
import { Avatar, Badge, Icon, Modal, Toast } from '../../../../shared/components/ui';
import { ago, dateTime } from '../../../../shared/utils/when';
import { ReadOnlyNote } from './SettingsLayout';

const ST = { active: ['Active', 'ok'], setup_sent: ['Setup pending', 'warn'], deactivated: ['Turned off', 'mut'] };

export default function Users() {
  const q = useLoad(() => settings.users());
  const [role, setRole] = useState('');
  const [invite, setInvite] = useState(false);
  const [code, setCode] = useState(null);
  const [toast, setToast] = useState(null);
  const edit = can('users.update');
  const me = currentUser();
  const act = async (fn, ok) => { try { const r = await fn(); if (ok) setToast({ kind: 'ok', text: ok }); q.reload(); return r; } catch (e) { setToast({ kind: 'err', text: errorText(e) }); return null; } };

  return (
    <>
      <ReadOnlyNote />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button className={role ? 'chip-off' : 'chip-on'} onClick={() => setRole('')}>All</button>
          {STAFF_ROLES.map((r) => <button key={r} className={role === r ? 'chip-on' : 'chip-off'} onClick={() => setRole(r)}>{ROLE_NAME[r]}</button>)}
        </div>
        {can('users.create') && <button className="btn-primary" onClick={() => setInvite(true)}><Icon name="person-plus" />Add user</button>}
      </div>
      <Load q={q}>{(list) => {
        const l = list.filter((x) => !role || x.role === role);
        return (
          <section className="card overflow-hidden p-0!">
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted"><th className="px-5 py-3">Person</th><th>Role</th><th>Status</th><th>Sign-in</th><th>Last sign-in</th>{edit && <th className="pr-5 text-right">Actions</th>}</tr></thead>
                <tbody>
                  {l.map((x) => {
                    const expired = x.setup && new Date(x.setup.until) < new Date();
                    return (
                      <tr key={x.id} className="border-b border-line last:border-0">
                        <td className="px-5 py-3"><div className="flex items-center gap-2.5"><Avatar initials={x.initials} size={34} /><div><div className="font-bold">{x.name}{x.id === me.id && <span className="ml-1.5 text-xs text-muted">(you)</span>}</div><div className="text-xs text-muted">{x.email}</div></div></div></td>
                        <td>{edit && x.id !== me.id && x.status !== 'deactivated'
                          ? <select aria-label={`Role for ${x.name}`} className="input h-9 w-40" value={x.role} onChange={(e) => act(() => settings.updateUser(x.id, { role: e.target.value }), `${x.name} is now ${ROLE_NAME[e.target.value]}`)}>{STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_NAME[r]}</option>)}</select>
                          : x.role_name}</td>
                        <td><Badge kind={expired ? 'err' : ST[x.status][1]}>{expired ? 'Code expired' : ST[x.status][0]}</Badge>{x.setup && !expired && <div className="mt-1 text-xs text-muted">Code valid till {dateTime(x.setup.until)}</div>}</td>
                        <td className="text-xs">{x.status === 'active' ? <span className="flex flex-col gap-0.5">{x.passkey && <span><Icon name="fingerprint" className="text-green-700" /> Passkey</span>}{x.totp && <span><Icon name="phone" className="text-green-700" /> Authenticator</span>}</span> : '—'}</td>
                        <td className="text-muted">{x.last_login ? ago(x.last_login) : 'Never'}</td>
                        {edit && <td className="pr-5 text-right"><div className="flex justify-end gap-1.5">
                          {x.status !== 'active' && x.status !== 'deactivated' && <button className="btn-ghost h-9 px-3" onClick={async () => { const r = await act(() => settings.newSetupCode(x.id)); if (r) setCode({ ...r, name: x.name }); }}>New code</button>}
                          {x.id !== me.id && (x.status === 'deactivated'
                            ? <button className="btn-ghost h-9 px-3" onClick={() => act(() => settings.updateUser(x.id, { status: 'active' }), `${x.name} turned on`)}>Turn on</button>
                            : <button className="btn-danger h-9 px-3" onClick={() => window.confirm(`Turn off ${x.name}? They can’t sign in until you turn them on again.`) && act(() => settings.updateUser(x.id, { status: 'deactivated' }), `${x.name} turned off`)}>Turn off</button>)}
                        </div></td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      }}</Load>
      {invite && <InviteModal onClose={() => setInvite(false)} onDone={(x) => { setInvite(false); setCode({ code: x.setup.code, until: x.setup.until, name: x.name }); q.reload(); }} />}
      {code && (
        <Modal title="One-time setup code" onClose={() => setCode(null)} footer={<button className="btn-primary" onClick={() => setCode(null)}>Done</button>}>
          <p className="text-sm">Give this code to <b>{code.name}</b> in person or on a call. They open <b>{window.location.origin}/setup</b>, enter it, set a password and add a passkey.</p>
          <div className="my-4 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50 py-5 text-center font-mono text-3xl font-extrabold tracking-[0.2em] text-brand-900" aria-label="Setup code">{code.code}</div>
          <p className="text-xs text-muted">Valid until {dateTime(code.until)} (24 hours) and works once. We never send it by SMS or email.</p>
          <button className="btn-ghost mt-3" onClick={() => navigator.clipboard?.writeText(code.code)}><Icon name="clipboard" />Copy code</button>
        </Modal>
      )}
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
    </>
  );
}

function InviteModal({ onClose, onDone }) {
  const [f, setF] = useState({ name: '', email: '', role: 'recruiter' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { onDone(await settings.invite(f)); } catch (er) { setErr(errorText(er)); } finally { setBusy(false); }
  };
  return (
    <Modal title="Add a user" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
        <label className="label">Full name<input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></label>
        <label className="label">Work email<input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label className="label">Role<select className="input" aria-describedby="invite-role-hint" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_NAME[r]}</option>)}</select>
          <span id="invite-role-hint" className="text-xs font-medium text-muted" aria-hidden="true">What each role can do is set on Roles &amp; permissions.</span></label>
        <div className="flex justify-end gap-2.5"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy || !f.name || !f.email}>{busy ? 'Adding…' : 'Add and get setup code'}</button></div>
      </form>
    </Modal>
  );
}
