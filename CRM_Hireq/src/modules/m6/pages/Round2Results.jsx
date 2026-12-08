// Round 2 results: every link sent and every finished test, with the score, pass / fail and plagiarism state.
// A plagiarism match is listed under "Needs review" until a recruiter or HR decides.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { m6 } from '../../../api/m6Api';
import useLoad from '../../../shared/hooks/useLoad';
import StateView from '../../../shared/components/StateView';
import { Avatar, Badge, Card, Icon, PageHeader } from '../../../shared/components/ui';
import AssessmentTabs from '../../m4/components/AssessmentTabs';
import { ago, dayYear } from '../../../shared/utils/when';
import { RESULT } from '../constants';

const FILTERS = [['all', 'All'], ['review', 'Needs review'], ['pass', 'Passed'], ['fail', 'Below pass mark'], ['open', 'Waiting for the candidate']];
const resultOf =(r) => (r.status === 'invited' ? 'invited' : r.status === 'in_progress' ? 'in_progress' : r.status === 'review' ? 'review' : r.result);

export default function Round2Results() {
  const nav = useNavigate();
  const [state, setState] = useState('all');
  const list = useLoad(() => m6.submissions(state), [state], (d) => !d.rows.length);
  const counts = list.data?.counts;

  return (
    <>
      <AssessmentTabs />
      <PageHeader title="Round 2 results" sub="60% and above passes. A plagiarism match waits for a person to review; the AI evaluation is a recommendation." />
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter results">
        {FILTERS.map(([k, l]) => (
          <button key={k} aria-pressed={state === k} className={state === k ? 'chip-on' : 'chip-off'} onClick={() => setState(k)}>
            {l}{counts && k === 'review' ? ` · ${counts.review}` : counts && k === 'open' ? ` · ${counts.open}` : ''}
          </button>
        ))}
      </div>
      {list.state === 'loading' && !list.data ? <StateView kind="loading" />
        : list.state === 'error' ? <StateView kind="error" heading="Couldn’t load the results" sub={list.error} onRetry={list.reload} />
          : list.state === 'empty' ? <StateView kind="empty" heading={state === 'all' ? 'No Round 2 tests yet' : 'Nothing here'} sub={state === 'all' ? 'Candidates get the Round 2 link when they pass Round 1.' : 'No result matches this filter.'} />
            : (
              <Card className="p-0 sm:p-2">
                <ul aria-busy={list.loading}>
                  {list.data.rows.map((r) => {
                    const [label, kind] = RESULT[resultOf(r)];
                    const open = !!r.id && r.status !== 'in_progress';
                    const inner = (
                      <>
                        <Avatar initials={r.candidate.initials} />
                        <div className="min-w-0 flex-1 basis-48"><div className="font-bold">{r.candidate.name}</div><div className="text-xs text-muted">{r.job} · {r.assessment}</div></div>
                        {r.total != null && <Badge kind="info">Score {r.total}%</Badge>}
                        {r.plagiarism === 'flagged' && <Badge kind={r.reviewed ? 'mut' : 'warn'}><Icon name="files" /> {r.reviewed ? 'Match reviewed' : 'Plagiarism match'}</Badge>}
                        {r.events > 0 && <span className="text-xs font-semibold text-muted" title="Copy-paste and tab switches logged"><Icon name="clipboard" /> {r.events} logged</span>}
                        <Badge kind={kind}>{label}</Badge>
                        <span className="w-28 text-right text-xs text-muted">{r.finished_at ? ago(r.finished_at) : `Valid to ${dayYear(r.valid_until)}`}</span>
                        {open ? <Icon name="chevron-right" className="text-muted" /> : <span className="w-4" />}
                      </>
                    );
                    return (
                      <li key={r.id || r.token} className="border-b border-slate-100 last:border-0">
                        {open
                          ? <button onClick={() => nav(`/assessments/round2/results/${r.id}`)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3.5 text-left hover:bg-page">{inner}</button>
                          : <div className="flex w-full flex-wrap items-center gap-3 px-4 py-3.5">{inner}</div>}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
    </>
  );
}
