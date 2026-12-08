// Round 2 test page: Monaco code editor with Run and Submit (Tyagarajan), debugging / real-time problem /
// project task panels (Janarthanan). Run and Finish go to the backend (Judge0); the browser never runs the code.
// Work is saved as the candidate types; when the timer ends, what was saved is submitted.
// Copy-paste and tab switches are logged (rule 6.3) – the candidate accepted this on the instructions page.
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { m6 } from '../../../api/m6Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import StateView from '../../../shared/components/StateView';
import Timer from '../../../shared/components/Timer';
import { Badge, Icon, Modal, Toast } from '../../../shared/components/ui';
import Cases from '../components/Cases';
import TaskKind, { DemoJudgeNote } from '../components/TaskKind';
import { LANGS, ZIP_MAX_MB } from '../constants';

const CodeEditor = lazy(() => import('../components/CodeEditor'));

async function loadAttempt(token) {
  const inv = await m6.getInvite(token);
  if (inv.status === 'invited') return { redirect: `/round2/${token}` };
  if (inv.status === 'submitted') return { redirect: `/round2/${token}/done` };
  const att = await m6.attempt(inv.attempt_id);
  return { att, offset: Date.parse(att.server_now) - Date.now() };
}

export default function Round2Workspace() {
  const { token } = useParams();
  const q = useLoad(() => loadAttempt(token), [token], () => false);
  if (q.state === 'loading') return <StateView kind="loading" rows={4} />;
  if (q.state === 'error') return <StateView kind="error" heading="Couldn’t open your coding test" sub={q.error} onRetry={q.reload} />;
  if (q.data.redirect) return <Navigate to={q.data.redirect} replace />;
  return <Workspace token={token} initial={q.data.att} offset={q.data.offset} />;
}

