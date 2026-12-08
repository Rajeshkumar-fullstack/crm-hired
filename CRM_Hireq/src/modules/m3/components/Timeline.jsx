// Candidate timeline (key feature 1): every step with its date, score, recording link and decision.
import { Link } from 'react-router-dom';
import { Badge, Icon } from '../../../shared/components/ui';

const DOT = { done: ['check-lg', 'bg-green-600 text-white'], current: ['hourglass-split', 'bg-brand-600 text-white'], failed: ['x-lg', 'bg-red-600 text-white'], todo: ['circle', 'bg-slate-200 text-slate-400'] };

export default function Timeline({ steps }) {
  return (
    <ol className="relative flex flex-col">
      {steps.map((s, i) => {
        const [ic, cl] = DOT[s.state];
        return (
          <li key={s.key} className="relative flex gap-3.5 pb-5 last:pb-0">
            {i < steps.length - 1 && <span className={`absolute left-[15px] top-8 h-[calc(100%-28px)] w-0.5 ${s.state === 'done' ? 'bg-green-600' : 'bg-slate-200'}`} />}
            <span className={`relative z-10 flex h-8 w-8 flex-none items-center justify-center rounded-full text-sm ${cl}`} aria-label={s.state}><Icon name={ic} /></span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-2"><b className={s.state === 'todo' ? 'text-muted' : ''}>{s.title}</b>{s.badge && <Badge kind={s.state === 'failed' ? 'err' : s.state === 'current' ? 'warn' : 'ok'}>{s.badge}</Badge>}</div>
              <p className="text-xs text-muted">{s.sub}</p>
              {s.after && <p className="mt-1 text-xs font-semibold text-red-700">{s.after}</p>}
              {s.link && <Link to={s.link} className="mt-1 inline-block text-xs font-bold text-brand-600">Open report →</Link>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
