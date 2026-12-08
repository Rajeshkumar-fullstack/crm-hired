// Roles & permissions (section 4A): one row per module, one tick per action, and the scope
// (all / own / own jobs / assigned). Only the Admin changes it; every change goes to the audit log.
import { useState } from 'react';
import { settings } from '../../../../api/coreApi';
import { errorText } from '../../../../api/client';
import { can, currentUser, updateUser } from '../../../../shared/auth';
import { ACTION_LABEL, ROLES, ROLE_DEFAULTS, SCOPES } from '../../../../shared/permissions';
import useLoad from '../../../../shared/hooks/useLoad';
import Load from '../../../../shared/components/Load';
import { Icon, Toast } from '../../../../shared/components/ui';
import { ReadOnlyNote } from './SettingsLayout';

const ALL_ACTIONS = ['create', 'read', 'update', 'delete', 'approve', 'override', 'review', 'export'];

export default function Roles() {
  const q = useLoad(() => settings.roles());
  return <Load q={q}>{(d) => <Matrix d={d} onSaved={(role, cell) => q.setData((x) => ({ ...x, matrix: { ...x.matrix, [role]: cell } }))} />}</Load>;
}

function Matrix({ d, onSaved }) {
  const edit = can('settings.edit');
  const [role, setRole] = useState('recruiter');
  const [edits, setEdits] = useState({}); // unsaved changes per role
  const m = edits[role] || d.matrix[role];
  const setM = (x) => setEdits((e) => ({ ...e, [role]: x }));
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(m) !== JSON.stringify(d.matrix[role]);
  const toggle = (mod, a) => {
    const cell = m[mod]; const has = cell.actions.includes(a);
    let actions = has ? cell.actions.filter((x) => x !== a) : [...cell.actions, a];
    if (!has && a !== 'read' && !actions.includes('read')) actions = ['read', ...actions]; // any action needs read
    if (has && a === 'read') actions = [];
    setM({ ...m, [mod]: { actions, scope: actions.length ? (cell.scope === 'none' ? 'all' : cell.scope) : 'none' } });
  };
  const save = async () => {
    setBusy(true);
    try {
      const x = await settings.saveRole(role, m); onSaved(role, x); setEdits((e) => ({ ...e, [role]: null }));
      if (currentUser().role === role) updateUser({ permissions: x });
      setToast({ kind: 'ok', text: `${ROLES.find((r) => r[0] === role)[1]} permissions saved · logged in the audit trail` });
    } catch (e) { setToast({ kind: 'err', text: errorText(e) }); } finally { setBusy(false); }
  };
  return (
    <>
      <ReadOnlyNote />
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Role">
        {ROLES.map(([k, l]) => <button key={k} role="tab" aria-selected={role === k} className={role === k ? 'chip-on' : 'chip-off'} onClick={() => setRole(k)}>{l}</button>)}
      </div>
      <section className="card overflow-hidden p-0!">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted"><th className="px-5 py-3">Module</th>{ALL_ACTIONS.map((a) => <th key={a} className="text-center">{ACTION_LABEL[a]}</th>)}<th className="pr-5">Scope</th></tr></thead>
            <tbody>
              {d.modules.map((mod) => {
                const cell = m[mod.key] || { actions: [], scope: 'none' };
                return (
                  <tr key={mod.key} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 font-bold">{mod.label}</td>
                    {ALL_ACTIONS.map((a) => (
                      <td key={a} className="text-center">{mod.actions.includes(a)
                        ? <input type="checkbox" className="h-4 w-4 accent-brand-600" aria-label={`${mod.label}: ${ACTION_LABEL[a]}`} checked={cell.actions.includes(a)} disabled={!edit} onChange={() => toggle(mod.key, a)} />
                        : <span className="text-slate-300">·</span>}</td>
                    ))}
                    <td className="pr-5">
                      <select className="input h-9 w-36" aria-label={`${mod.label} scope`} value={cell.scope} disabled={!edit || !cell.actions.length} onChange={(e) => setM({ ...m, [mod.key]: { ...cell, scope: e.target.value } })}>
                        {Object.entries(SCOPES).filter(([k]) => k !== 'none' || !cell.actions.length).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-muted">Own = records they created · Own jobs = candidates of their jobs · Assigned = candidates they interview · Shortlisted = candidates shared with the client. The server checks these on every request.</p>
      {edit && (
        <div className="flex flex-wrap justify-end gap-2.5">
          <button className="btn-ghost" disabled={busy} onClick={() => setM(JSON.parse(JSON.stringify(ROLE_DEFAULTS[role])))}><Icon name="arrow-counterclockwise" />Reset to default</button>
          <button className="btn-ghost" disabled={!dirty || busy} onClick={() => setEdits((e) => ({ ...e, [role]: null }))}>Discard</button>
          <button className="btn-primary" disabled={!dirty || busy} onClick={save}><Icon name="check2" />{busy ? 'Saving…' : 'Save permissions'}</button>
        </div>
      )}
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
    </>
  );
}
