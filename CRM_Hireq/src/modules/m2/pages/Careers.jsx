// Public career page (design "Career page"): open roles with search and category chips.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { careers } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Icon } from '../../../shared/components/ui';
import { ago, lpaRange } from '../../../shared/utils/when';

export default function Careers() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [cat, setCat] = useState('');
  useEffect(() => { const t = setTimeout(() => setTerm(q), 250); return () => clearTimeout(t); }, [q]);
  const all = useLoad(() => careers.jobs({}), []);
  const r = useLoad(() => careers.jobs({ q: term, category: cat }), [term, cat]);
  const cats = [...new Set((all.data || []).map((j) => j.category))];
  return (
    <>
      <section className="rounded-card bg-brand-900 px-6 py-10 text-white sm:px-10">
        <p className="text-sm font-bold text-blue-200">{all.data ? `${all.data.length} open roles · ${[...new Set(all.data.map((j) => j.location.split(' ·')[0]))].slice(0, 3).join(', ')}` : ' '}</p>
        <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Build products used by 20 million people. Apply in 3 minutes.</h1>
        <p className="mt-2 max-w-xl text-blue-100">Track every step of your application in your own portal.</p>
        <label className="relative mt-6 block max-w-xl"><span className="sr-only">Search jobs</span><Icon name="search" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input className="input h-12 bg-white pl-10 text-ink" placeholder="Search by role, skill or city" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </section>
      <div className="flex flex-wrap gap-2">
        <button className={cat ? 'chip-off' : 'chip-on'} onClick={() => setCat('')}>All roles</button>
        {cats.map((c) => <button key={c} className={cat === c ? 'chip-on' : 'chip-off'} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      <Load q={r}>{(list) => (!list.length
        ? <StateView kind="empty" heading="No open roles match" sub="Try another word or category." />
        : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {list.map((j) => (
              <Link key={j.id} to={`/careers/jobs/${j.id}`} className="card flex flex-col gap-2 transition hover:border-brand-200 hover:shadow-lift">
                <div className="flex items-center justify-between gap-2 text-xs"><span className="rounded-full bg-brand-50 px-2.5 py-1 font-bold text-brand-700">{j.category}</span><span className="text-muted">{ago(j.posted_at)}</span></div>
                <b className="text-lg">{j.title}</b>
                <div className="text-sm text-muted">{j.location} · {j.work_mode} · {j.exp_min}–{j.exp_max} yrs · {lpaRange(j.salary_min, j.salary_max)}</div>
                <div className="flex flex-wrap gap-1.5">{j.skills.slice(0, 5).map((s) => <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{s}</span>)}</div>
                <span className="mt-1 text-sm font-bold text-brand-600">Apply now →</span>
              </Link>
            ))}
          </div>
        ))}</Load>
      <div className="grid gap-3.5 md:grid-cols-3">
        {[['stars', 'Fair, explainable screening', 'Every score shows the skills and evidence behind it. Gender, age, religion and photo are never used.'],
          ['fingerprint', 'No OTPs, ever', 'Sign in with a passkey. Emails only carry links to your portal.'],
          ['shield-check', 'Your data, your choice', 'Download or delete your data at any time (DPDP Act 2023).']].map(([ic, t, s]) => (
          <div key={t} className="card"><Icon name={ic} className="text-xl text-brand-600" /><b className="mt-2 block">{t}</b><p className="mt-1 text-sm text-muted">{s}</p></div>
        ))}
      </div>
    </>
  );
}
