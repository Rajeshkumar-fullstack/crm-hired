import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, PageHeader, Toast } from '../../../shared/components/ui';
export function Notice({ message, clear }) {
    return message && <div className={`fixed top-20 right-4 z-50 rounded-xl border px-4 py-3 text-sm ${/could not|error|failed/i.test(message) ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'} shadow-lift`} role="status">
    {message} 
    <button onClick={clear} aria-label="Dismiss">
    <Icon name="x-lg"/>
    </button>
    </div>;
}
export function Table({ title, rows, columns, action, extra }) {
    const [q, S] = useState(''), [p, P] = useState(1);
    const filtered = rows.filter(r => JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
    const pages = Math.max(1, Math.ceil(filtered.length / 5)), page = Math.min(p, pages);
    return <>
    <PageHeader title={title} sub="Manage hiring records">
    {extra}
    </PageHeader>
    <input className="input max-w-sm" placeholder="Search records" value={q} onChange={e => {
            S(e.target.value);
            P(1);
        }}/>
    <section className="card overflow-x-auto">
    <table className="w-full text-sm">
    <thead>
    <tr className="border-b border-line text-left text-xs uppercase text-muted">
        {columns.map(([k, l]) => <th className="p-3" key={k}>
        {l}
        </th>)}
    <th className="p-3 text-center">Actions</th>
    </tr>
    </thead>
    <tbody>
        {filtered.slice((page - 1) * 5, page * 5).map(r => <tr key={r.id} className="border-b border-line">
            {columns.map(([k]) => <td key={k} className="p-3">
            {r[k]}
            </td>)}
        <td className="p-3">
        <div className="flex justify-center gap-2">
        {action(r)}
        </div>
        </td>
        </tr>)}
    </tbody>
    </table>
    {!filtered.length && <p className="p-4 text-muted">No records found.</p>}
    <div className="flex items-center justify-between pt-3 text-sm">
    <span>{filtered.length} records</span>
    <div className="flex items-center gap-2"><button className="btn-ghost" disabled={page === 1} onClick={() => P(page - 1)}>Previous</button>Page {page} of {pages}<button className="btn-ghost" disabled={page === pages} onClick={() => P(page + 1)}>Next</button></div>
    </div>
    </section>
    </>;
}
export function Back({ to, label = "candidates" }) {
    return <Link className="text-sm font-bold text-brand-600" to={to}>← Back to {label}</Link>;
}
