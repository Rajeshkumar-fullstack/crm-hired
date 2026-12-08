// Test builder: details, difficulty mix, topics and proctoring rules (design page "Test builder").
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { m4 } from '../../../api/m4Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import { can } from '../../../shared/auth';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, Modal, PageHeader, Toast } from '../../../shared/components/ui';
import { VIOLATIONS } from '../proctoring/violations';
import { LEVELS, TOPICS } from '../constants';
import AssessmentTabs from '../components/AssessmentTabs';

const POINT_KEYS = Object.keys(VIOLATIONS); // every violation type in rule 6.2
const BLANK = {
  name: '', job_id: '', duration_min: 45, pass_mark: 50, mix: { easy: 12, medium: 12, hard: 6 }, topics: [...TOPICS],
  proctoring: { media_required: true, face_match_required: true, after_third: 'freeze' },
  points: Object.fromEntries(POINT_KEYS.map((k) => [k, VIOLATIONS[k].points])), status: 'draft',
};

function ago(iso) {
  if (!iso) return 'not saved yet';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 1 ? 'draft saved just now' : m < 120 ? `draft saved ${m} min ago` : `draft saved ${new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
}

export default function TestBuilder() {
  const { testId } = useParams();
  const isNew = !testId || testId === 'new';
  const test = useLoad(() => (isNew ? Promise.resolve(BLANK) : m4.getTest(testId)), [testId], () => false);
  if (test.state !== 'data') {
    return <><AssessmentTabs /><PageHeader title="Test builder" sub="Assessments" /><StateView kind={test.state} heading="Couldn’t open this test" sub={test.error} onRetry={test.reload} /></>;
  }
  // key: a different test (or a new one) starts with a fresh form
  return <Builder key={testId || 'new'} initial={test.data} isNew={isNew} testId={testId} />;
}

function MixRow({ k, label, f, set, have, readOnly }) {
  const short = have != null && f.mix[k] > have;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0">
      <div>
        <span className="text-sm font-bold">{label}</span>
        {have != null && <div className={`text-xs ${short ? 'font-semibold text-red-700' : 'text-muted'}`}>{have} in the bank for these topics</div>}
      </div>
      <div className="flex items-center gap-2">
        <button className="btn-ghost h-9 w-9 px-0" disabled={readOnly} aria-label={`Fewer ${label} questions`} onClick={() => set(`mix.${k}`, Math.max(0, f.mix[k] - 1))}><Icon name="dash" /></button>
        <input className="input h-9 w-16 text-center" type="number" min={0} disabled={readOnly} value={f.mix[k]} onChange={(e) => set(`mix.${k}`, Math.max(0, Number(e.target.value) || 0))} aria-label={`${label} questions`} />
        <button className="btn-ghost h-9 w-9 px-0" disabled={readOnly} aria-label={`More ${label} questions`} onClick={() => set(`mix.${k}`, f.mix[k] + 1)}><Icon name="plus" /></button>
        <span className="w-20 text-xs text-muted">questions</span>
      </div>
    </div>
  );
}

function Builder({ initial, isNew, testId }) {
  const nav = useNavigate();
  const location = useLocation();
  const jobs = useLoad(() => m4.listJobs(), []);
  const bank = useLoad(() => m4.bankSummary(), [], () => false);
  const [f, setF] = useState(() => ({ ...structuredClone(initial), points: { ...BLANK.points, ...initial.points } }));
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false); // what the candidate sees before starting
  // A message carried over from the save that created this test (the page reopens on its new address)
  const [toast, setToast] = useState(() => location.state?.toast || null);
  const readOnly = !can(isNew ? 'assessments.create' : 'assessments.update');
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  const mayTerminate = can('tests.set_terminate');

  const set = (path, v) => setF((x) => { const y = structuredClone(x); const k = path.split('.'); let o = y; k.slice(0, -1).forEach((p) => { o = o[p]; }); o[k.at(-1)] = v; return y; });
  const total = f.mix.easy + f.mix.medium + f.mix.hard;

  // How many questions the bank has for the chosen topics (the random paper is drawn from these)
  const have = bank.data?.by_topic ? Object.fromEntries(LEVELS.map((l) => [l, f.topics.reduce((n, t) => n + (bank.data.by_topic[t]?.[l] || 0), 0)])) : null;

  const problems = [];
  if (!f.name.trim()) problems.push('Give the test a name.');
  if (!f.job_id) problems.push('Choose the job this test is for.');
  if (total < 5) problems.push('Add at least 5 questions in the difficulty mix.');
  if (!f.topics.length) problems.push('Pick at least one topic.');
  if (have) LEVELS.forEach((l) => { if (f.mix[l] > have[l]) problems.push(`The bank has only ${have[l]} ${l} questions in these topics – lower the ${l} count or add questions.`); });
  if (f.duration_min < 10 || f.duration_min > 180) problems.push('Duration must be between 10 and 180 minutes.');
  if (f.pass_mark < 1 || f.pass_mark > 100) problems.push('Pass mark must be between 1 and 100%.');

  const save = async (publish = false) => {
    if ((publish || f.status === 'published') && problems.length) { setToast({ kind: 'err', msg: problems[0] }); return; }
    setSaving(true);
    try {
      const saved = await m4.saveTest(isNew ? null : testId, f);
      const final = publish && saved.status !== 'published' ? await m4.publishTest(saved.id) : saved;
      const msg = { kind: 'ok', msg: publish ? (f.status === 'published' ? 'Test updated' : 'Test published · shortlisted candidates can now get the link') : 'Draft saved' };
      if (isNew) { nav(`/assessments/tests/${saved.id}`, { replace: true, state: { toast: msg } }); return; }
      setF(final);
      setToast(msg);
    } catch (e) { setToast({ kind: 'err', msg: errorText(e, 'Couldn’t save the test. Your changes are still here.') }); }
    finally { setSaving(false); }
  };

  return (
    <>
      <AssessmentTabs />
      <PageHeader title="Test builder" sub={`Assessments · ${f.status === 'published' ? 'published' : ago(f.saved_at)}`}>
        <button className="btn-ghost" onClick={() => setPreview(true)}><Icon name="eye" />Preview as candidate</button>
        {!readOnly && f.status !== 'published' && <button className="btn-ghost" onClick={() => save(false)} disabled={saving}><Icon name="save" />Save draft</button>}
        {!readOnly && <button className="btn-primary" onClick={() => save(true)} disabled={saving}><Icon name="check-lg" />{f.status === 'published' ? 'Update test' : 'Publish test'}</button>}
      </PageHeader>
      {readOnly && <div className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-medium text-slate-700"><Icon name="eye" className="mr-2" />You can view this test. Only Admin, HR Manager and Recruiter can change it.</div>}

      <fieldset disabled={readOnly} className="flex min-w-0 flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[2_1_460px] flex-col gap-5">
          <Card title="Test details">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="label">Test name<input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="For example: React developer aptitude · v3" /></label>
              <label className="label">For job
                <select className="input" value={f.job_id} onChange={(e) => set('job_id', e.target.value ? Number(e.target.value) : '')}>
                  <option value="">Choose a job</option>
                  {(jobs.data || []).map((j) => <option key={j.id} value={j.id}>{j.title} · {j.client}</option>)}
                </select>
              </label>
              <label className="label">Duration (minutes)<input className="input" type="number" min={10} max={180} value={f.duration_min} onChange={(e) => set('duration_min', Number(e.target.value))} /></label>
              <label className="label">Pass mark (candidate must score above, %)<input className="input" type="number" min={1} max={100} value={f.pass_mark} onChange={(e) => set('pass_mark', Number(e.target.value))} /></label>
            </div>
          </Card>
          <Card title="Difficulty mix" right={<span className="text-xs text-muted">{total} questions · new order for every candidate</span>}>
            <MixRow k="easy" label="Easy" f={f} set={set} have={have?.easy} readOnly={readOnly} />
            <MixRow k="medium" label="Medium" f={f} set={set} have={have?.medium} readOnly={readOnly} />
            <MixRow k="hard" label="Hard" f={f} set={set} have={have?.hard} readOnly={readOnly} />
          </Card>
          <Card title="Topics">
            <div className="flex flex-wrap gap-2">
              {TOPICS.map((t) => {
                const on = f.topics.includes(t);
                return <button key={t} aria-pressed={on} className={on ? 'chip-on' : 'chip-off'} onClick={() => set('topics', on ? f.topics.filter((x) => x !== t) : [...f.topics, t])}>{on && <Icon name="check-lg" className="mr-1" />}{t}</button>;
              })}
            </div>
          </Card>
          {problems.length > 0 && !readOnly && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
              <Icon name="info-circle" className="mt-0.5" /><div><b>Before you publish:</b><ul className="mt-1 list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul></div>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
          <Card title="Proctoring">
            <div className="flex flex-col gap-3 text-sm">
              <div className="flex items-center justify-between gap-3"><span>Camera, microphone, screen share</span><Badge kind="ok">Required</Badge></div>
              <div className="flex items-center justify-between gap-3"><span>ID photo face match</span><Badge kind="ok">Required</Badge></div>
              <div className="mt-2 font-bold">After the 3rd violation</div>
              <div className="grid grid-cols-2 gap-2 rounded-ctl bg-page p-1">
                {[['freeze', 'Freeze for review', true], ['terminate', 'End the test', mayTerminate]].map(([v, l, allowed]) => (
                  <button key={v} aria-pressed={f.proctoring.after_third === v} disabled={!allowed} onClick={() => set('proctoring.after_third', v)}
                    title={allowed ? '' : 'Only Admin can choose this'}
                    className={`h-10 rounded-lg text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60 ${f.proctoring.after_third === v ? 'bg-white text-brand-700 shadow' : 'text-slate-600'}`}>{l}</button>
                ))}
              </div>
              <div className="text-xs text-muted">{mayTerminate ? 'Freeze sends the test to recruiter review.' : 'Only Admin can choose “End the test”.'} Eye movement alone never rejects a candidate.</div>
            </div>
          </Card>
          <Card title="Integrity points per violation">
            {POINT_KEYS.map((k) => (
              <div key={k} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 last:border-0">
                <span className="text-sm">{VIOLATIONS[k].label}</span>
                <label className="flex items-center gap-1 text-sm font-bold text-red-700">−
                  <input type="number" min={0} max={50} className="input h-9 w-16 text-center" value={f.points[k]} onChange={(e) => set(`points.${k}`, Math.min(50, Math.max(0, Number(e.target.value) || 0)))} aria-label={`Points for ${VIOLATIONS[k].label}`} />
                </label>
              </div>
            ))}
            <div className="mt-2 text-xs text-muted">Integrity score = 100 minus these points. Shown next to the test score.</div>
          </Card>
        </div>
      </fieldset>
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.msg}</Toast>}
      {preview && (
        <Modal title="What the candidate sees" onClose={() => setPreview(false)} footer={<button className="btn-primary" onClick={() => setPreview(false)}>Close</button>}>
          <div className="flex flex-col gap-3 text-sm">
            <div className="rounded-xl bg-brand-50 p-4"><b className="text-base">{f.name || 'Untitled test'}</b><p className="text-muted">{f.duration_min} minutes · {f.mix.easy + f.mix.medium + f.mix.hard} questions · pass mark above {f.pass_mark}%</p></div>
            <ul className="flex flex-col gap-1.5">
              <li><Icon name="laptop" className="text-brand-600" /> Laptop or desktop with camera and microphone{f.proctoring.media_required ? ' (required)' : ''}</li>
              {f.proctoring.face_match_required && <li><Icon name="person-bounding-box" className="text-brand-600" /> Face check against an ID photo before the test starts</li>}
              <li><Icon name="shield-check" className="text-brand-600" /> Leaving the tab, other voices or another face count as violations · after the 3rd the test {f.proctoring.after_third === 'terminate' ? 'ends' : 'freezes for a recruiter review'}</li>
              <li><Icon name="clock-history" className="text-brand-600" /> Recordings are kept 90 days, then deleted</li>
            </ul>
            <p className="text-xs text-muted">Candidates open the test from their portal after signing in with their passkey. The questions are drawn from the bank for the topics and levels above.</p>
          </div>
        </Modal>
      )}
    </>
  );
}
