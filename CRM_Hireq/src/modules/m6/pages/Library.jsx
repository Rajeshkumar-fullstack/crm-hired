// Round 2 assessment library by role (Tyagarajan's page in section 7): filter by role category and task type,
// search, then open an assessment to preview it or send it to a candidate who passed Round 1.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { m6 } from '../../../api/m6Api';
import useLoad from '../../../shared/hooks/useLoad';
import StateView from '../../../shared/components/StateView';
import { Badge, Icon, PageHeader } from '../../../shared/components/ui';
import AssessmentTabs from '../../m4/components/AssessmentTabs';
import TaskKind from '../components/TaskKind';
import { CATEGORIES, KIND, LANGS } from '../constants';

export default function Library() {
  const [category, setCategory] = useState('');
  const [kind, setKind] = useState('');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const id = setTimeout(() => setQ(text.trim()), 250); return () => clearTimeout(id); }, [text]);
  const list = useLoad(() => m6.library({ category: category || undefined, kind: kind || undefined, q: q || undefined }), [category, kind, q]);
  const filtered = !!(category || kind || q);

  return (
    <>
      <AssessmentTabs />
      <PageHeader title="Round 2 library" sub="Coding, debugging, real-time problem and project tasks by role. Code runs on test cases; 60% and above passes." />
      <div className="flex flex-col gap-3">
        <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible" role="group" aria-label="Role">
          {['', ...CATEGORIES].map((c) => (
            <button key={c || 'all'} aria-pressed={category === c} className={category === c ? 'chip-on' : 'chip-off'} onClick={() => setCategory(c)}>{c || 'All roles'}</button>
          ))}
        </div>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="r2-kind">Task type</label>
          <select id="r2-kind" className="input w-auto" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All task types</option>
            {Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input pl-9" type="search" aria-label="Search the library" placeholder="Search tasks or roles" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        </div>
      </div>

      {list.state === 'loading' && !list.data ? <StateView kind="loading" rows={3} />
        : list.state === 'error' ? <StateView kind="error" heading="Couldn’t load the library" sub={list.error} onRetry={list.reload} />
          : !list.data?.length ? (
            <StateView kind="empty" heading={filtered ? 'Nothing matches' : 'No assessments yet'} sub={filtered ? 'Try another role, task type or search.' : 'Assessments are added by the Round 2 team.'}
              cta={filtered ? 'Clear filters' : undefined} onCta={() => { setCategory(''); setKind(''); setText(''); }} />
          ) : (
            <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${list.loading ? 'opacity-60' : ''}`} aria-busy={list.loading}>
              {list.data.map((a, i) => (
                <Link key={a.id} to={`/assessments/round2/library/${a.id}`} style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}
                  className="card rise flex flex-col gap-3 transition hover:-translate-y-1 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-brand-600">
                  <div className="flex items-start justify-between gap-2">
                    <div><div className="font-extrabold">{a.title}</div><div className="text-xs text-muted">{a.level} · {a.minutes} min · pass {a.pass_mark}%</div></div>
                    <Badge kind="info">{a.category}</Badge>
                  </div>
                  <p className="text-sm text-slate-600">{a.summary}</p>
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {a.tasks.map((t) => <li key={t.key} className="flex items-center gap-2"><TaskKind kind={t.kind} compact /><span className="min-w-0 flex-1 truncate">{t.title}</span><span className="text-xs font-bold text-muted">{t.points} pts</span></li>)}
                  </ul>
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line pt-3 text-xs text-muted">
                    {a.langs.map((l) => <span key={l} className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">{LANGS[l]}</span>)}
                    <span className="ml-auto">{a.taken ? `${a.taken} taken` : 'Not taken yet'}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
    </>
  );
}
