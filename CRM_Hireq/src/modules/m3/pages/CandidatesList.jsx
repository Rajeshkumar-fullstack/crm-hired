// Candidates (design "Candidates"): every candidate the role may see, with filters, the talent pool, the
// fake-CV alert and compare (2–3 for the same job). Phone and email show only for roles allowed to see them.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { candidatesApi, jobsApi } from '../../../api/coreApi';
import { can } from '../../../shared/auth';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Avatar, Badge, Icon, Modal, PageHeader } from '../../../shared/components/ui';
import { ago } from '../../../shared/utils/when';
import { MatchPill } from '../../m1/pages/Dashboard';
import BulkUpload from '../../m2/components/BulkUpload';
import { STATUS_FILTER } from '../constants';

export default function CandidatesList() {
  const [p, setP] = useSearchParams();
  const nav = useNavigate();
  const pool = p.get('pool') === '1';
  const f = { job: p.get('job') || '', status: p.get('status') || '', source: p.get('source') || '', min_match: p.get('min_match') || '', sort: p.get('sort') || 'updated', page: +(p.get('page') || 1) };
  const [q, setQ] = useState(p.get('q') || '');
  const [term, setTerm] = useState(q);
  const [sel, setSel] = useState([]);
  const [upload, setUpload] = useState(false);
  const [add, setAdd] = useState(false);
  useEffect(() => { const t = setTimeout(() => setTerm(q), 250); return () => clearTimeout(t); }, [q]);
  const r = useLoad(() => candidatesApi.list({ ...f, q: term, pool: pool ? 1 : '' }), [p.toString(), term]);
  const set = (k, v) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setP(n); };
  const selRows = (r.data?.results || []).filter((c) => sel.includes(c.id));
  const sameJob = new Set(selRows.map((c) => c.job.id)).size <= 1;
  const toggle = (c) => setSel((s) => (s.includes(c.id) ? s.filter((x) => x !== c.id) : s.length >= 3 ? s : [...s, c.id]));

  return (
    <>
      <PageHeader title={pool ? 'Talent pool' : 'Candidates'} sub={r.data ? `${r.data.total} candidates you can see` : ' '}>
        {sel.length >= 2 && <button className="btn-primary" disabled={!sameJob} title={sameJob ? undefined : 'Pick candidates for the same job'} onClick={() => nav(`/candidates/compare?ids=${sel.join(',')}`)}><Icon name="layout-three-columns" />Compare {sel.length}</button>}
        {can('candidates.create') && <button className="btn-ghost" onClick={() => setUpload(true)}><Icon name="upload" />Bulk CV upload</button>}
        {can('candidates.create') && <button className="btn-primary" onClick={() => setAdd(true)}><Icon name="plus-lg" />Add candidate</button>}
      </PageHeader>
      <div className="flex gap-2" role="tablist">
        <button role="tab" aria-selected={!pool} className={pool ? 'chip-off' : 'chip-on'} onClick={() => setP({})}>All candidates</button>
        <button role="tab" aria-selected={pool} className={`${pool ? 'chip-on' : 'chip-off'} gap-1.5`} onClick={() => setP({ pool: '1' })}><Icon name="bookmark-star" />Talent pool{r.data && <span className="rounded-full bg-black/10 px-1.5 text-[11px]">{r.data.pool}</span>}</button>
      </div>
      {r.data?.fake_open > 0 && can('screening.override') && (
        <Link to="/candidates/fake-cv" className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 hover:shadow-lift">
          <Icon name="exclamation-triangle-fill" /><span className="flex-1">{r.data.fake_open} possible fake or copied CV{r.data.fake_open > 1 ? 's' : ''} need a human check before screening continues.</span><span className="font-bold">Review →</span>
        </Link>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr_0.8fr_0.8fr]">
        <label className="relative sm:col-span-2 xl:col-span-1"><span className="sr-only">Search</span><Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9" placeholder="Name, skill, city" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <select className="input" aria-label="Job" value={f.job} onChange={(e) => set('job', e.target.value)}><option value="">All jobs</option>{r.data?.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select>
        <select className="input" aria-label="Status" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="">Any status</option>{STATUS_FILTER.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select className="input" aria-label="Source" value={f.source} onChange={(e) => set('source', e.target.value)}><option value="">Any source</option>{r.data?.sources.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="input" aria-label="Minimum AI match" value={f.min_match} onChange={(e) => set('min_match', e.target.value)}><option value="">Any match</option><option value="40">40%+</option><option value="60">60%+</option><option value="80">80%+</option></select>
        <select className="input" aria-label="Sort" value={f.sort} onChange={(e) => set('sort', e.target.value === 'updated' ? '' : e.target.value)}><option value="updated">Recently updated</option><option value="match">Best match</option></select>
      </div>
      <Load q={r}>{(d) => {
        if (!d.total) return <StateView kind="empty" heading="No candidates yet" sub="When people apply or you upload CVs, they appear here with an AI match score." />;
        if (!d.results.length) return <StateView kind="empty" heading={pool ? 'Nobody in the talent pool yet' : 'No candidates match'} sub={pool ? 'Add strong candidates from their profile to reach them for future roles.' : 'Try fewer filters.'} />;
        const from = (d.page - 1) * 10 + 1;
        return (
          <section className="card overflow-hidden p-0!">
            <table className="hidden w-full text-sm md:table">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted"><th className="w-10 px-4 py-3"><span className="sr-only">Select</span></th><th className="py-3">Candidate</th><th>Latest job</th><th>Experience</th><th>Source</th><th>AI match</th><th>Status</th><th className="pr-5 text-right">Updated</th></tr></thead>
              <tbody>{d.results.map((c) => (
                <tr key={c.id} className="border-b border-line last:border-0 hover:bg-brand-50/50">
                  <td className="px-4"><input type="checkbox" className="h-4 w-4 accent-brand-600" aria-label={`Select ${c.name} to compare`} checked={sel.includes(c.id)} disabled={!sel.includes(c.id) && sel.length >= 3} onChange={() => toggle(c)} /></td>
                  <td className="py-3"><Link to={`/candidates/${c.id}`} className="flex items-center gap-2.5"><Avatar initials={c.initials} size={34} /><span><b className="block">{c.name}</b><span className="text-xs text-muted">{c.phone || c.location}</span></span></Link></td>
                  <td className="text-muted">{c.job.title}{c.job.client && <span className="block text-xs">{c.job.client}</span>}</td>
                  <td className="text-muted">{c.experience} yrs</td>
                  <td className="text-muted">{c.source}</td>
                  <td><MatchPill score={c.match.score} /></td>
                  <td><div className="flex flex-wrap gap-1"><Badge kind={c.status_kind}>{c.status_label}</Badge>{c.fake?.state === 'open' && <Badge kind="err">Fake CV?</Badge>}{c.talent_pool && <Badge kind="info">{c.talent_pool.tag}</Badge>}</div></td>
                  <td className="pr-5 text-right text-muted">{ago(c.updated_at)}</td>
                </tr>
              ))}</tbody>
            </table>
            <ul className="divide-y divide-line md:hidden">{d.results.map((c) => (
              <li key={c.id} className="flex items-start gap-3 p-4">
                <input type="checkbox" className="mt-2 h-4 w-4 accent-brand-600" aria-label={`Select ${c.name} to compare`} checked={sel.includes(c.id)} disabled={!sel.includes(c.id) && sel.length >= 3} onChange={() => toggle(c)} />
                <Link to={`/candidates/${c.id}`} className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><b className="truncate">{c.name}</b><MatchPill score={c.match.score} /></div>
                  <div className="text-xs text-muted">{c.job.title} · {c.experience} yrs · {ago(c.updated_at)}</div><div className="mt-1.5 flex flex-wrap gap-1"><Badge kind={c.status_kind}>{c.status_label}</Badge>{c.fake?.state === 'open' && <Badge kind="err">Fake CV?</Badge>}</div></Link>
              </li>
            ))}</ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-sm">
              <span className="text-muted">Showing {from}–{from + d.results.length - 1} of {d.count} · phone and email visible to your role only</span>
              <div className="flex items-center gap-2"><button className="btn-ghost h-9 px-3" disabled={d.page <= 1} onClick={() => set('page', String(d.page - 1))} aria-label="Previous page"><Icon name="chevron-left" /></button><span>Page {d.page} of {d.pages}</span><button className="btn-ghost h-9 px-3" disabled={d.page >= d.pages} onClick={() => set('page', String(d.page + 1))} aria-label="Next page"><Icon name="chevron-right" /></button></div>
            </div>
          </section>
        );
      }}</Load>
      {sel.length > 0 && <p className="text-xs text-muted">{sel.length} selected · pick 2 or 3 candidates for the same job to compare. <button className="font-bold text-brand-600" onClick={() => setSel([])}>Clear</button></p>}
      {upload && <PickJobUpload onClose={() => { setUpload(false); r.reload(); }} />}
      {add && <AddCandidate onClose={() => setAdd(false)} onDone={(c) => { setAdd(false); nav(`/candidates/${c.id}`, { state: { toast: `${c.name} added · AI match ${c.match.score}%${c.linked ? ' · linked to the existing profile' : ''}` } }); }} />}
    </>
  );
}

function PickJobUpload({ onClose }) {
  const jobs = useLoad(() => jobsApi.list({ status: 'open' }), []);
  const [job, setJob] = useState(null);
  if (job) return <BulkUpload j={job} onClose={onClose} onDone={() => {}} />;
  return (
    <Modal title="Upload CVs" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Choose the open job these CVs are for. The AI scores every CV against it.</p>
      <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
        {(jobs.data?.results || []).map((j) => <li key={j.id}><button className="flex w-full items-center justify-between rounded-xl border border-line px-4 py-3 text-left hover:border-brand-200 hover:bg-brand-50" onClick={() => setJob(j)}><span><b className="block">{j.title}</b><span className="text-xs text-muted">{j.client || 'Internal'} · {j.location}</span></span><Icon name="chevron-right" /></button></li>)}
        {jobs.data && !jobs.data.results.length && <li className="text-sm text-muted">No open jobs.</li>}
      </ul>
    </Modal>
  );
}

const SOURCES = ['Referral', 'Walk-in', 'Naukri', 'LinkedIn', 'Indeed', 'Application email', 'WhatsApp'];
function AddCandidate({ onClose, onDone }) {
  const jobs = useLoad(() => jobsApi.list({ status: 'open' }), []);
  const [f, setF] = useState({ job_id: '', name: '', email: '', phone: '', source: 'Referral', cv: null });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = f.job_id && f.name.trim().length >= 3 && f.email && f.phone && f.cv;
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { onDone(await candidatesApi.create({ ...f, job_id: +f.job_id, cv: { name: f.cv.name, size: f.cv.size } })); } catch (er) { setErr(errorText(er)); setBusy(false); }
  };
  return (
    <Modal title="Add a candidate" onClose={onClose}>
      <form className="flex flex-col gap-3.5" onSubmit={save} noValidate>
        {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
        <label className="label">Job<select className="input" value={f.job_id} onChange={set('job_id')}><option value="">Choose an open job</option>{(jobs.data?.results || []).map((j) => <option key={j.id} value={j.id}>{j.title}{j.client ? ` · ${j.client}` : ''}</option>)}</select></label>
        <label className="label">Full name<input className="input" value={f.name} onChange={set('name')} /></label>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <label className="label">Email<input className="input" type="email" value={f.email} onChange={set('email')} /></label>
          <label className="label">Mobile<input className="input" type="tel" inputMode="numeric" placeholder="10 digits" value={f.phone} onChange={set('phone')} /></label>
        </div>
        <label className="label">Source<select className="input" value={f.source} onChange={set('source')}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="label">CV (PDF or Word)<input className="input py-2" type="file" accept=".pdf,.doc,.docx" onChange={(e) => setF({ ...f, cv: e.target.files[0] || null })} /></label>
        <p className="text-xs text-muted">Same email or mobile links to the existing profile. The candidate gets a link to give consent and finish their profile; the AI scores the CV straight away.</p>
        <div className="flex justify-end gap-2.5"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!ok || busy}>{busy ? 'Adding…' : 'Add and screen'}</button></div>
      </form>
    </Modal>
  );
}
