// Create / edit a job (design "Create job"): details, skills, hiring rounds with pass marks, AI screening
// weights (must add up to 100), where to publish. Save as draft or send for HR approval.
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { jobsApi, jobsExtra } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Card, Icon, PageHeader } from '../../../shared/components/ui';
import { CHANNELS, ROUND_LABEL, WEIGHTS } from '../constants';

const L = 100000;
export default function JobForm() {
  const { id } = useParams();
  const q = useLoad(() => Promise.all([jobsExtra.defaults(), id ? jobsApi.get(id) : null]), [id]);
  return <Load q={q}>{([meta, job]) => (job && job.status === 'closed'
    ? <StateView kind="error" heading="This job is closed" sub="A closed job can’t be edited." />
    : <Form key={id || 'new'} meta={meta} job={job} />)}</Load>;
}

function blank(d) {
  return { title: '', client: '', category: 'Engineering', location: '', work_mode: 'On-site', exp_min: 2, exp_max: 5, salary_min: 8, salary_max: 14, openings: 1,
    qualification: 'B.E. / B.Tech or equivalent', skills: [], description: '', blind: false, channels: ['career', 'naukri', 'linkedin'],
    rounds: { aptitude: { on: true, pass: d.aptitude_pass }, round1: { on: true, pass: d.round_pass }, round2: { on: true, pass: d.round_pass }, client_hr: { on: true } },
    screening: { weights: { skills: 40, experience: 25, projects: 15, qualification: 10, other: 10 }, cutoff: d.shortlist_cutoff, review_min: d.review_min } };
}

// A client's job request prefills the new job (client portal flow): the recruiter completes the rest
function fromRequest(d, r) {
  return { ...blank(d), title: r.title, client: r.client, location: r.location, openings: r.openings, exp_min: r.exp_min, exp_max: r.exp_max,
    salary_min: r.salary_min / L, salary_max: r.salary_max / L, skills: r.skills, description: r.notes || '', request_id: r.id };
}

