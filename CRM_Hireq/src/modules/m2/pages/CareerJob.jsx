// Public job page: what the job is, how hiring works (rounds), and Apply.
import { Link, useParams } from 'react-router-dom';
import { careers } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Card, Icon } from '../../../shared/components/ui';
import { dayYear, lpaRange } from '../../../shared/utils/when';

export default function CareerJob() {
  const { id } = useParams();
  const q = useLoad(() => careers.job(id), [id]);
  return (
    <Load q={q}>{(j) => {
      const steps = [['file-earmark-person', 'Apply in 3 minutes', 'Our AI reads your CV and explains its match.'],
        j.rounds.aptitude.on && ['ui-checks', 'Proctored aptitude test (45 min)', 'On a laptop with camera. Link valid 7 days.'],
        j.rounds.round1.on && ['camera-video', j.rounds.round2.on ? 'AI interview, then a coding test' : 'AI interview', 'Pick your own time.'],
        !j.rounds.round1.on && j.rounds.round2.on && ['code-slash', 'Coding test', 'Solve problems in the browser.'],
        ['people', 'HR interview on Teams or Meet', 'A video call with our HR team.'], ['envelope-paper', 'Offer in your portal', 'Accepted with your passkey.']].filter(Boolean);
      return (
        <>
          <Link to="/careers" className="text-sm font-bold text-brand-600"><Icon name="arrow-left" /> All open roles</Link>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-sm font-bold text-brand-600">{j.category} · {j.work_mode} · {j.location}</p><h1 className="text-3xl font-extrabold">{j.title}</h1>
              <p className="mt-1 text-muted">{j.exp_min}–{j.exp_max} years · {lpaRange(j.salary_min, j.salary_max)} · {j.openings} opening{j.openings > 1 ? 's' : ''} · posted {dayYear(j.posted_at)}</p></div>
            <div className="flex flex-col items-stretch gap-1 sm:items-end"><Link to={`/careers/jobs/${j.id}/apply`} className="btn-primary h-12 px-6">Apply now</Link><span className="text-xs text-muted">No OTPs. You’ll create a password and add a passkey.</span></div>
          </div>
          <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
            <Card title="About the role">
              <p className="whitespace-pre-line leading-relaxed">{j.description}</p>
              <h3 className="mt-5 text-sm font-extrabold">Skills we look for</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">{j.skills.map((s) => <span key={s} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{s}</span>)}</div>
            </Card>
            <Card title="How hiring works">
              <ol className="flex flex-col gap-3">{steps.map(([ic, t, s], i) => <li key={t} className="flex gap-3"><span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand-50 text-brand-600"><Icon name={ic} /></span><div><b className="text-sm">{i + 1}. {t}</b><p className="text-xs text-muted">{s}</p></div></li>)}</ol>
              <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-muted">We never charge a fee and never send OTPs. Updates come by email or WhatsApp with a link to your portal.</p>
            </Card>
          </div>
        </>
      );
    }}</Load>
  );
}