function Workspace({ token, initial, offset }) {
  const nav = useNavigate();
  const id = initial.id;
  const [tasks, setTasks] = useState(initial.tasks);
  const [active, setActive] = useState(0);
  const [runs, setRuns] = useState({}); // key → run result
  const [saving, setSaving] = useState({}); // key → 'saving' | 'saved' | 'error'
  const [busy, setBusy] = useState(''); // 'run' | 'submit' | 'finish' | 'project'
  const [taskErr, setTaskErr] = useState('');
  const [toast, setToast] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind: 'submit' | 'finish' | 'lang', lang? }
  const [tabSwitches, setTabSwitches] = useState(0);
  const timers = useRef({});
  const finished = useRef(false);
  const t = tasks[active];
  // Time left from the server clock (offset), worked out once; the Timer counts down from it
  const [secondsLeft] = useState(() => Math.max(0, Math.round((Date.parse(initial.ends_at) - (Date.now() + offset)) / 1000)));

  const patch = (key, p) => setTasks((list) => list.map((x) => (x.key === key ? { ...x, ...p } : x)));
  const logEvent = useCallback((body) => { if (!finished.current) m6.logEvent(id, body).catch(() => {}); }, [id]);

  // Save the draft 1.2 s after the candidate stops typing
  const save = useCallback((key, language, code) => {
    clearTimeout(timers.current[key]);
    setSaving((s) => ({ ...s, [key]: 'pending' }));
    timers.current[key] = setTimeout(async () => {
      setSaving((s) => ({ ...s, [key]: 'saving' }));
      try { await m6.saveDraft(id, key, { language, code }); setSaving((s) => ({ ...s, [key]: 'saved' })); }
      catch { setSaving((s) => ({ ...s, [key]: 'error' })); }
    }, 1200);
  }, [id]);
  const flushAll = async () => {
    await Promise.all(tasks.filter((x) => x.kind !== 'project' && !x.submitted_at && ['pending', 'error'].includes(saving[x.key])).map((x) => {
      clearTimeout(timers.current[x.key]);
      return m6.saveDraft(id, x.key, { language: x.language, code: x.code }).catch(() => {});
    }));
  };

  // Leaving the tab is logged; warn before closing with unsaved work
  useEffect(() => {
    const vis = () => { if (document.visibilityState === 'hidden' && !finished.current) { logEvent({ type: 'tab_switch', task: tasks[active]?.key }); setTabSwitches((n) => n + 1); } };
    const leave = (e) => { if (!finished.current) { e.preventDefault(); e.returnValue = ''; } };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('beforeunload', leave);
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('beforeunload', leave); };
  }, [logEvent, tasks, active]);
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const finish = async (auto = false) => {
    if (finished.current) return;
    setBusy('finish'); setConfirm(null);
    await flushAll();
    try {
      await m6.finish(id);
      finished.current = true;
      nav(`/round2/${token}/done`, { replace: true, state: { auto } });
    } catch (e) { setBusy(''); setToast({ kind: 'err', text: `Couldn’t submit: ${errorText(e)} Try again.` }); }
  };

  const run = async () => {
    setBusy('run'); setTaskErr('');
    try { const r = await m6.run(id, t.key, { language: t.language, code: t.code }); setRuns((x) => ({ ...x, [t.key]: r })); patch(t.key, { runs: r.run }); }
    catch (e) { setTaskErr(errorText(e)); if (e?.response?.status === 409) finish(true); }
    setBusy('');
  };
  const submitTask = async () => {
    setBusy('submit'); setTaskErr(''); setConfirm(null);
    try {
      clearTimeout(timers.current[t.key]);
      const r = await m6.submitTask(id, t.key, t.kind === 'project' ? {} : { language: t.language, code: t.code });
      patch(t.key, { submitted_at: r.submitted_at });
      setToast({ kind: 'ok', text: `“${t.title}” submitted` });
      const next = tasks.findIndex((x, i) => i !== active && !x.submitted_at);
      if (next >= 0) setActive(next);
    } catch (e) { setTaskErr(errorText(e)); }
    setBusy('');
  };
  const setLang = (lang) => {
    const unchanged = (t.code || '').trim() === (t.starter?.[t.language] || '').trim();
    if (!unchanged && confirm?.kind !== 'lang') { setConfirm({ kind: 'lang', lang }); return; }
    const code = t.starter?.[lang] || '';
    patch(t.key, { language: lang, code }); save(t.key, lang, code); setConfirm(null);
    setRuns((x) => ({ ...x, [t.key]: undefined }));
  };

  const open = tasks.filter((x) => !x.submitted_at);
  const run1 = runs[t.key];
  const locked = !!t.submitted_at || busy === 'finish';
  const saveLabel = { pending: 'Unsaved changes', saving: 'Saving…', saved: 'Saved', error: 'Not saved – check your connection' }[saving[t.key]];

  return (
    <div className="flex flex-col gap-4" onCopy={() => logEvent({ type: 'copy', task: t.key })}>
      <div className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-extrabold">{initial.title} · Round 2</h1>
          <p className="text-xs text-muted">{tasks.length - open.length} of {tasks.length} tasks submitted · copy-paste and tab switches are logged</p>
        </div>
        <Timer seconds={secondsLeft} warnAt={300} onWarn={() => setToast({ kind: 'err', text: '5 minutes left. Your saved work is submitted when time is up.' })} onEnd={() => finish(true)} />
        <button className="btn-primary" disabled={busy === 'finish'} onClick={() => setConfirm({ kind: 'finish' })}><Icon name="check2-all" />{busy === 'finish' ? 'Submitting…' : 'Finish test'}</button>
      </div>
      {tabSwitches > 0 && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800"><Icon name="exclamation-triangle" /> You left the test tab {tabSwitches} time{tabSwitches === 1 ? '' : 's'}. This is logged for the recruiter.</p>}

      <div role="tablist" aria-label="Tasks" className="flex gap-2 overflow-x-auto pb-1">
        {tasks.map((x, i) => (
          <button key={x.key} role="tab" aria-selected={i === active} aria-controls="r2-task" id={`r2-tab-${x.key}`} onClick={() => { setActive(i); setTaskErr(''); }}
            className={`relative flex flex-none items-center gap-2 rounded-ctl border px-3 py-2 text-sm font-bold ${i === active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line bg-white text-slate-600 hover:border-brand-200'}`}>
            <span>{i + 1}. {x.title}</span>
            {x.submitted_at ? <Icon name="check-circle-fill" className="text-green-700" /> : <span className="text-xs text-muted">{x.points} pts</span>}
            <span className="sr-only">{x.submitted_at ? '(submitted)' : '(not submitted)'}</span>
          </button>
        ))}
      </div>

      <div id="r2-task" role="tabpanel" aria-labelledby={`r2-tab-${t.key}`} className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(300px,400px)_minmax(0,1fr)]">
        <section className="card flex min-w-0 flex-col gap-3 lg:max-h-[calc(100vh-260px)] lg:overflow-y-auto" aria-label="Task">
          <div className="flex flex-wrap items-center gap-2"><TaskKind kind={t.kind} /><Badge kind="mut">{t.points} pts</Badge>{t.submitted_at && <Badge kind="ok">Submitted</Badge>}</div>
          <h2 className="text-lg font-extrabold">{t.title}</h2>
          <div className="flex flex-col gap-2 text-sm text-slate-700">{t.statement.map((p) => <p key={p}>{p}</p>)}</div>
          {t.signature?.[t.language] && <p className="text-sm">Write: <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">{t.signature[t.language]}</code></p>}
          {t.kind === 'project' ? (
            <div><h3 className="text-sm font-extrabold">What we check</h3><ul className="mt-1.5 flex flex-col gap-1 text-sm">{t.deliverables.map((d) => <li key={d} className="flex gap-2"><Icon name="check2" className="text-brand-600" />{d}</li>)}</ul></div>
          ) : (
            <div>
              <h3 className="text-sm font-extrabold">Sample tests</h3>
              <ul className="mt-1.5 flex flex-col gap-2">{t.tests.map((c) => (
                <li key={c.name} className="rounded-xl bg-page p-2.5 font-mono text-xs"><div className="mb-1 font-sans font-bold text-slate-600">{c.name}</div>
                  <div><span className="font-sans text-muted">Input </span>{c.input}</div><div className="whitespace-pre-wrap"><span className="font-sans text-muted">Expected </span>{c.expected}</div></li>
              ))}</ul>
              <p className="mt-2 text-xs text-muted"><Icon name="eye-slash" /> {t.hidden_count} hidden tests run when you finish.</p>
            </div>
          )}
        </section>

        <section className="flex min-w-0 flex-col gap-3" aria-label={t.kind === 'project' ? 'Your project' : 'Your code'}>
          {t.kind === 'project'
            ? <ProjectPanel id={id} t={t} locked={locked} onChange={(p) => patch(t.key, { project: p })} />
            : (
              <div className="card flex flex-col gap-0 overflow-hidden p-0">
                <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
                  <label className="sr-only" htmlFor="r2-lang">Language</label>
                  <select id="r2-lang" className="input h-9 w-auto" value={t.language} disabled={locked || t.langs.length < 2} onChange={(e) => setLang(e.target.value)}>
                    {t.langs.map((l) => <option key={l} value={l}>{LANGS[l]}</option>)}
                  </select>
                  <span aria-live="polite" className={`text-xs font-semibold ${saving[t.key] === 'error' ? 'text-red-700' : 'text-muted'}`}>{t.submitted_at ? 'Submitted · read only' : saveLabel}</span>
                  <div className="ml-auto flex gap-2">
                    <button className="btn-ghost h-9" disabled={locked || !!busy} onClick={run}><Icon name="play-fill" />{busy === 'run' ? 'Running…' : 'Run'}</button>
                    <button className="btn-primary h-9" disabled={locked || !!busy} onClick={() => setConfirm({ kind: 'submit' })}><Icon name="send" />Submit task</button>
                  </div>
                </div>
                <div className="h-[360px] lg:h-[calc(100vh-420px)] lg:min-h-[360px]">
                  <Suspense fallback={<div className="skeleton h-full w-full" />}>
                    <CodeEditor value={t.code} language={t.language} readOnly={locked} label={`Code for ${t.title}`}
                      onChange={(v) => { patch(t.key, { code: v }); save(t.key, t.language, v); }}
                      onPaste={(chars) => logEvent({ type: 'paste', task: t.key, chars })} />
                  </Suspense>
                </div>
              </div>
            )}
          {taskErr && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{taskErr}</p>}
          {t.kind !== 'project' && (
            <div className="card" aria-live="polite" aria-busy={busy === 'run'}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold">Output</h3>
                {run1 && !run1.compile_error && <Badge kind={run1.cases.every((c) => c.passed) ? 'ok' : 'warn'}>{run1.cases.filter((c) => c.passed).length}/{run1.cases.length} sample tests passed</Badge>}
                {run1 && <span className="ml-auto text-xs text-muted">Run {run1.run} · {run1.time_ms} ms{run1.memory_kb ? ` · ${(run1.memory_kb / 1024).toFixed(1)} MB` : ''}</span>}
              </div>
              {busy === 'run' ? <div className="skeleton h-16" aria-label="Running your code" />
                : run1 ? <div className="flex flex-col gap-2"><Cases cases={run1.cases} compileError={run1.compile_error} /><DemoJudgeNote judge={run1.judge} /></div>
                  : <p className="text-sm text-muted">Press Run to check your code on the sample tests.</p>}
            </div>
          )}
          {t.kind === 'project' && !t.submitted_at && (
            <div className="flex justify-end"><button className="btn-primary" disabled={!t.project || !!busy} title={t.project ? undefined : 'Add a GitHub link or a zip first'} onClick={() => setConfirm({ kind: 'submit' })}><Icon name="send" />Submit task</button></div>
          )}
        </section>
      </div>

      {confirm?.kind === 'submit' && (
        <Modal title={`Submit “${t.title}”?`} onClose={() => setConfirm(null)}
          footer={<><button className="btn-ghost" onClick={() => setConfirm(null)}>Keep working</button><button className="btn-primary" disabled={!!busy} onClick={submitTask}>{busy === 'submit' ? 'Submitting…' : 'Submit task'}</button></>}>
          <p className="text-sm">You can’t change this task after you submit it.{t.kind !== 'project' && !run1 ? ' You haven’t pressed Run yet – the sample tests may fail.' : ''}</p>
        </Modal>
      )}
      {confirm?.kind === 'lang' && (
        <Modal title={`Switch to ${LANGS[confirm.lang]}?`} onClose={() => setConfirm(null)}
          footer={<><button className="btn-ghost" onClick={() => setConfirm(null)}>Keep my code</button><button className="btn-danger" onClick={() => setLang(confirm.lang)}>Switch and start again</button></>}>
          <p className="text-sm">Your code for this task is replaced by the {LANGS[confirm.lang]} starter code.</p>
        </Modal>
      )}
      {confirm?.kind === 'finish' && (
        <Modal title="Finish the test?" onClose={() => setConfirm(null)}
          footer={<><button className="btn-ghost" onClick={() => setConfirm(null)}>Keep working</button><button className="btn-primary" disabled={busy === 'finish'} onClick={() => finish(false)}>{busy === 'finish' ? 'Submitting…' : 'Finish and submit all'}</button></>}>
          {open.length ? <p className="text-sm">{open.length} task{open.length === 1 ? ' is' : 's are'} not submitted yet: {open.map((x) => `“${x.title}”`).join(', ')}. Your last saved work for {open.length === 1 ? 'it' : 'them'} is submitted.</p>
            : <p className="text-sm">All tasks are submitted. Hidden tests run now and the recruiter gets your result.</p>}
        </Modal>
      )}
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
    </div>
  );
}

