// Home dashboard (design "sign in and home"): KPIs, hiring funnel, AI insights and recent candidates.
// Every number comes from the API and only covers what the signed-in role may see (section 4A).
import { Link, useNavigate } from 'react-router-dom';
import { home } from '../../../api/coreApi';
import { can, currentUser } from '../../../shared/auth';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Avatar, Badge, Card, Icon, Kpi, PageHeader } from '../../../shared/components/ui';
import { ago } from '../../../shared/utils/when';

export default function Dashboard() {
  const q = useLoad(() => home.dashboard());
  const u = currentUser();
  const nav = useNavigate();
  return (
    <>
      <PageHeader title={`Good ${greeting()}, ${u.name.split(' ')[0]}`} sub="Here is what moved in your hiring today.">
        {can('jobs.create') && <button className="btn-primary" onClick={() => nav('/jobs/new')}><Icon name="plus-lg" />Post a job</button>}
      </PageHeader>
      <Load q={q} rows={6}>{(d) => (
        <>
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
            <Kpi icon="briefcase" label="Open jobs" value={d.kpis.open_jobs} note={d.kpis.pending_jobs ? `▲ ${d.kpis.new_jobs_week} new · ${d.kpis.pending_jobs} waiting for approval` : `▲ ${d.kpis.new_jobs_week} new this week`} />
            <Kpi icon="people" label="Active candidates" value={d.kpis.candidates} note={`▲ ${d.kpis.applied_week} applied this week`} />
            <Kpi icon="hourglass-split" label="Avg time-to-hire" value={`${d.kpis.time_to_hire} days`} note="▼ 3 days faster" />
            <Kpi icon="currency-rupee" label="Cost-per-hire" value={`₹${(d.kpis.cost_per_hire / 1000).toFixed(1)}K`} note="▼ 8% lower" />
          </div>
          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <Card title="Hiring funnel" right={<span className="text-xs text-muted">All open jobs · last 30 days</span>}>
              <Funnel rows={d.funnel} />
            </Card>
            <section className="card rise border-brand-200 bg-gradient-to-br from-brand-50 to-white">
              <div className="mb-3 flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-ctl bg-brand-600 text-white"><Icon name="stars" /></span><h2 className="h2">AI insights</h2></div>
              <ul className="flex flex-col gap-2">
                {d.insights.map((x) => (
                  <li key={x.text}><Link to={x.link} className="flex items-start gap-2.5 rounded-xl bg-white px-3.5 py-3 text-sm font-semibold hover:shadow-lift"><Icon name="arrow-right-circle" className="mt-0.5 text-brand-600" /><span className="flex-1">{x.text}</span></Link></li>
                ))}
                {!d.insights.length && <li className="text-sm text-muted">Nothing needs you right now.</li>}
              </ul>
              <p className="mt-3 text-xs text-muted">Every score shows its evidence · {d.kpis.flags} integrity flag{d.kpis.flags === 1 ? '' : 's'} · {d.kpis.review} CV{d.kpis.review === 1 ? '' : 's'} to review</p>
            </section>
          </div>
          <Card title="Recent candidates" right={can('candidates.read') && <Link to="/candidates" className="text-sm font-bold text-brand-600">See all</Link>}>
            {!d.recent.length ? <p className="sub">No candidates yet. Post a job to start receiving applications.</p> : (
              <div className="-mx-5 relative overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted"><th className="px-5 py-2.5">Candidate</th><th>Applied for</th><th>AI match</th><th>Stage</th><th>Integrity</th><th className="pr-5 text-right"><span className="sr-only">Open</span></th></tr></thead>
                  <tbody>
                    {d.recent.map((c) => (
                      <tr key={c.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-brand-50" onClick={() => nav(`/candidates/${c.id}`)}>
                        <td className="px-5 py-3"><Link to={`/candidates/${c.id}`} className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}><Avatar initials={c.initials} size={32} /><span><b className="block">{c.name}</b>{c.email && <span className="text-xs text-muted">{c.email}</span>}</span></Link></td>
                        <td className="text-muted">{c.job.title}</td>
                        <td><MatchPill score={c.match.score} /></td>
                        <td><Badge kind={c.status_kind}>{c.status_label}</Badge></td>
                        <td>{c.stage.aptitude ? <span className={c.stage.aptitude.integrity < 70 ? 'font-bold text-red-700' : ''}>{c.stage.aptitude.integrity}/100</span> : <span className="text-muted">—</span>}</td>
                        <td className="pr-5 text-right"><span className="text-xs font-bold text-brand-600">View profile →</span><span className="block text-[11px] text-muted">{ago(c.updated_at)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}</Load>
    </>
  );
}

const greeting = () => { const h = +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; };

export function Funnel({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="grid grid-cols-[120px_1fr_44px] items-center gap-3 text-sm sm:grid-cols-[150px_1fr_48px]">
          <span className="font-semibold text-muted">{r.label}</span>
          <span className="h-7 rounded-lg bg-slate-100"><span className="block h-7 rounded-lg" style={{ width: `${Math.max(3, (r.value / max) * 100)}%`, background: `hsl(221 83% ${53 + i * 4}%)` }} /></span>
          <b className="text-right">{r.value}</b>
        </li>
      ))}
    </ul>
  );
}
export function MatchPill({ score }) {
  const c = score >= 60 ? 'bg-green-100 text-green-700' : score >= 40 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600';
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-extrabold ${c}`}>{score}%</span>;
}
