// Plays the 10-second evidence clip for a violation. The clip address is asked for only when a
// reviewer opens it, so the backend can save every view in the audit log (rule 6.5).
import { m4 } from '../../../api/m4Api';
import useLoad from '../../../shared/hooks/useLoad';
import { Icon } from '../../../shared/components/ui';
import { fmt } from '../../../shared/utils/time';
import { violationLabel } from '../proctoring/violations';

export default function ClipPlayer({ attemptId, violation, index }) {
  if (!violation) return null;
  return <Clip key={violation.id} attemptId={attemptId} violation={violation} index={index} />;
}

function Clip({ attemptId, violation, index }) {
  const clip = useLoad(() => m4.getClip(attemptId, violation.id), [attemptId, violation.id], () => false);
  const url = clip.data?.url;
  const shot = clip.data?.screenshot_url;
  return (
    <div>
      <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-slate-900">
        <span className="absolute left-3 top-3 z-10 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">Clip {index + 1} · {violationLabel(violation.type)} · {fmt(violation.at_sec)}</span>
        {clip.state === 'loading' ? <div className="text-sm text-slate-300">Loading clip…</div>
          : clip.state === 'error' ? <div className="flex flex-col items-center gap-2 text-sm text-slate-300"><Icon name="exclamation-triangle" className="text-2xl" />{clip.error}<button className="btn-ghost h-9" onClick={clip.reload}>Try again</button></div>
            : url ? <video src={url} controls poster={shot || undefined} className="h-full w-full" aria-label="Violation clip" />
              : shot ? <img src={shot} alt="Screenshot at the moment of the violation" className="h-full w-full object-contain" />
                : <div className="flex flex-col items-center gap-2 text-sm text-slate-300"><Icon name="film" className="text-3xl" />Clip not uploaded · fictional demo data</div>}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <b>{violation.detail || violationLabel(violation.type)}</b>
        <span className="text-xs text-muted">10-second clip · recorded with consent · this view is logged</span>
      </div>
    </div>
  );
}
