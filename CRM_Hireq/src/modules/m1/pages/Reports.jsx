// Reports (design "Reports and analytics"): time-to-hire trend, source quality, recruiter performance and
// cost per hire. Filters by recruiter, source and job. Export: PDF (print) or Excel (CSV) – roles with reports.export.
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { home } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { can } from '../../../shared/auth';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Card, Icon, PageHeader, Toast } from '../../../shared/components/ui';
import { rupees } from '../../../shared/utils/when';
import { Funnel } from './Dashboard';

const BLUES = ['#1E3A8A', '#2563EB', '#60A5FA', '#BFDBFE'];

export default function Reports() {
  const [f, setF] = useState({ recruiter: '', source: '', job: '' });
  const q = useLoad(() => home.reports(f), [f.recruiter, f.source, f.job]);
  const [toast, setToast] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const exportAs = async (format, d) => {
    try {
      await home.exportReport(format); // logged in the audit trail
      if (format === 'pdf') { window.print(); return; }
      const rows = [['Section', 'Name', 'Value 1', 'Value 2'],
        ...d.time_to_hire.map((r) => ['Time to hire (days)', r.month, r.days, '']),
        ...d.sources.map((r) => ['Source quality (hires per 100)', r.name, r.applied, r.per100]),
        ...d.recruiters.map((r) => ['Recruiter', r.name, `${r.screened} screened`, `${r.hires} hires`]),
        ...d.cost.parts.map((r) => ['Cost per hire (₹)', r.label, r.value, ''])];
      const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv' }));
      a.download = 'hireiq-hiring-report.csv'; a.click(); URL.revokeObjectURL(a.href);
      setToast({ kind: 'ok', text: 'Report downloaded (opens in Excel)' });
    } catch (e) { setToast({ kind: 'err', text: errorText(e) }); }
  };

  return (
    <>
      <PageHeader title="Reports" sub="Hiring analytics · numbers cover what your role can see">
        {can('reports.export') && q.data && <>
          <button className="btn-ghost" onClick={() => exportAs('pdf', q.data)}><Icon name="file-earmark-pdf" />Export PDF</button>
          <button className="btn-ghost" onClick={() => exportAs('excel', q.data)}><Icon name="file-earmark-spreadsheet" />Export Excel</button>
        </>}
      </PageHeader>
      {q.data && (
        <div className="grid gap-3 sm:grid-cols-3 print:hidden">
          <label className="label">Recruiter<select className="input" value={f.recruiter} onChange={set('recruiter')}><option value="">All recruiters</option>{q.data.filters.recruiters.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label className="label">Source<select className="input" value={f.source} onChange={set('source')}><option value="">All sources</option>{q.data.filters.sources.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="label">Job<select className="input" value={f.job} onChange={set('job')}><option value="">All jobs</option>{q.data.filters.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
        </div>
      )}
      <Load q={q} rows={6}>{(d) => (
        <>
          {d.scope !== 'all' && <p className="rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900"><Icon name="info-circle" /> You see the numbers for your own jobs only.</p>}
          {!d.count && <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800">No candidates match these filters.</p>}
          <div className="grid gap-5 xl:grid-cols-2">
            <Card title="Time to hire" right={<span className="text-xs text-muted">Average days, last 6 months</span>}>
              <div className="h-64" role="img" aria-label={`Time to hire fell from ${d.time_to_hire[0].days} to ${d.time_to_hire.at(-1).days} days`}>
                <ResponsiveContainer><LineChart data={d.time_to_hire} margin={{ left: -18, right: 8, top: 8 }}>
                  <CartesianGrid stroke="#E2E8F0" vertical={false} /><XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} /><YAxis tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip formatter={(v) => [`${v} days`, 'Time to hire']} /><Line type="monotone" dataKey="days" stroke="#2563EB" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart></ResponsiveContainer>
              </div>
            </Card>
            <Card title="Source quality" right={<span className="text-xs text-muted">Hires per 100 applicants</span>}>
              <div className="h-64" role="img" aria-label="Hires per 100 applicants by source">
                <ResponsiveContainer><BarChart data={d.sources} layout="vertical" margin={{ left: 20, right: 16 }}>
                  <CartesianGrid stroke="#E2E8F0" horizontal={false} /><XAxis type="number" tickLine={false} axisLine={false} fontSize={12} /><YAxis type="category" dataKey="name" width={92} tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip formatter={(v, n, p) => [`${v} per 100 · ${p.payload.applied} applied`, 'Hires']} /><Bar dataKey="per100" fill="#2563EB" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart></ResponsiveContainer>
              </div>
            </Card>
          </div>
          <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
            <Card title="Recruiter performance">
              <div className="-mx-5 relative overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted"><th className="px-5 py-2.5">Recruiter</th><th>Open jobs</th><th>Screened</th><th>Hires</th><th>Avg. days</th><th className="pr-5">Offer accept</th></tr></thead>
                  <tbody>{d.recruiters.map((r) => (
                    <tr key={r.id} className="border-b border-line last:border-0"><td className="px-5 py-3 font-bold">{r.name}</td><td>{r.open_jobs}</td><td>{r.screened}</td><td>{r.hires}</td><td>{r.avg_days}</td><td className="pr-5">{r.offer_accept}%</td></tr>
                  ))}{!d.recruiters.length && <tr><td colSpan={6} className="px-5 py-6 text-center text-muted">No recruiters to show.</td></tr>}</tbody>
                </table>
              </div>
            </Card>
            <Card title="Cost per hire" right={<b className="text-lg">{rupees(d.cost.total)}</b>}>
              <div className="flex items-center gap-4">
                <div className="h-40 w-40 flex-none" role="img" aria-label="Cost per hire split">
                  <ResponsiveContainer><PieChart><Pie data={d.cost.parts} dataKey="value" nameKey="label" innerRadius={44} outerRadius={70} paddingAngle={2}>{d.cost.parts.map((p, i) => <Cell key={p.label} fill={BLUES[i % 4]} />)}</Pie><Tooltip formatter={(v) => rupees(v)} /></PieChart></ResponsiveContainer>
                </div>
                <ul className="flex flex-1 flex-col gap-2 text-sm">{d.cost.parts.map((p, i) => <li key={p.label} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: BLUES[i % 4] }} /><span className="flex-1">{p.label}</span><b>{rupees(p.value)}</b></li>)}</ul>
              </div>
            </Card>
          </div>
          <Card title="Hiring funnel"><Funnel rows={d.funnel} /></Card>
        </>
      )}</Load>
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
    </>
  );
}
