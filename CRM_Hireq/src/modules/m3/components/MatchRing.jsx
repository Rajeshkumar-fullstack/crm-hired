// Round AI match score (design "AI match"): green ≥ shortlist cutoff, amber in the review band, grey below.
export default function MatchRing({ score, size = 96, cutoff = 60, low = 40, label = 'AI match' }) {
  const r = 42; const c = 2 * Math.PI * r;
  const color = score >= cutoff ? '#15803D' : score >= low ? '#B45309' : '#64748B';
  return (
    <div className="relative flex-none" style={{ width: size, height: size }} role="img" aria-label={`${label} ${score}%`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90"><circle cx="50" cy="50" r={r} fill="none" stroke="#E2E8F0" strokeWidth="9" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} /></svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center"><b style={{ fontSize: size * 0.24, color }} className="leading-none">{score}%</b>{size >= 80 && <span className="mt-0.5 text-[10px] font-bold text-muted">{label}</span>}</span>
    </div>
  );
}
