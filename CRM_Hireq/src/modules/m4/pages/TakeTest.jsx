// The live proctored test (design page "Aptitude test · live").
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { m4 } from '../../../api/m4Api';
import { errorText } from '../../../api/client';
import Timer from '../../../shared/components/Timer';
import { Icon, Modal } from '../../../shared/components/ui';
import useProctoring from '../proctoring/useProctoring';
import { violationLabel } from '../proctoring/violations';
import QuestionPalette from '../components/QuestionPalette';
import WarningBanner from '../components/WarningBanner';
import { clearSession, saveResult, testSession } from '../session';

const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const isLive = (track) => track?.readyState === 'live';
const fsSupported = () => typeof document !== 'undefined' && !!document.fullscreenEnabled;

export default function TakeTest() {
  const { token } = useParams();
  const nav = useNavigate();
  const s = testSession;
  if (!s.attempt || s.token !== token) return <Navigate to={`/test/${token}`} replace />;
  return <Live token={token} nav={nav} />;
}

function Live({ token, nav }) {
  // Kept for this page's lifetime: submit clears the shared session before the route changes
  const [attempt] = useState(() => testSession.attempt);
  const qs = attempt.questions;
  const store = `m4-answers-${attempt.attempt_id}`;
  const dirtyKey = `m4-dirty-${attempt.attempt_id}`;
  // { [qid]: { option, marked, time_spent_sec } } – kept on this device so a weak connection loses nothing
  const [answers, setAnswers] = useState(() => ({ ...normalise(attempt.answers), ...JSON.parse(localStorage.getItem(store) || '{}') }));
  const [i, setI] = useState(0);
  const [visited, setVisited] = useState(() => new Set([qs[0].id]));
  const [cam, setCam] = useState(testSession.cam);
  const [screen, setScreen] = useState(testSession.screen);
  const [camOn, setCamOn] = useState(() => isLive(testSession.cam?.getVideoTracks()[0]) && isLive(testSession.cam?.getAudioTracks()[0]));
  const [screenOn, setScreenOn] = useState(() => isLive(testSession.screen?.getVideoTracks()[0]));
  const [fullOn, setFullOn] = useState(() => !fsSupported() || !!document.fullscreenElement);
  const [confirm, setConfirm] = useState(false);
  const [ended, setEnded] = useState(null); // null | 'freeze' | 'terminate' | 'time'
  const [unsent, setUnsent] = useState(() => JSON.parse(localStorage.getItem(dirtyKey) || '[]').length);
  const [submitState, setSubmitState] = useState({ busy: false, error: '' });
  const [startedAt] = useState(() => Date.now());
  const video = useRef(null);
  const answersRef = useRef(answers);
  // question id → change counter; an answer leaves this list only when its latest change reached the server
  const dirty = useRef(new Map(JSON.parse(localStorage.getItem(dirtyKey) || '[]').map((k) => [String(k), 0])));
  const spent = useRef({});           // seconds already spent on each question (earlier visits)
  const qStart = useRef(0);
  const flushing = useRef(null);
  const done = useRef(false);

  const proctor = useProctoring({ attemptId: attempt.attempt_id, camStream: cam, screenStream: screen, videoRef: video, active: !ended, startedAt });

  const stopProctoring = proctor.stop;

  useEffect(() => { qStart.current = Date.now(); }, []);
  useEffect(() => { if (video.current && cam) video.current.srcObject = cam; }, [cam]);
  useEffect(() => { localStorage.setItem(store, JSON.stringify(answers)); }, [answers, store]);

  // Watch the devices: a stopped camera, microphone or screen share blocks the test until it is back
  useEffect(() => {
    const tracks = [...(cam?.getTracks() || [])];
    const onEnd = () => setCamOn(false);
    tracks.forEach((t) => t.addEventListener('ended', onEnd));
    return () => tracks.forEach((t) => t.removeEventListener('ended', onEnd));
  }, [cam]);
  useEffect(() => {
    const t = screen?.getVideoTracks()[0];
    const onEnd = () => setScreenOn(false);
    t?.addEventListener('ended', onEnd);
    return () => t?.removeEventListener('ended', onEnd);
  }, [screen]);
  useEffect(() => {
    if (!fsSupported()) return undefined;
    const h = () => setFullOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);

  // Block leaving the page by accident
  useEffect(() => {
    const h = (e) => { if (!done.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  // Send every answer that has not reached the server yet (in order, one call each).
  const flushAnswers = useCallback(() => {
    if (flushing.current) return flushing.current;
    const run = async () => {
      outer: while (dirty.current.size) {
        for (const [qid, version] of [...dirty.current]) {
          const a = answersRef.current[qid] || {};
          try {
            await m4.saveAnswer(attempt.attempt_id, { question_id: Number(qid), option: a.option ?? null, marked: !!a.marked, time_spent_sec: a.time_spent_sec ?? 0 });
            if (dirty.current.get(qid) === version) dirty.current.delete(qid); // changed again meanwhile → send once more
          } catch (e) {
            if (e?.response?.status === 409) dirty.current.clear(); // test closed on the server
            break outer; // offline – try again later
          }
        }
      }
      localStorage.setItem(dirtyKey, JSON.stringify([...dirty.current.keys()]));
      setUnsent(dirty.current.size);
      return dirty.current.size === 0;
    };
    // Cleared only after the run has finished (run() can finish before this assignment when nothing is waiting).
    const p = run().finally(() => { if (flushing.current === p) flushing.current = null; });
    flushing.current = p;
    return p;
  }, [attempt.attempt_id, dirtyKey]);

  useEffect(() => {
    const h = () => flushAnswers();
    window.addEventListener('online', h);
    const id = setInterval(() => { if (dirty.current.size) flushAnswers(); }, 10000);
    flushAnswers();
    return () => { window.removeEventListener('online', h); clearInterval(id); };
  }, [flushAnswers]);

  const secondsOn = (qid) => (spent.current[qid] || 0) + Math.round((Date.now() - qStart.current) / 1000);

  const persist = (qid, patch) => {
    const next = { ...answersRef.current[qid], ...patch, time_spent_sec: secondsOn(qid) };
    answersRef.current = { ...answersRef.current, [qid]: next };
    setAnswers(answersRef.current);
    dirty.current.set(String(qid), (dirty.current.get(String(qid)) || 0) + 1);
    setUnsent(dirty.current.size);
    flushAnswers();
  };

  const go = (n) => {
    if (n < 0 || n >= qs.length || n === i) return;
    const cur = qs[i].id;
    spent.current[cur] = secondsOn(cur);
    qStart.current = Date.now();
    setI(n);
    setVisited((v) => new Set(v).add(qs[n].id));
  };

  const submit = useCallback(async (reason = 'submitted') => {
    if (done.current) return;
    setSubmitState({ busy: true, error: '' });
    // A closed (frozen / ended) test cannot take answers any more; otherwise every answer must arrive first.
    const allSent = reason === 'freeze' || reason === 'terminate' ? true : await flushAnswers();
    if (!allSent) {
      setSubmitState({ busy: false, error: 'Some answers haven’t reached the server yet. Check your internet connection and try again.' });
      return;
    }
    try {
      const result = await m4.submitAttempt(attempt.attempt_id);
      done.current = true;
      stopProctoring(); // leaving full screen and stopping the streams below are not rule breaks
      saveResult(token, { ...result, reason });
      localStorage.removeItem(store);
      localStorage.removeItem(dirtyKey);
      localStorage.removeItem(`m4-pending-${attempt.attempt_id}`);
      clearSession();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      nav(`/test/${token}/submitted`, { replace: true });
    } catch (e) {
      setSubmitState({ busy: false, error: errorText(e, 'Couldn’t submit the test. Your answers are safe – please try again.') });
    }
  }, [attempt.attempt_id, dirtyKey, flushAnswers, nav, store, token, stopProctoring]);

  // 3rd strike from the backend: freeze (default) or terminate (Admin setting)
  const act = proctor.action?.action;
  useEffect(() => {
    if (act === 'freeze' || act === 'terminate') {
      setEnded(act === 'terminate' || attempt.after_third === 'terminate' ? 'terminate' : 'freeze');
      setConfirm(false);
    }
  }, [act, attempt.after_third]);

  const reshare = () => proctor.excuse(async () => {
    try {
      const sNew = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'monitor' } });
      const surface = sNew.getVideoTracks()[0]?.getSettings?.().displaySurface;
      if (surface && surface !== 'monitor') { sNew.getTracks().forEach((t) => t.stop()); return; }
      testSession.screen = sNew; setScreen(sNew); setScreenOn(true);
      if (fsSupported() && !document.fullscreenElement) await document.documentElement.requestFullscreen().catch(() => {});
    } catch { /* stays on the overlay */ }
  });

  const backToFull = () => proctor.excuse(() => document.documentElement.requestFullscreen().catch(() => {}));

  const restartCamera = () => proctor.excuse(async () => {
    try {
      const sNew = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: { echoCancellation: true } });
      testSession.cam?.getTracks().forEach((t) => t.stop());
      testSession.cam = sNew; setCam(sNew); setCamOn(true);
    } catch { /* stays on the overlay */ }
  });

  const q = qs[i];
  const a = answers[q.id] || {};
  const answeredCount = Object.values(answers).filter((x) => x.option != null).length;
  const markedCount = Object.values(answers).filter((x) => x.marked).length;
  const blocker = ended ? null : !camOn ? 'camera' : !screenOn ? 'screen' : !fullOn ? 'full' : null;

  return (
    <div className="flex flex-col gap-4">
      {/* status bar */}
      <div className="sticky top-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white/95 px-4 py-3 sm:-mx-8 sm:px-8">
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          {[['camera-video', 'Camera', camOn], ['mic', 'Mic', camOn], ['display', 'Screen', screenOn]].map(([ic, l, ok]) => (
            <span key={l} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 ${ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}><Icon name={ic} />{l}</span>
          ))}
          {proctor.faceCheck === 'off' && <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-slate-600" title="Face check could not load in this browser"><Icon name="info-circle" />Face check off</span>}
        </div>
        <Timer seconds={attempt.duration_sec} paused={!!ended} warnAt={300} onEnd={() => { setEnded('time'); submit('time'); }} />
      </div>

      {proctor.action && (act === 'warn' || act === 'final') && (
        <WarningBanner action={act} count={proctor.action.count} what={violationLabel(proctor.action.type)} at={mmss(proctor.action.atSec)} onClose={proctor.clearAction} />
      )}
      {unsent > 0 && <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800"><Icon name="wifi-off" className="mr-2" />Connection is weak. {unsent} answer{unsent > 1 ? 's are' : ' is'} kept on this device and will be sent when it’s back.</div>}

      <div className="flex flex-wrap items-start gap-5">
        <section className="card min-w-0 flex-[3_1_480px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold tracking-wide text-brand-600">QUESTION {i + 1} OF {qs.length} · {q.level.toUpperCase()}</div>
            <div className="text-xs text-muted">{q.topic} · {q.marks} mark{q.marks > 1 ? 's' : ''}</div>
          </div>
          <h2 className="mt-3 text-lg font-bold leading-relaxed">{q.text}</h2>
          <div className="mt-5 flex flex-col gap-2.5" role="radiogroup" aria-label="Answers">
            {q.options.map((opt, k) => {
              const on = a.option === k;
              return (
                <button key={k} role="radio" aria-checked={on} onClick={() => persist(q.id, { option: k })}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] transition ${on ? 'border-2 border-brand-600 bg-brand-50' : 'border-line bg-white hover:border-brand-200'}`}>
                  <span className={`flex h-8 w-8 flex-none items-center justify-center rounded-full text-sm font-extrabold ${on ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{'ABCD'[k]}</span>{opt}
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex flex-wrap justify-between gap-2.5">
            <button className="btn-ghost" onClick={() => go(i - 1)} disabled={i === 0}><Icon name="arrow-left" />Previous</button>
            <div className="flex flex-wrap gap-2.5">
              <button className={a.marked ? 'btn border border-amber-200 bg-amber-50 text-amber-800' : 'btn border border-brand-200 bg-brand-50 text-brand-700'} onClick={() => persist(q.id, { marked: !a.marked })}><Icon name={a.marked ? 'bookmark-fill' : 'bookmark'} />{a.marked ? 'Marked' : 'Mark for review'}</button>
              <button className="btn-primary" onClick={() => (i < qs.length - 1 ? go(i + 1) : setConfirm(true))}><Icon name="arrow-right" />{i < qs.length - 1 ? 'Save & next' : 'Finish'}</button>
            </div>
          </div>
        </section>

        <aside className="flex min-w-0 flex-[1_1_260px] flex-col gap-4">
          <div className="card p-3">
            <video ref={video} autoPlay muted playsInline className="aspect-video w-full -scale-x-100 rounded-lg bg-slate-900 object-cover" aria-label="Your camera" />
          </div>
          <QuestionPalette questions={qs} answers={answers} current={i} visited={visited} onPick={go} answered={answeredCount} marked={markedCount}
            footer={<button className="btn-danger mt-4 h-12 w-full" onClick={() => setConfirm(true)}>Submit test</button>} />
        </aside>
      </div>

      {confirm && !ended && (
        <Modal title="Submit the test?" onClose={() => !submitState.busy && setConfirm(false)}
          footer={<><button className="btn-ghost" disabled={submitState.busy} onClick={() => setConfirm(false)}>Keep going</button><button className="btn-primary" disabled={submitState.busy} onClick={() => submit('submitted')}>{submitState.busy ? 'Submitting…' : submitState.error ? 'Try again' : 'Submit test'}</button></>}>
          <p className="text-sm">You answered <b>{answeredCount} of {qs.length}</b> questions{markedCount ? <> and marked <b>{markedCount}</b> for review</> : null}.</p>
          {qs.length - answeredCount > 0 && <p className="mt-2 text-sm text-amber-700">{qs.length - answeredCount} questions are not answered. You can’t change answers after you submit.</p>}
          {submitState.error && <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">{submitState.error}</p>}
        </Modal>
      )}

      {blocker && (
        <Overlay icon={blocker === 'camera' ? 'camera-video-off' : blocker === 'screen' ? 'display' : 'fullscreen'}
          title={blocker === 'camera' ? 'Camera or microphone stopped' : blocker === 'screen' ? 'Screen sharing stopped' : 'You left full screen'}
          text={blocker === 'camera' ? 'The test needs your camera and microphone. Turn them on again to continue.'
            : blocker === 'screen' ? 'The test needs your entire screen shared. Share it again to continue. This was recorded as a rule break.'
              : 'The test runs in full screen. Go back to full screen to continue. This was recorded as a rule break.'}
          button={blocker === 'camera' ? 'Turn camera on' : blocker === 'screen' ? 'Share screen again' : 'Back to full screen'}
          onClick={blocker === 'camera' ? restartCamera : blocker === 'screen' ? reshare : backToFull} tone="red" />
      )}

      {ended && (
        <Overlay icon={ended === 'time' ? 'clock' : 'pause-circle'} tone="amber"
          title={ended === 'freeze' ? 'Your test is paused for review' : ended === 'terminate' ? 'Your test has ended' : 'Time is up'}
          text={ended === 'freeze' ? 'This was the third rule break. A recruiter will review the recording before any decision. Eye movement alone never rejects you.'
            : ended === 'terminate' ? 'This was the third rule break, so the test has ended. A recruiter will look at the recording before any decision.'
              : 'Your answers are being submitted.'}
          button={submitState.busy ? 'Submitting…' : submitState.error ? 'Try again' : 'OK'} disabled={submitState.busy}
          error={submitState.error} onClick={() => submit(ended)} />
      )}
    </div>
  );
}

function Overlay({ icon, title, text, button, onClick, tone, error, disabled }) {
  const c = tone === 'red' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-6" role="alertdialog" aria-modal="true" aria-label={title}>
      <div className="max-w-md rounded-2xl bg-white p-6 text-center rise">
        <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl ${c}`}><Icon name={icon} /></span>
        <h2 className="mt-3 text-lg font-extrabold">{title}</h2>
        <p className="sub mt-1">{text}</p>
        {error && <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">{error}</p>}
        <button className="btn-primary mt-4" disabled={disabled} onClick={onClick}>{button}</button>
      </div>
    </div>
  );
}

// Answers returned by the server when a test is resumed: { [qid]: { option, marked, time_spent_sec } }
function normalise(list) {
  if (!list) return {};
  return Object.fromEntries(Object.entries(list).map(([k, v]) => [k, { option: v.option ?? null, marked: !!v.marked, time_spent_sec: v.time_spent_sec ?? 0 }]));
}
