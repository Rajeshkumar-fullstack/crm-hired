// Read-only job facts used on the job page and the approval page.
import { Badge, Card, Icon } from '../../../shared/components/ui';
import { lpaRange } from '../../../shared/utils/when';
import { CHANNELS, ROUND_LABEL, WEIGHTS } from '../constants';

export default function JobSummary({ j }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Card title="About the job">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
          {[['Client', j.client || 'Internal'], ['Category', j.category], ['Location', `${j.location} · ${j.work_mode}`], ['Experience', `${j.exp_min}–${j.exp_max} years`], ['Salary (CTC)', lpaRange(j.salary_min, j.salary_max)], ['Openings', j.openings], ['Qualification', j.qualification], ['Created by', j.created_by_name]].map(([k, v]) => (
            <div key={k}><dt className="text-xs font-semibold text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap gap-1.5">{j.skills.map((s) => <span key={s} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{s}</span>)}</div>
        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed">{j.description}</p>
      </Card>
      <div className="flex flex-col gap-5">
        <Card title="Hiring rounds">
          <ol className="flex flex-col gap-2 text-sm">
            <li className="flex items-center gap-2"><Icon name="stars" className="text-brand-600" />AI resume screening · shortlist ≥ {j.screening.cutoff}%, review {j.screening.review_min}–{j.screening.cutoff - 1}%</li>
            {['aptitude', 'round1', 'round2'].filter((k) => j.rounds[k].on).map((k) => <li key={k} className="flex items-center gap-2"><Icon name="check2-circle" className="text-brand-600" />{ROUND_LABEL[k]} · pass {k === 'aptitude' ? '>' : '≥'} {j.rounds[k].pass}%</li>)}
            {j.client && j.rounds.client_hr.on && <li className="flex items-center gap-2"><Icon name="building-check" className="text-brand-600" />{j.client} approves shared candidates</li>}
            <li className="flex items-center gap-2"><Icon name="person-video3" className="text-brand-600" />HR interview (Teams / Meet)</li>
          </ol>
        </Card>
        <Card title="AI screening weights">
          <ul className="flex flex-col gap-2">{WEIGHTS.map(([k, l]) => <li key={k} className="grid grid-cols-[110px_1fr_40px] items-center gap-3 text-sm"><span className="text-muted">{l}</span><span className="h-2 rounded-full bg-slate-100"><span className="block h-2 rounded-full bg-brand-600" style={{ width: `${j.screening.weights[k]}%` }} /></span><b className="text-right">{j.screening.weights[k]}</b></li>)}</ul>
          {j.blind && <p className="mt-3"><Badge kind="mut">Blind screening on</Badge></p>}
        </Card>
        <Card title="Publish to"><div className="flex flex-wrap gap-1.5">{CHANNELS.filter(([k]) => j.channels.includes(k)).map(([k, l, ic]) => <span key={k} className="chip-off gap-1.5"><Icon name={ic} />{l}</span>)}</div></Card>
      </div>
    </div>
  );
}
