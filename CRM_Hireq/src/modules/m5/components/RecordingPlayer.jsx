// Recording and transcript player. The recording address is asked for only when a reviewer presses
// "Watch recording", so the backend logs every real view (rule 6.5). The transcript follows the video;
// click a line to jump there.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { m5 } from '../../../api/m5Api';
import { errorText } from '../../../api/client';
import { Icon } from '../../../shared/components/ui';
import { fmt } from '../../../shared/utils/time';

const RecordingPlayer = forwardRef(function RecordingPlayer({ scorecard }, ref) {
  const { id, recording, transcript } = scorecard;
  const [src, setSrc] = useState({ state: 'idle', url: null, error: '' }); // idle | loading | ready | error
  const [now, setNow] = useState(-1);
  const video = useRef(null);
  const list = useRef(null);
  const pendingSeek = useRef(null);

  const load = async () => {
    setSrc({ state: 'loading' });
    try { const r = await m5.getRecording(id); setSrc(r.url ? { state: 'ready', url: r.url } : { state: 'error', error: 'The recording file is not available yet. Try again in a few minutes.' }); }
    catch (e) { setSrc({ state: 'error', error: errorText(e) }); }
  };

  // Jump to a moment (from a transcript line or evidence link elsewhere on the page)
  const seek = (sec) => {
    setNow(sec);
    if (video.current && src.state === 'ready') { video.current.currentTime = sec; video.current.play().catch(() => {}); }
    else pendingSeek.current = sec;
  };
  useImperativeHandle(ref, () => ({ seek }));

  useEffect(() => {
    const el = list.current?.querySelector('[data-active="true"]');
    el?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [now]);

  const active = transcript.reduce((acc, l, i) => (l.at_sec <= now ? i : acc), -1);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-slate-900 text-sm text-slate-300">
        {recording.deleted ? (
          <div className="flex flex-col items-center gap-2 px-6 text-center"><Icon name="trash3" className="text-2xl" />Recording deleted after the {recording.retention_days}-day retention period. Scores and the transcript are kept.</div>
        ) : recording.hidden_for_role ? (
          <div className="flex flex-col items-center gap-2 px-6 text-center"><Icon name="lock" className="text-2xl" />Your role can see the scorecard but not the recording.</div>
        ) : !recording.available ? (
          <div className="flex flex-col items-center gap-2 px-6 text-center"><Icon name="film" className="text-2xl" />No recording file · fictional demo data. The transcript is below.</div>
        ) : src.state === 'ready' ? (
          <video ref={video} src={src.url} controls className="h-full w-full" aria-label="Interview recording"
            onLoadedMetadata={() => { if (pendingSeek.current != null) { video.current.currentTime = pendingSeek.current; pendingSeek.current = null; } }}
            onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} />
        ) : src.state === 'loading' ? 'Loading recording…' : (
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            {src.state === 'error' && <span className="font-semibold text-red-300">{src.error}</span>}
            <button className="btn-primary" onClick={load}><Icon name="play-fill" />Watch recording</button>
            <span className="text-xs text-slate-400">Recorded with consent · this view is logged</span>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between"><b className="text-sm">Transcript</b><span className="text-xs text-muted">Saved with the recording · click a line to jump there</span></div>
      <ol ref={list} className="flex max-h-80 flex-col gap-1 overflow-y-auto rounded-xl border border-line p-2">
        {transcript.map((l, i) => (
          <li key={i}>
            <button data-active={i === active} onClick={() => seek(l.at_sec)}
              className={`flex w-full gap-3 rounded-lg px-2.5 py-2 text-left text-sm ${i === active ? 'bg-brand-50' : 'hover:bg-page'}`}>
              <span className="w-11 flex-none font-mono text-xs font-semibold text-muted">{fmt(l.at_sec)}</span>
              <span className={`w-16 flex-none text-xs font-bold ${l.speaker === 'ai' ? 'text-brand-600' : 'text-ink'}`}>{l.speaker === 'ai' ? 'AI' : 'Candidate'}</span>
              <span className="min-w-0 flex-1">{l.text}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
});

export default RecordingPlayer;