// Project task: a public GitHub link or a .zip up to 20 MB (checked here and again by the backend)
function ProjectPanel({ id, t, locked, onChange }) {
  const [url, setUrl] = useState(t.project?.github_url || '');
  const [busy, setBusy] = useState('');
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState('');
  const urlOk = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(url.trim());
  const saveLink = async () => {
    setBusy('link'); setErr('');
    try { const r = await m6.projectLink(id, t.key, url.trim()); onChange(r.project); } catch (e) { setErr(errorText(e)); }
    setBusy('');
  };
  const upload = async (f) => {
    setErr('');
    if (!f) return;
    if (!/\.zip$/i.test(f.name)) { setErr('Choose a .zip file.'); return; }
    if (f.size > ZIP_MAX_MB * 1048576) { setErr(`The zip is ${(f.size / 1048576).toFixed(1)} MB. The limit is ${ZIP_MAX_MB} MB – remove node_modules or build folders, or send a GitHub link.`); return; }
    setBusy('zip'); setPct(0);
    try { const r = await m6.projectZip(id, t.key, f, (e) => e.total && setPct(Math.round((e.loaded / e.total) * 100))); onChange(r.project); }
    catch (e) { setErr(errorText(e)); }
    setBusy('');
  };
  return (
    <div className="card flex flex-col gap-4">
      <div>
        <label className="label" htmlFor="r2-gh">Public GitHub repository</label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input id="r2-gh" className="input" type="url" inputMode="url" placeholder="https://github.com/your-name/project" value={url} disabled={locked}
            onChange={(e) => setUrl(e.target.value)} aria-invalid={!!url && !urlOk} aria-describedby="r2-gh-help" />
          <button className="btn-ghost" disabled={locked || !urlOk || !!busy} onClick={saveLink}><Icon name="link-45deg" />{busy === 'link' ? 'Saving…' : 'Save link'}</button>
        </div>
        <p id="r2-gh-help" className={`mt-1 text-xs ${url && !urlOk ? 'font-semibold text-red-700' : 'text-muted'}`}>{url && !urlOk ? 'Use the repository address, like https://github.com/your-name/project.' : 'Make the repository public until the recruiter has reviewed it.'}</p>
      </div>
      <div className="flex items-center gap-3 text-xs font-bold text-muted"><span className="h-px flex-1 bg-line" />OR<span className="h-px flex-1 bg-line" /></div>
      <div>
        <label className={`flex flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50/40 p-5 text-center ${locked ? 'opacity-60' : 'cursor-pointer hover:bg-brand-50'}`}>
          <Icon name="cloud-upload" className="text-2xl text-brand-600" />
          <span className="text-sm font-bold">Upload a .zip</span>
          <span className="text-xs text-muted">Up to {ZIP_MAX_MB} MB · leave out node_modules and build folders</span>
          <input type="file" accept=".zip,application/zip" className="sr-only" disabled={locked || !!busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {busy === 'zip' && <div className="mt-2 h-2 rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress"><div className="h-2 rounded-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} /></div>}
      </div>
      {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
      {t.project && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm" role="status">
          <b className="text-green-800">Saved for this task</b>
          {t.project.github_url && <div className="mt-1 break-all"><Icon name="github" /> {t.project.github_url}</div>}
          {t.project.file && <div className="mt-1"><Icon name="file-zip" /> {t.project.file.name} · {(t.project.file.size / 1048576).toFixed(1)} MB</div>}
        </div>
      )}
    </div>
  );
}
