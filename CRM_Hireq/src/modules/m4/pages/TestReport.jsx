// Test report for one candidate: score, integrity, answers, time per question, violation timeline.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { m4 } from '../../../api/m4Api';
import useLoad from '../../../shared/hooks/useLoad';
import { can } from '../../../shared/auth';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, Kpi, PageHeader } from '../../../shared/components/ui';
import { fmt } from '../../../shared/utils/time';
import ViolationTimeline from '../components/ViolationTimeline';
import ClipPlayer from '../components/ClipPlayer';
import { outcome } from '../outcome';

const barColour = (p) => (p.skipped ? '#CBD5E1' : p.correct ? '#2563EB' : '#F87171');

export default function TestReport() {
  const { attemptId } = useParams();
  const nav = useNavigate();
  const rep = useLoad(() => m4.getReport(attemptId), [attemptId], () => false);
  const [clip, setClip] = useState(null);

  if (rep.state !== 'data') return <><PageHeader title="Test report" /><StateView kind={rep.state} heading="Couldn’t load this report" sub={rep.error} onRetry={rep.reload} /></>;
  const r = rep.data;
  const passed = r.score_pct > r.pass_mark;
  const flagged = r.violations.length > 0;
  const out = outcome(r);
  const closed = r.status === 'frozen' || r.status === 'terminated';
  const when = new Date(r.started_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <>
      <PageHeader title={`Test report · ${r.candidate.name}`} sub={`Aptitude test · ${r.job} · ${when}`}>
        <button className="btn-ghost" onClick={() => window.print()}><Icon name="download" />Download PDF</button>
        {flagged && !r.review && can('proctoring.review') && <button className="btn-primary" onClick={() => nav(`/proctoring/review/${r.id}`)}><Icon name="shield-check" />Review integrity</button>}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold">Next step:</span><Badge kind={out.kind}>{out.label}</Badge>
        {r.review && <span className="text-xs text-muted">Reviewed by {r.review.by} · “{r.review.reason}”</span>}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Score" value={`${r.score_pct}%`} note={passed ? `Above the ${r.pass_mark}% pass mark` : `Not above the ${r.pass_mark}% pass mark`} noteKind={passed ? 'ok' : 'err'} icon="patch-check" />
        <Kpi label="Integrity" value={`${r.integrity}/100`} note={r.review ? `Reviewed · ${r.review.decision === 'valid' ? 'Valid' : 'Malpractice'}` : flagged ? 'Recruiter review needed' : 'No rule breaks'} noteKind={r.review?.decision === 'malpractice' || (flagged && !r.review) ? 'err' : 'ok'} icon="shield-check" />
        <Kpi label="Correct · wrong · skipped" value={`${r.correct} · ${r.wrong} · ${r.skipped}`} note={`of ${r.total} questions`} noteKind="mut" icon="list-check" />
        <Kpi label="Time taken" value={fmt(r.time_taken_sec)} note={closed ? `${r.status === 'frozen' ? 'Frozen' : 'Ended'} after violation ${r.violations.length}` : 'Finished'} noteKind={closed ? 'warn' : 'mut'} icon="clock" />
      </div>

      <Card title="Violation timeline">
        {flagged ? <ViolationTimeline violations={r.violations} durationSec={r.duration_sec} stoppedAtSec={r.time_taken_sec} selected={clip?.id} onPlay={setClip} />
          : <div className="sub">No rule breaks were recorded in this test.</div>}
        {clip && <div className="mt-4"><ClipPlayer attemptId={r.id} violation={clip} index={r.violations.indexOf(clip)} /></div>}
      </Card>
      <Card title="Time per question" right={<span className="text-xs text-muted">Red = wrong · grey = skipped{r.per_question.length < r.total ? ` · first ${r.per_question.length} questions` : ''}</span>}>
        <div className="h-60" role="img" aria-label="Seconds spent on each question; red bars are wrong answers, grey bars are skipped">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={r.per_question} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <XAxis dataKey="n" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} unit="s" />
              <Tooltip cursor={{ fill: '#EFF6FF' }} formatter={(v, _n, item) => [`${v} s · ${item.payload.skipped ? 'skipped' : item.payload.correct ? 'correct' : 'wrong'}`, 'Time']} labelFormatter={(n) => `Question ${n}`} />
              <Bar dataKey="seconds" radius={[6, 6, 0, 0]}>
                {r.per_question.map((p) => <Cell key={p.n} fill={barColour(p)} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </>
  );
}
