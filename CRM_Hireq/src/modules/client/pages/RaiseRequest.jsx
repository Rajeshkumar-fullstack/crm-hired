// Raise a job request (client portal flow, step 1). The recruiter turns it into a job; the client then
// approves that job before HR publishes it.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { clientPortal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { Card, Icon } from '../../../shared/components/ui';

const L = 100000;
export default function RaiseRequest() {
  const nav = useNavigate();
  const [f, setF] = useState({ title: '', location: '', openings: 1, exp_min: 2, exp_max: 5, salary_min: 8, salary_max: 14, skills: [], notes: '' });
  const [skill, setSkill] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [touched, setTouched] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value });
  const addSkill = () => { const s = skill.trim().replace(/,$/, ''); if (s && !f.skills.some((x) => x.toLowerCase() === s.toLowerCase())) setF({ ...f, skills: [...f.skills, s] }); setSkill(''); };
  const bad = {
    title: f.title.trim().length < 3 && 'Enter the job title',
    location: !f.location.trim() && 'Enter the location',
    openings: !(f.openings >= 1) && 'At least 1 opening',
    exp: !(f.exp_min >= 0 && f.exp_max >= f.exp_min) && 'Minimum must not be above maximum',
    salary: !(f.salary_min > 0 && f.salary_max >= f.salary_min) && 'Minimum must not be above maximum',
    skills: !f.skills.length && 'Add at least one skill (press Enter after each)',
  };
  const invalid = Object.values(bad).some(Boolean);
  const msg = (k) => touched && bad[k] && <span className="text-xs font-semibold text-red-700">{bad[k]}</span>;

  const submit = async (e) => {
    e.preventDefault(); setTouched(true);
    if (invalid) return;
    setBusy(true); setErr('');
    try {
      const r = await clientPortal.requestJob({ ...f, salary_min: Math.round(f.salary_min * L), salary_max: Math.round(f.salary_max * L) });
      nav('/client/jobs', { replace: true, state: { toast: `Request for ${r.title} sent · the recruiter will turn it into a job` } });
    } catch (er) { setErr(errorText(er)); setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <Link to="/client/jobs" className="text-sm font-bold text-brand-600"><Icon name="arrow-left" /> Job requests</Link>
      <div><h1 className="h1">Raise a job request</h1><p className="sub mt-1">Tell us what you need. Our recruiter writes the job and sends it back for your approval before it goes live.</p></div>
      {err && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{err}</p>}
      <Card title="The role">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="label sm:col-span-2">Job title<input className="input" value={f.title} onChange={set('title')} placeholder="e.g. Cloud Security Engineer" aria-invalid={!!(touched && bad.title)} />{msg('title')}</label>
          <label className="label">Location<input className="input" value={f.location} onChange={set('location')} placeholder="e.g. Chennai or Remote · India" aria-invalid={!!(touched && bad.location)} />{msg('location')}</label>
          <label className="label">Openings<input className="input" type="number" min={1} value={f.openings} onChange={set('openings')} />{msg('openings')}</label>
          <div className="label">Experience (years)
            <div className="flex items-center gap-2"><input className="input" type="number" min={0} aria-label="Minimum experience" value={f.exp_min} onChange={set('exp_min')} /><span className="text-muted">to</span><input className="input" type="number" min={0} aria-label="Maximum experience" value={f.exp_max} onChange={set('exp_max')} /></div>{msg('exp')}
          </div>
          <div className="label">Salary budget (₹ LPA)
            <div className="flex items-center gap-2"><input className="input" type="number" min={1} step="0.5" aria-label="Minimum salary in lakhs per year" value={f.salary_min} onChange={set('salary_min')} /><span className="text-muted">to</span><input className="input" type="number" min={1} step="0.5" aria-label="Maximum salary in lakhs per year" value={f.salary_max} onChange={set('salary_max')} /></div>{msg('salary')}
          </div>
          <div className="label sm:col-span-2">Skills
            <div className="flex flex-wrap items-center gap-1.5 rounded-ctl border border-line bg-white p-2">
              {f.skills.map((s) => <span key={s} className="chip-on gap-1">{s}<button type="button" aria-label={`Remove ${s}`} onClick={() => setF({ ...f, skills: f.skills.filter((x) => x !== s) })}><Icon name="x" /></button></span>)}
              <input className="min-w-[160px] flex-1 px-2 py-1.5 outline-none" aria-label="Add a skill" value={skill} placeholder="Type a skill and press Enter" onChange={(e) => setSkill(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addSkill(); } }} onBlur={addSkill} />
            </div>{msg('skills')}
          </div>
          <label className="label sm:col-span-2">Anything else (optional)<textarea className="input h-24 py-2" value={f.notes} onChange={set('notes')} maxLength={1000} placeholder="Start date, team, must-haves…" /></label>
        </div>
      </Card>
      <div className="flex justify-end gap-2.5"><Link to="/client/jobs" className="btn-ghost">Cancel</Link><button className="btn-primary" disabled={busy}><Icon name="send" />{busy ? 'Sending…' : 'Send request'}</button></div>
    </form>
  );
}
