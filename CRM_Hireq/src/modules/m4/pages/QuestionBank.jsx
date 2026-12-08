// Question bank: add, edit, import, filter by topic and difficulty (design page "Question bank").
import { useEffect, useState } from 'react';
import { m4 } from '../../../api/m4Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import { can } from '../../../shared/auth';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, Kpi, PageHeader, Toast } from '../../../shared/components/ui';
import { LEVEL_BADGE, cap } from '../../../shared/utils/format';
import { TOPICS } from '../constants';
import QuestionForm from '../components/QuestionForm';
import ImportQuestions from '../components/ImportQuestions';
import AssessmentTabs from '../components/AssessmentTabs';

export default function QuestionBank() {
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // null | {} (new) | question
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState(null);
  const sum = useLoad(() => m4.bankSummary(), [], () => false);
  const list = useLoad(() => m4.listQuestions({ topic: topic || undefined, level: level || undefined, search: search || undefined }), [topic, level, search]);
  const mayAdd = can('assessments.create');
  const mayEdit = can('assessments.update');
  const mayDelete = can('assessments.delete');

  // Search after the user stops typing for a moment, not on every key
  useEffect(() => { const id = setTimeout(() => setSearch(typed.trim()), 300); return () => clearTimeout(id); }, [typed]);

  const pct = (n) => (sum.data?.total ? `${Math.round((n / sum.data.total) * 100)}% of the bank` : '');
  const show = (t) => { setToast(t); setTimeout(() => setToast(null), 3500); };
  const done = (msg) => { show({ kind: 'ok', msg }); list.reload(); sum.reload(); };

  const remove = async (q) => {
    if (!window.confirm(`Delete this question?\n\n${q.text}`)) return;
    try { await m4.deleteQuestion(q.id); done('Question deleted'); } catch (e) { show({ kind: 'err', msg: errorText(e) }); }
  };

  return (
    <>
      <AssessmentTabs />
      <PageHeader title="Question bank" sub={sum.data ? `${sum.data.total} questions · picked at random by difficulty for each candidate` : 'Loading…'}>
        {mayAdd && <button className="btn-ghost" onClick={() => setImporting(true)}><Icon name="upload" />Import questions</button>}
        {mayAdd && <button className="btn-primary" onClick={() => setEditing({})}><Icon name="plus-lg" />Add question</button>}
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Easy" value={sum.data?.easy ?? '–'} note={sum.data && pct(sum.data.easy)} noteKind="ok" icon="emoji-smile" />
        <Kpi label="Medium" value={sum.data?.medium ?? '–'} note={sum.data && pct(sum.data.medium)} noteKind="warn" icon="speedometer2" />
        <Kpi label="Hard" value={sum.data?.hard ?? '–'} note={sum.data && pct(sum.data.hard)} noteKind="err" icon="lightning" />
        <Kpi label="Tests using the bank" value={sum.data?.tests_using_bank ?? '–'} note={sum.data && `${sum.data.drafts} drafts`} noteKind="mut" icon="ui-checks" />
      </div>

      <Card className="flex flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="flex h-11 items-center gap-2 rounded-ctl border border-line bg-white px-3 lg:w-80">
            <Icon name="search" className="text-slate-400" />
            <input className="w-full bg-transparent text-sm outline-none" placeholder="Search questions" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Search questions" />
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button className={topic === '' ? 'chip-on' : 'chip-off'} onClick={() => setTopic('')}>All topics</button>
            {TOPICS.map((t) => <button key={t} className={topic === t ? 'chip-on' : 'chip-off'} onClick={() => setTopic(t)}>{t}</button>)}
          </div>
          <select className="input lg:ml-auto lg:w-36" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Difficulty">
            <option value="">All levels</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
        </div>

        {list.state !== 'data' ? (
          <StateView kind={list.state} heading={list.state === 'empty' ? 'No questions match' : 'Couldn’t load the question bank'}
            sub={list.state === 'empty' ? 'Try another topic or level, or add a question.' : list.error}
            cta={list.state === 'empty' && mayAdd ? 'Add question' : null} onCta={() => setEditing({})} onRetry={list.reload} />
        ) : (
          <div>
            <div className="hidden gap-4 rounded-ctl bg-page px-4 py-2.5 text-[11px] font-bold tracking-wide text-muted md:flex">
              <div className="flex-[3]">QUESTION</div><div className="flex-1">TOPIC</div><div className="w-20">LEVEL</div><div className="w-28">USAGE</div><div className="w-24" />
            </div>
            {list.data.map((q) => (
              <div key={q.id} className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 last:border-0 md:flex-row md:items-center md:gap-4 hover:bg-page">
                <div className="flex-[3] text-sm font-semibold">{q.text}</div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:contents">
                  <div className="text-sm text-muted md:flex-1">{q.topic}</div>
                  <div className="md:w-20"><Badge kind={LEVEL_BADGE[q.level]}>{cap(q.level)}</Badge></div>
                  <div className="text-xs text-muted md:w-28">Used in {q.used_in} tests</div>
                </div>
                <div className="flex gap-1 md:w-24 md:justify-end">
                  {mayEdit && <button className="btn-ghost h-9 px-3" onClick={() => setEditing(q)} aria-label="Edit question"><Icon name="pencil" /><span className="md:hidden">Edit</span></button>}
                  {mayDelete && <button className="btn-danger h-9 px-3" onClick={() => remove(q)} aria-label="Delete question"><Icon name="trash" /></button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {editing && <QuestionForm question={editing} onClose={() => setEditing(null)} onSaved={(isNew) => { setEditing(null); done(isNew ? 'Question added' : 'Question saved'); }} />}
      {importing && <ImportQuestions onClose={() => setImporting(false)} onDone={(msg) => { setImporting(false); done(msg); }} />}
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.msg}</Toast>}
    </>
  );
}
