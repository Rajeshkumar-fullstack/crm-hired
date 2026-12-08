// One pattern for loading, empty, error and success states on every page (Design Review 3.4).
import { Icon } from './ui';

export default function StateView({ kind, heading, sub, cta, onCta, onRetry, rows = 4 }) {
  if (kind === 'loading') {
    return (
      <div className="card space-y-3" aria-busy="true" aria-label="Loading">
        {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton h-12" />)}
      </div>
    );
  }
  const map = {
    empty: { icon: 'inbox', bg: 'bg-brand-50 text-brand-600' },
    error: { icon: 'exclamation-triangle', bg: 'bg-red-50 text-red-700' },
    success: { icon: 'check-lg', bg: 'bg-green-50 text-green-700' },
  }[kind];
  return (
    <div className="card flex flex-col items-center gap-3 py-12 text-center rise">
      <span className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl ${map.bg}`}><Icon name={map.icon} /></span>
      <div className="text-base font-extrabold">{heading}</div>
      {sub && <div className="sub max-w-md">{sub}</div>}
      <div className="mt-1 flex gap-2.5">
        {kind === 'error' && onRetry && <button className="btn-ghost" onClick={onRetry}><Icon name="arrow-clockwise" />Try again</button>}
        {cta && <button className="btn-primary" onClick={onCta}>{cta}</button>}
      </div>
    </div>
  );
}
