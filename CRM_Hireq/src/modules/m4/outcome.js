// What happens next for one test attempt (rule 6.2 "Pass mark" and "Fair review"):
//   · any rule break → the test is flagged and a recruiter must review it before any decision
//   · above the pass mark AND (no flags OR reviewed as Valid) → moves to Round 1
//   · reviewed as Malpractice → rejected (with the reviewer's reason)
//   · otherwise → not qualified (below the pass mark)
// The backend makes the real status change; this only explains it on screen.
export function outcome(a) {
  if (a.status === 'in_progress') return { key: 'in_progress', label: 'Taking the test now', kind: 'mut' };
  const flagged = (a.violation_count ?? a.violations?.length ?? 0) > 0;
  if (a.review?.decision === 'malpractice') return { key: 'rejected', label: 'Rejected · malpractice', kind: 'err' };
  if (flagged && !a.review) return { key: 'review', label: 'Waiting for integrity review', kind: 'warn' };
  if (a.score_pct > a.pass_mark) return { key: 'passed', label: 'Passed · moves to Round 1', kind: 'ok' };
  return { key: 'failed', label: `Not qualified · not above ${a.pass_mark}%`, kind: 'mut' };
}
