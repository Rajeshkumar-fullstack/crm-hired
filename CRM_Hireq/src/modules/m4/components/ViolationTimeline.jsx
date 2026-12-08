// Violation timeline: a bar across the test time with a marker per violation, and the list.
// Amber = warning, red = the 3rd strike (frozen / ended), as on the design board.
import { Icon } from '../../../shared/components/ui';
import { fmt } from '../../../shared/utils/time';
import { violationLabel, violationIcon } from '../proctoring/violations';

const ACTION = { warn: 'Warning 1 shown to candidate', final: 'Final warning shown', freeze: 'Test frozen · sent to review', terminate: 'Test ended · sent to review' };
const strike = (v) => v.action === 'freeze' || v.action === 'terminate';

export default function ViolationTimeline({ violations, durationSec, stoppedAtSec, selected, onPlay }) {
  const at = (s) => `${Math.min(100, Math.max(0, (s / durationSec) * 100))}%`;
  return (
    <div>
      <div className="relative mt-2 h-10">
        <div className="absolute left-0 right-0 top-4 h-2 rounded-full bg-slate-100" />
        <div className="absolute left-0 top-4 h-2 rounded-full bg-brand-200" style={{ width: at(stoppedAtSec) }} />
        {violations.map((v) => (
          <button key={v.id} onClick={() => onPlay?.(v)} aria-label={`${violationLabel(v.type)} at ${fmt(v.at_sec)}`}
            className={`absolute top-1.5 h-7 w-7 -translate-x-1/2 rounded-full border-2 border-white text-xs text-white shadow ${strike(v) ? 'bg-red-600' : 'bg-amber-500'} ${selected === v.id ? 'ring-4 ring-brand-200' : ''}`}
            style={{ left: at(v.at_sec) }}><Icon name={violationIcon(v.type)} /></button>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-muted"><span>00:00</span><span>{stoppedAtSec < durationSec ? `Stopped at ${fmt(stoppedAtSec)} of ${fmt(durationSec)}` : ''}</span><span>{fmt(durationSec)}</span></div>
      <ul className="mt-4 flex flex-col gap-2">
        {violations.map((v) => (
          <li key={v.id} className={`flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-3 ${selected === v.id ? 'border-red-200 bg-red-50' : 'border-line bg-white'}`}>
            <span className={`w-12 font-mono text-sm font-semibold ${strike(v) ? 'text-red-700' : 'text-amber-700'}`}>{fmt(v.at_sec)}</span>
            <div className="min-w-0 flex-1"><div className="text-sm font-bold">{violationLabel(v.type)}</div><div className="text-xs text-muted">{ACTION[v.action] || ''}</div></div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${strike(v) ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>−{v.points}</span>
            {onPlay && <button className="btn-ghost h-9 px-3 text-brand-600" onClick={() => onPlay(v)} aria-label={`Play clip ${fmt(v.at_sec)}`}><Icon name="play-fill" /><span className="hidden sm:inline">Play clip</span></button>}
          </li>
        ))}
      </ul>
    </div>
  );
}
