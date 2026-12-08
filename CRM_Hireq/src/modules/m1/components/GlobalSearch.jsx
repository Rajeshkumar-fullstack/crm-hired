// Header search across jobs and candidates (only what the signed-in role may see)
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { home } from '../../../api/coreApi';
import { Icon } from '../../../shared/components/ui';

export default function GlobalSearch() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const ref = useRef(null);
  const nav = useNavigate();
  useEffect(() => {
    if (q.trim().length < 2) return undefined;
    const t = setTimeout(() => home.search(q).then(setRes).catch(() => setRes(null)), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const h = (e) => { if (!ref.current?.contains(e.target)) setRes(null); };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, []);
  const go = (to) => { setQ(''); setRes(null); nav(to); };
  const shown = q.trim().length >= 2 && res;
  return (
    <div className="relative hidden md:block" ref={ref}>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input className="input h-10 w-64 pl-9 xl:w-80" placeholder="Search candidates, jobs…" aria-label="Search candidates and jobs" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown && (
        <div className="absolute left-0 right-0 top-12 z-30 rounded-xl border border-line bg-white p-1.5 shadow-lift">
          {!res.jobs.length && !res.candidates.length && <div className="px-3 py-3 text-sm text-muted">No matches</div>}
          {res.jobs.map((j) => <button key={`j${j.id}`} onClick={() => go(`/jobs/${j.id}`)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-brand-50"><Icon name="briefcase" className="text-brand-600" />{j.title}</button>)}
          {res.candidates.map((c) => <button key={`c${c.id}`} onClick={() => go(`/candidates/${c.id}`)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-brand-50"><Icon name="person" className="text-brand-600" /><span className="min-w-0 flex-1 truncate">{c.name} · {c.job.title}</span><span className="text-xs text-muted">{c.match.score}%</span></button>)}
        </div>
      )}
    </div>
  );
}
