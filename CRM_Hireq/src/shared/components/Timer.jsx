// Shared countdown timer (owned by Hari Prakash, also used by M6 Round 2 pages).
// Counts down from `seconds`, calls onWarn at warnAt seconds left and onEnd at 0.
import { useEffect, useRef, useState } from 'react';
import { Icon } from './ui';
import { fmt } from '../utils/time';


export default function Timer({ seconds, paused = false, warnAt = 300, onWarn, onEnd, onTick }) {
  const [left, setLeft] = useState(seconds);
  const endAt = useRef(Date.now() + seconds * 1000);
  const warned = useRef(false);
  const ended = useRef(false);
  const pausedLeft = useRef(null);

  useEffect(() => {
    if (paused) { pausedLeft.current = left; return undefined; }
    if (pausedLeft.current != null) { endAt.current = Date.now() + pausedLeft.current * 1000; pausedLeft.current = null; }
    const id = setInterval(() => {
      const l = Math.max(0, (endAt.current - Date.now()) / 1000);
      setLeft(l);
      onTick?.(seconds - l);
      if (!warned.current && l <= warnAt) { warned.current = true; onWarn?.(); }
      if (!ended.current && l <= 0) { ended.current = true; clearInterval(id); onEnd?.(); }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  const low = left <= warnAt;
  return (
    <span role="timer" aria-live="off" aria-label={`${fmt(left)} left`}
      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-sm font-semibold ${low ? 'bg-red-50 text-red-700' : 'bg-brand-50 text-brand-700'}`}>
      <Icon name="clock" />{fmt(left)} left
    </span>
  );
}
