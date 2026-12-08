// Records the interview (camera + microphone) and uploads it in parts while the interview runs,
// so nothing is lost if the browser closes. Starts only after the candidate clicked "I agree" (rule 6.3).
import { useCallback, useEffect, useRef, useState } from 'react';
import { m5 } from '../../../api/m5Api';

const PART_MS = 10000;

export default function useRecorder({ stream, sessionId, startIndex = 0, elapsedAtStart = 0 }) {
  const [state, setState] = useState('off'); // off | recording | unsupported
  const [unsent, setUnsent] = useState(0);
  const index = useRef(startIndex);
  const queue = useRef([]);
  const sending = useRef(null);
  const rec = useRef(null);
  const t0 = useRef(0);

  const drain = useCallback(() => {
    if (sending.current) return sending.current;
    const run = async () => {
      while (queue.current.length) {
        const [i, blob] = queue.current[0];
        try { await m5.uploadChunk(sessionId, i, blob); queue.current.shift(); setUnsent(queue.current.length); }
        catch (e) {
          const st = e?.response?.status;
          if (st >= 400 && st < 500) { queue.current.shift(); setUnsent(queue.current.length); continue; } // rejected for good
          await new Promise((r) => setTimeout(r, 3000));
          if (!navigator.onLine) break; // sent again when the connection is back
        }
      }
    };
    const p = run().finally(() => { if (sending.current === p) sending.current = null; });
    sending.current = p;
    return p;
  }, [sessionId]);

  // Seconds since the recording began (the transcript and answers are placed on this clock)
  const elapsed = useCallback(() => Math.round(elapsedAtStart + (t0.current ? (Date.now() - t0.current) / 1000 : 0)), [elapsedAtStart]);

  useEffect(() => { t0.current = Date.now(); }, []);
  useEffect(() => {
    const h = () => drain();
    window.addEventListener('online', h);
    return () => window.removeEventListener('online', h);
  }, [drain]);

  useEffect(() => {
    if (!stream || !sessionId) return undefined;
    if (typeof MediaRecorder === 'undefined') { setState('unsupported'); return undefined; }
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    let r;
    try { r = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 700000 } : undefined); } catch { setState('unsupported'); return undefined; }
    r.ondataavailable = (e) => {
      if (!e.data?.size) return;
      queue.current.push([index.current, e.data]); index.current += 1;
      setUnsent(queue.current.length);
      drain();
    };
    r.start(PART_MS);
    rec.current = r;
    setState('recording');
    return () => { if (r.state !== 'inactive') r.stop(); };
  }, [stream, sessionId, drain]);

  // Stop and wait until every part is uploaded (gives up after 20 s; parts left stay in the queue).
  const stop = useCallback(() => new Promise((resolve) => {
    const r = rec.current;
    const after = () => Promise.race([drain(), new Promise((x) => setTimeout(x, 20000))]).then(resolve);
    if (!r || r.state === 'inactive') { after(); return; }
    r.addEventListener('stop', () => setTimeout(after, 50), { once: true });
    r.stop();
    setState('off');
  }), [drain]);

  return { state, unsent, elapsed, stop };
}
