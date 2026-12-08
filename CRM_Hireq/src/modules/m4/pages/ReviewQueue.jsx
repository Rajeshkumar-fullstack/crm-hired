// Flagged tests waiting for a recruiter's integrity review.
import { useNavigate } from 'react-router-dom';
import { m4 } from '../../../api/m4Api';
import useLoad from '../../../shared/hooks/useLoad';
import StateView from '../../../shared/components/StateView';
import { Avatar, Badge, Card, Icon, PageHeader } from '../../../shared/components/ui';

export default function ReviewQueue() {
  const nav = useNavigate();
  const q = useLoad(() => m4.reviewQueue(), []);
  return (
    <>
      <PageHeader title="Flagged tests waiting for review" sub="No candidate is rejected before a recruiter reviews the clips" />
      {q.state !== 'data' ? (
        <StateView kind={q.state} heading={q.state === 'empty' ? 'Nothing to review' : 'Couldn’t load the review list'}
          sub={q.state === 'empty' ? 'Flagged tests will appear here.' : q.error} onRetry={q.reload} />
      ) : (
        <Card className="p-0 sm:p-2">
          {q.data.map((a) => (
            <button key={a.id} onClick={() => nav(`/proctoring/review/${a.id}`)} className="flex w-full flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left last:border-0 hover:bg-page">
              <Avatar initials={a.candidate.initials} />
              <div className="min-w-0 flex-1 basis-40"><div className="font-bold">{a.candidate.name}</div><div className="text-xs text-muted">{a.job}</div></div>
              <Badge kind="info">Score {a.score_pct}%</Badge>
              <Badge kind={a.integrity < 70 ? 'warn' : 'mut'}>Integrity {a.integrity}/100</Badge>
              <Badge kind="err">{a.violation_count} violation{a.violation_count === 1 ? '' : 's'}</Badge>
              {a.status === 'frozen' && <Badge kind="warn">Frozen</Badge>}
              {a.status === 'terminated' && <Badge kind="warn">Ended</Badge>}
              <Icon name="chevron-right" className="text-muted" />
            </button>
          ))}
        </Card>
      )}
    </>
  );
}