function Form({ meta, job }) {
  const nav = useNavigate();
  const request = useLocation().state?.request;
  const [f, setF] = useState(() => (job ? { ...job, client: job.client || '', salary_min: job.salary_min / L, salary_max: job.salary_max / L } : request ? fromRequest(meta.defaults, request) : blank(meta.defaults)));
  const [skill, setSkill] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const num = (k) => (e) => set(k, e.target.value === '' ? '' : Number(e.target.value));
  const round = (k, patch) => setF((x) => ({ ...x, rounds: { ...x.rounds, [k]: { ...x.rounds[k], ...patch } } }));
  const weight = (k, v) => setF((x) => ({ ...x, screening: { ...x.screening, weights: { ...x.screening.weights, [k]: v === '' ? '' : Number(v) } } }));
  const total = Object.values(f.screening.weights).reduce((s, x) => s + Number(x || 0), 0);
  const addSkill = () => { const s = skill.trim().replace(/,$/, ''); if (s && !f.skills.some((x) => x.toLowerCase() === s.toLowerCase())) set('skills', [...f.skills, s]); setSkill(''); };
  const editingLive = job && job.status !== 'draft';

  const save = async (submit) => {
    setBusy(submit ? 'submit' : 'draft'); setErr('');
    const b = { ...f, client: f.client || null, salary_min: Math.round(f.salary_min * L), salary_max: Math.round(f.salary_max * L), submit };
    if (!b.client) b.rounds = { ...b.rounds, client_hr: { on: false } };
    delete b.pipeline; delete b.created_by_name;
    try {
      const j = job ? await jobsApi.update(job.id, b) : await jobsApi.create(b);
      if (submit) setDone(j); else if (editingLive) nav(`/jobs/${j.id}`, { state: { toast: 'Job updated' } }); else nav(`/jobs/${j.id}`, { state: { toast: 'Draft saved' } });
    } catch (e) { setErr(errorText(e)); window.scrollTo({ top: 0, behavior: 'smooth' }); } finally { setBusy(''); }
  };

  if (done) return (
    <StateView kind="success" heading="Job sent for HR approval" sub={`${done.title} goes live on ${done.channels.length} channel${done.channels.length > 1 ? 's' : ''} as soon as HR approves it${done.client ? ` (and ${done.client} has approved the request)` : ''}. You’ll get a notification.`}
      cta="Back to jobs" onCta={() => nav('/jobs?status=pending')} />
  );

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(!editingLive); }} noValidate>
      <PageHeader title={job ? `Edit · ${job.title}` : 'Create a job'} sub={!job && request ? `From ${request.client}’s job request · ${request.client} approves the job in their portal before HR publishes it.` : job?.status === 'pending' ? 'Waiting for HR approval · your changes go into the same request.' : editingLive ? 'Changes apply to the live job straight away.' : 'Save a draft any time. HR approves before it goes live.'}>
        <Link to={job ? `/jobs/${job.id}` : '/jobs'} className="btn-ghost">Cancel</Link>
      </PageHeader>
      <ol className="flex flex-wrap items-center gap-2 text-xs font-bold" aria-label="Job status">
        {[['draft', 'Draft'], ['pending', 'Pending approval'], ['open', 'Open · published']].map(([k, l], i) => {
          const at = ['draft', 'pending', 'open', 'on_hold'].indexOf(job?.status || 'draft');
          const on = i <= Math.min(at, 2);
          return <li key={k} className="flex items-center gap-2">{i > 0 && <span className="h-px w-6 bg-line" />}<span className={`rounded-full px-3 py-1 ${on ? 'bg-brand-600 text-white' : 'bg-slate-100 text-muted'}`} aria-current={i === Math.min(at, 2) ? 'step' : undefined}>{l}</span></li>;
        })}
      </ol>
      {job?.approval?.sent_back && job.status === 'draft' && (
        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm"><Icon name="arrow-return-left" className="mt-0.5 text-amber-700" />
          <div><b>Sent back by {job.approval.sent_back.by}</b><p className="mt-0.5">{job.approval.sent_back.comment}</p></div></div>
      )}
      {err && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" /> {err}</div>}

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Card title="Job details">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label sm:col-span-2">Job title<input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Senior React Developer" /></label>
              <label className="label">Client<select className="input" value={f.client} onChange={(e) => set('client', e.target.value)}><option value="">Internal (our own team)</option>{meta.clients.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="label">Category<select className="input" value={f.category} onChange={(e) => set('category', e.target.value)}>{meta.categories.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="label">Location<input className="input" value={f.location} onChange={(e) => set('location', e.target.value)} placeholder="City" /></label>
              <label className="label">Work mode<select className="input" value={f.work_mode} onChange={(e) => set('work_mode', e.target.value)}>{['On-site', 'Hybrid', 'Remote'].map((m) => <option key={m}>{m}</option>)}</select></label>
              <div className="label">Experience (years)<div className="flex items-center gap-2"><input aria-label="Experience from" className="input" type="number" min={0} value={f.exp_min} onChange={num('exp_min')} /><span className="text-muted">to</span><input aria-label="Experience to" className="input" type="number" min={0} value={f.exp_max} onChange={num('exp_max')} /></div></div>
              <div className="label">Salary (₹ LPA, CTC)<div className="flex items-center gap-2"><input aria-label="Salary from" className="input" type="number" min={0} step="0.5" value={f.salary_min} onChange={num('salary_min')} /><span className="text-muted">to</span><input aria-label="Salary to" className="input" type="number" min={0} step="0.5" value={f.salary_max} onChange={num('salary_max')} /></div></div>
              <label className="label">Openings<input className="input" type="number" min={1} value={f.openings} onChange={num('openings')} /></label>
              <label className="label">Qualification<input className="input" value={f.qualification} onChange={(e) => set('qualification', e.target.value)} /></label>
              <div className="label sm:col-span-2">Required skills
                <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-ctl border border-line px-2 py-1.5 focus-within:border-brand-600">
                  {f.skills.map((s) => <span key={s} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{s}<button type="button" aria-label={`Remove ${s}`} onClick={() => set('skills', f.skills.filter((x) => x !== s))}><Icon name="x" /></button></span>)}
                  <input aria-label="Add a skill" className="min-w-32 flex-1 px-1 text-sm font-medium outline-none" value={skill} placeholder={f.skills.length ? 'Add another' : 'Type a skill and press Enter'} onChange={(e) => setSkill(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addSkill(); } else if (e.key === 'Backspace' && !skill && f.skills.length) set('skills', f.skills.slice(0, -1)); }} onBlur={addSkill} />
                </div>
                <span className="text-xs font-medium text-muted">The AI matches CVs against these skills.</span>
              </div>
              <div className="label sm:col-span-2"><span className="flex items-center justify-between"><label htmlFor="job-description">Job description</label><button type="button" className="text-xs font-bold text-brand-600 disabled:text-muted" disabled={!f.title.trim() || !f.skills.length} title={!f.title.trim() || !f.skills.length ? 'Add the title and skills first' : undefined} onClick={async () => { setErr(''); try { set('description', (await jobsExtra.draftDescription(f)).text); } catch (e) { setErr(errorText(e)); } }}>✦ Write with AI</button></span><textarea id="job-description" className="input h-36 py-2.5" value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="What the person will do, the team, and what good looks like" />
                <span className={`text-xs font-medium ${f.description.trim().length < 40 ? 'text-muted' : 'text-green-700'}`}>{f.description.trim().length} characters · at least 40</span></div>
            </div>
          </Card>
          <Card title="Publish to">
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map(([k, l, ic]) => { const on = f.channels.includes(k); return <button type="button" key={k} aria-pressed={on} className={`${on ? 'chip-on' : 'chip-off'} gap-1.5`} onClick={() => set('channels', on ? f.channels.filter((x) => x !== k) : [...f.channels, k])}><Icon name={ic} />{l}</button>; })}
            </div>
            <p className="mt-2 text-xs text-muted">Goes live on these after HR approval. WhatsApp: candidates start the chat from the job link.</p>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card title="Hiring rounds">
            <ul className="flex flex-col gap-3">
              {['aptitude', 'round1', 'round2'].map((k) => (
                <li key={k} className="flex items-center gap-3">
                  <input id={`r-${k}`} type="checkbox" className="h-4 w-4 accent-brand-600" checked={f.rounds[k].on} onChange={(e) => round(k, { on: e.target.checked })} />
                  <label htmlFor={`r-${k}`} className="flex-1 text-sm font-bold">{ROUND_LABEL[k]}</label>
                  {f.rounds[k].on && <span className="flex items-center gap-1.5 text-xs text-muted">Pass {k === 'aptitude' ? '>' : '≥'}<input aria-label={`${ROUND_LABEL[k]} pass mark`} className="input h-9 w-16 px-2" type="number" min={0} max={100} value={f.rounds[k].pass} onChange={(e) => round(k, { pass: Number(e.target.value) })} />%</span>}
                </li>
              ))}
              <li className="flex items-center gap-3">
                <input id="r-client" type="checkbox" className="h-4 w-4 accent-brand-600" disabled={!f.client} checked={!!f.client && f.rounds.client_hr.on} onChange={(e) => round('client_hr', { on: e.target.checked })} />
                <label htmlFor="r-client" className="flex-1 text-sm font-bold">{ROUND_LABEL.client_hr}{!f.client && <span className="block text-xs font-medium text-muted">Only for client jobs</span>}</label>
              </li>
              <li className="flex items-center gap-3 text-sm font-bold"><Icon name="check2-square" className="text-muted" />HR interview · always</li>
            </ul>
          </Card>
          <Card title="AI screening" right={<span className={`text-sm font-extrabold ${total === 100 ? 'text-green-700' : 'text-red-700'}`}>{total} / 100</span>}>
            <div className="flex flex-col gap-2.5">
              {WEIGHTS.map(([k, l]) => (
                <label key={k} className="grid grid-cols-[110px_1fr_64px] items-center gap-3 text-sm font-semibold">{l}
                  <input type="range" min={0} max={60} step={5} value={f.screening.weights[k] || 0} onChange={(e) => weight(k, e.target.value)} className="accent-brand-600" aria-label={`${l} weight`} />
                  <input type="number" className="input h-9 px-2" min={0} max={100} value={f.screening.weights[k]} onChange={(e) => weight(k, e.target.value)} aria-label={`${l} weight value`} />
                </label>
              ))}
            </div>
            {total !== 100 && <p className="mt-2 text-xs font-semibold text-red-700">Weights must add up to 100 (now {total}).</p>}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="label">Shortlist at or above<span className="relative"><input className="input pr-8" type="number" value={f.screening.cutoff} onChange={(e) => setF({ ...f, screening: { ...f.screening, cutoff: Number(e.target.value) } })} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">%</span></span></label>
              <label className="label">Recruiter review from<span className="relative"><input className="input pr-8" type="number" value={f.screening.review_min} onChange={(e) => setF({ ...f, screening: { ...f.screening, review_min: Number(e.target.value) } })} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">%</span></span></label>
            </div>
            <p className="mt-2 text-xs text-muted">≥ {f.screening.cutoff}% shortlisted · {f.screening.review_min}–{f.screening.cutoff - 1}% recruiter decides · below {f.screening.review_min}% not qualified</p>
            <label className="mt-4 flex items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={f.blind} onChange={(e) => set('blind', e.target.checked)} />
              <span><b>Blind screening</b><span className="block text-xs text-muted">Hide name, photo, gender, age and college until the candidate is shortlisted.</span></span></label>
          </Card>
        </div>
      </div>

      <div className="sticky bottom-20 z-10 flex flex-wrap justify-end gap-2.5 rounded-xl border border-line bg-white/95 p-3 backdrop-blur sm:bottom-4">
        {editingLive
          ? <button className="btn-primary" disabled={!!busy || total !== 100}><Icon name="check2" />{busy ? 'Saving…' : 'Save changes'}</button>
          : <>
            <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => save(false)}>{busy === 'draft' ? 'Saving…' : 'Save draft'}</button>
            <button className="btn-primary" disabled={!!busy || total !== 100}><Icon name="send" />{busy === 'submit' ? 'Sending…' : 'Send for HR approval'}</button>
          </>}
      </div>
    </form>
  );
}

