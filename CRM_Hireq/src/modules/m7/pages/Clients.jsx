import { useState } from 'react';
import { dateTime } from '../../../shared/utils/when';
import { Icon, Modal } from '../../../shared/components/ui';
import { can, currentUser } from '../../../shared/auth';
import { m7Clients } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Table, Notice } from '../components/Common';
export default function Clients() {
    const q = useLoad(() => m7Clients.list(), []), [modal, M] = useState(null), [msg, T] = useState(''), [err, E] = useState(''), [busy, B] = useState(false);
    const admin = currentUser().role === 'admin' && can('users.create');
    async function handleDelete(row) {
        if (busy || !can('users.delete')) return;
        if (!window.confirm(`Delete client access for ${row.name}?`)) return;
        B(true);
        try {
            await m7Clients.remove(row.id);
            await q.reload();
            T('Client access removed successfully.');
        } catch (error) {
            T('Could not delete client access: ' + errorText(error));
        } finally {
            B(false);
        }
    }
    async function invite(e) {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        B(true);
        E('');
        try {
            const x = await m7Clients.invite(data);
            M({ code: { ...x.setup, name: x.name || data.name } });
            q.reload();
            T('Client invitation created.');
        }
        catch (x) {
            E(errorText(x));
        }
        finally {
            B(false);
        }
    }
    return <>
    <Load q={q}>
        {rows => <Table title="Client portal · Client management" rows={rows.map(r => ({ ...r, passkey: r.passkey ? 'Registered' : 'Setup pending' }))} columns={[["name", "Name"], ["email", "Work email"], ["client", "Company"], ["status", "Status"], ["passkey", "Passkey"]]} extra={admin && <button className="btn-primary" onClick={() => {
                    E('');
                    M({ invite: true });
                }}><Icon name="plus-lg"/>Invite client</button>} action={r => <><button className="btn-ghost" title="View" onClick={() => M({ row: r })}>
            <Icon name="eye"/>
            </button>
            {can('users.delete') && <button type="button" className="btn-ghost text-red-600" title="Delete" aria-label={`Delete ${r.name}`} disabled={busy} onClick={() => handleDelete(r)}>
                <Icon name="trash"/>
            </button>}
            </>}/>}
    </Load>
    <Notice message={msg} clear={() => T('')}/>
        {modal && <Modal title={modal.invite ? 'Invite client' : modal.code ? 'One-time setup code' : 'Client details'} onClose={() => M(null)} footer={modal.code ? <button className="btn-primary" onClick={() => M(null)}>Done</button> : undefined}>
            {modal.invite ? <form className="grid gap-4" onSubmit={invite}>
                {[['name', 'Full name', 'text'], ['email', 'Work email', 'email'], ['client', 'Company', 'text']].map(([k, l, t]) => <label key={k} className="label">
                {l}
                <input name={k} type={t} className="input" required/>
                </label>)}
            <p className="text-sm text-muted">The client creates their own password and passkey using a setup code.</p>
                {err && <p role="alert" className="text-red-700">
                {err}
                </p>}
            <button disabled={busy} className="btn-primary">
            {busy ? 'Creating…' : 'Generate setup code'}
            </button>
            </form> : modal.code ? <>
            <p className="text-sm">Give this code to <b>
            {modal.code.name}
            </b> in person or on a call. They open <b>{window.location.origin}/setup</b>, enter it, set a password and add a passkey.</p>
          
            <div className="my-4 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50 py-5 text-center font-mono text-3xl font-extrabold tracking-[0.2em] text-brand-900" aria-label="Setup code">
            {modal.code.code}
            </div>
          
            <p className="text-xs text-muted">Valid until {dateTime(modal.code.until)} (24 hours) and works once. We never send it by SMS or email.</p>
          
            <button className="btn-ghost mt-3" onClick={() => navigator.clipboard?.writeText(modal.code.code)}><Icon name="clipboard"/>Copy code</button>
            </> : <dl className="space-y-3">
                {['name', 'email', 'client', 'status', 'passkey'].map(k => <div key={k}>
                <dt className="capitalize text-muted">
                {k}
                </dt>
                <dd>
                {modal.row[k]}
                </dd>
                </div>)}
            </dl>}
        </Modal>}
    </>;
}
