// Grid of question numbers: answered (blue), marked (amber), current (outlined), not visited (grey) – as on the design board.
export default function QuestionPalette({ questions, answers, current, visited, onPick, answered, marked, footer }) {
  const style = (q, n) => {
    const a = answers[q.id] || {};
    if (n === current) return 'bg-white text-brand-700 border-2 border-brand-600';
    if (a.marked) return 'bg-amber-500 text-white border-amber-500';
    if (a.option != null) return 'bg-brand-600 text-white border-brand-600';
    if (visited.has(q.id)) return 'bg-white text-ink border-slate-300';
    return 'bg-slate-100 text-slate-600 border-slate-100';
  };
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between"><b className="text-sm">Questions</b><span className="text-xs text-muted">{answered} answered · {marked} marked</span></div>
      <div className="mt-3 grid grid-cols-6 gap-2">
        {questions.map((q, n) => (
          <button key={q.id} onClick={() => onPick(n)} aria-label={`Question ${n + 1}`} aria-current={n === current ? 'step' : undefined}
            className={`h-10 rounded-lg border text-sm font-bold ${style(q, n)}`}>{n + 1}</button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-brand-600" />Answered</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-500" />Marked</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border-2 border-brand-600 bg-white" />Current</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-slate-200" />Not visited</span>
      </div>
      {footer}
    </div>
  );
}
