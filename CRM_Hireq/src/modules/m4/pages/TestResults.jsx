// Every test attempt with its score, integrity and what happens next. Opens the test report.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { m4 } from '../../../api/m4Api';
import useLoad from '../../../shared/hooks/useLoad';
import StateView from '../../../shared/components/StateView';
import { Avatar, Badge, Card, Icon, PageHeader } from '../../../shared/components/ui';
import AssessmentTabs from '../components/AssessmentTabs';
import { outcome } from '../outcome';

const FILTERS = [['', 'All'], ['review', 'Needs review'], ['passed', 'Passed'], ['failed', 'Not qualified'], ['rejected', 'Malpractice'], ['in_progress', 'In progress']];

export default function TestResults() {
  const nav = useNavigate();
  const list = useLoad(() => m4.listAttempts(), []);
  const [filter, setFilter] = useState('');
  const rows = (list.data || []).map((a) => ({ ...a, out: outcome(a) }));
  const shown = filter ? rows.filter((a) => a.out.key === filter) : rows;
  const count = (k) => rows.filter((a) => a.out.key === k).length;

  return (
    <>
      <AssessmentTabs />
      <PageHeader title="Results" sub="Above the pass mark and integrity cleared → Round 1. Flagged tests are reviewed before any decision." />
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map(([k, l]) => (
          <button key={k} className={filter === k ? 'chip-on' : 'chip-off'} onClick={() => setFilter(k)}>{l}{k && list.data ? ` · ${count(k)}` : ''}</button>
        ))}
      </div>
      {list.state !== 'data' ? (
        <StateView kind={list.state} heading={list.state === 'empty' ? 'No test results yet' : 'Couldn’t load the results'} sub={list.state === 'empty' ? 'Results appear here when candidates finish their test.' : list.error} onRetry={list.reload} />
      ) : shown.length === 0 ? (
        <StateView kind="empty" heading="Nothing here" sub="No results match this filter." />
      ) : (
        <Card className="p-0 sm:p-2">
          {shown.map((a) => (
            <button key={a.id} disabled={a.status === 'in_progress'} onClick={() => nav(`/assessments/reports/${a.id}`)}
              className="flex w-full flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left last:border-0 hover:bg-page disabled:cursor-default disabled:hover:bg-transparent">
              <Avatar initials={a.candidate.initials} />
              <div className="min-w-0 flex-1 basis-40"><div className="font-bold">{a.candidate.name}</div><div className="text-xs text-muted">{a.job} · {a.test_name}</div></div>
              {a.status !== 'in_progress' && <Badge kind="info">Score {a.score_pct}%</Badge>}
              {a.status !== 'in_progress' && <Badge kind={a.integrity < 70 ? 'warn' : 'mut'}>Integrity {a.integrity}/100</Badge>}
              <Badge kind={a.out.kind}>{a.out.label}</Badge>
              {a.status !== 'in_progress' && <Icon name="chevron-right" className="text-muted" />}
            </button>
          ))}
        </Card>
      )}
    </>
  );
}
