// All aptitude tests: open one in the test builder, or start a new one.
import { useNavigate } from 'react-router-dom';
import { m4 } from '../../../api/m4Api';
import useLoad from '../../../shared/hooks/useLoad';
import { can } from '../../../shared/auth';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, PageHeader } from '../../../shared/components/ui';
import AssessmentTabs from '../components/AssessmentTabs';

export default function TestsList() {
  const nav = useNavigate();
  const tests = useLoad(() => m4.listTests(), []);
  const mayAdd = can('assessments.create');
  return (
    <>
      <AssessmentTabs />
      <PageHeader title="Tests" sub="Each job gets its own aptitude test · questions picked at random from the bank">
        {mayAdd && <button className="btn-primary" onClick={() => nav('/assessments/tests/new')}><Icon name="plus-lg" />New test</button>}
      </PageHeader>
      {tests.state !== 'data' ? (
        <StateView kind={tests.state} heading={tests.state === 'empty' ? 'No tests yet' : 'Couldn’t load the tests'}
          sub={tests.state === 'empty' ? 'Create a test for a job so shortlisted candidates can take it.' : tests.error}
          cta={tests.state === 'empty' && mayAdd ? 'New test' : null} onCta={() => nav('/assessments/tests/new')} onRetry={tests.reload} />
      ) : (
        <Card className="p-0 sm:p-2">
          <div className="hidden gap-4 rounded-ctl bg-page px-4 py-2.5 text-[11px] font-bold tracking-wide text-muted md:flex">
            <div className="flex-[2]">TEST</div><div className="flex-[2]">JOB</div><div className="w-28">QUESTIONS</div><div className="w-24">PASS MARK</div><div className="w-24">STATUS</div><div className="w-6" />
          </div>
          {tests.data.map((t) => (
            <button key={t.id} onClick={() => nav(`/assessments/tests/${t.id}`)} className="flex w-full flex-col gap-1.5 border-b border-slate-100 px-4 py-3.5 text-left last:border-0 hover:bg-page md:flex-row md:items-center md:gap-4">
              <div className="flex-[2] font-bold">{t.name}</div>
              <div className="flex-[2] text-sm text-muted">{t.job}</div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:contents">
                <div className="text-sm md:w-28">{t.questions} · {t.duration_min} min</div>
                <div className="text-sm md:w-24">Above {t.pass_mark}%</div>
                <div className="md:w-24"><Badge kind={t.status === 'published' ? 'ok' : 'mut'}>{t.status === 'published' ? 'Published' : 'Draft'}</Badge></div>
              </div>
              <Icon name="chevron-right" className="hidden text-muted md:block md:w-6" />
            </button>
          ))}
        </Card>
      )}
    </>
  );
}
