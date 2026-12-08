// Audit log (rule 6.5): every recording view, override, decision, permission change and export.
import { useEffect, useState } from 'react';
import { settings } from '../../../../api/coreApi';
import useLoad from '../../../../shared/hooks/useLoad';
import Load from '../../../../shared/components/Load';
import { Icon } from '../../../../shared/components/ui';
import { dateTime } from '../../../../shared/utils/when';

const ACTIONS = [['', 'All actions'], ['auth', 'Sign-ins'], ['users', 'Users'], ['role_permissions', 'Permissions'], ['jobs', 'Jobs'], ['screening', 'Screening overrides & fake CV'],
  ['candidates', 'Candidates'], ['proctoring', 'Integrity reviews'], ['interviews', 'Interviews'], ['recordings', 'Recording views'], ['reports', 'Exports'], ['settings', 'Settings'], ['privacy', 'Privacy requests']];

export default function Audit() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setTerm(q); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);
  const r = useLoad(() => settings.audit({ q: term, action, page }), [term, action, page]);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_260px]">
        <label className="relative"><span className="sr-only">Search the audit log</span><Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9" placeholder="Search person, record or reason" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <select className="input" aria-label="Action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>{ACTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <Load q={r}>{(d) => (
        <section className="card overflow-hidden p-0!">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted"><th className="px-5 py-3">When (IST)</th><th>Who</th><th>Action</th><th>Record</th><th className="pr-5">Reason / detail</th></tr></thead>
              <tbody>
                {d.results.map((e) => (
                  <tr key={e.id} className="border-b border-line align-top last:border-0">
                    <td className="whitespace-nowrap px-5 py-3 text-muted">{dateTime(e.at)}</td><td className="py-3 font-bold">{e.by}</td>
                    <td className="py-3"><code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{e.action}</code></td><td className="py-3">{e.target}</td><td className="py-3 pr-5 text-muted">{e.reason || e.detail || '—'}</td>
                  </tr>
                ))}
                {!d.results.length && <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">No entries match.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm">
            <span className="text-muted">{d.count} entries</span>
            <div className="flex items-center gap-2"><button className="btn-ghost h-9 px-3" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><Icon name="chevron-left" /></button><span>Page {d.page} of {d.pages}</span><button className="btn-ghost h-9 px-3" disabled={page >= d.pages} onClick={() => setPage(page + 1)} aria-label="Next page"><Icon name="chevron-right" /></button></div>
          </div>
        </section>
      )}</Load>
    </>
  );
}
