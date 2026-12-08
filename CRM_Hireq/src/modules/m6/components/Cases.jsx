// Test-case results (Round 2): shown after "Run" on the candidate page and in the staff report.
// Hidden tests show only pass / fail, never their input or expected output.
import { Icon } from '../../../shared/components/ui';

export default function Cases({ cases, compileError, showIo = true }) {
  if (compileError) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3">
        <div className="text-sm font-bold text-red-700"><Icon name="x-octagon" /> The code didn’t compile, so no test ran</div>
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-red-800">{compileError}</pre>
      </div>
    );
  }
  if (!cases?.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {cases.map((c, i) => (
        <li key={`${c.name}-${i}`} className={`rounded-xl border p-3 ${c.passed ? 'border-green-200 bg-green-50/60' : 'border-red-200 bg-red-50/60'}`}>
          <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
            <Icon name={c.passed ? 'check-circle-fill' : 'x-circle-fill'} className={c.passed ? 'text-green-700' : 'text-red-700'} />
            <span>{c.name}</span>
            <span className={`text-xs ${c.passed ? 'text-green-700' : 'text-red-700'}`}>{c.passed ? 'Passed' : 'Failed'}</span>
            {c.hidden && <span className="text-xs font-semibold text-muted">· hidden test</span>}
            {c.time_ms != null && <span className="ml-auto text-xs font-semibold text-muted">{c.time_ms} ms</span>}
          </div>
          {showIo && !c.hidden && (
            <dl className="mt-2 grid gap-1.5 font-mono text-xs sm:grid-cols-[110px_1fr]">
              <dt className="font-sans font-bold text-muted">Input</dt><dd className="break-all">{c.input}</dd>
              <dt className="font-sans font-bold text-muted">Expected</dt><dd className="whitespace-pre-wrap break-all">{c.expected}</dd>
              <dt className="font-sans font-bold text-muted">Your output</dt><dd className={`whitespace-pre-wrap break-all ${c.passed ? '' : 'text-red-700'}`}>{c.output}</dd>
            </dl>
          )}
        </li>
      ))}
    </ul>
  );
}
