// The AI interview room (Round 1). The AI reads each question aloud and shows it as a caption; the
// candidate answers out loud (live captions) or types. Weak answers get a follow-up. Camera and
// microphone are recorded in parts from the moment the room opens – only after "I agree" (rule 6.3).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { m5 } from '../../../api/m5Api';
import { errorText } from '../../../api/client';
import Timer from '../../../shared/components/Timer';
import { Card, Icon } from '../../../shared/components/ui';
import useSpeech, { canListen } from '../hooks/useSpeech';
import useRecorder from '../hooks/useRecorder';
import { clearInterviewSession, interviewSession, saveInterviewResult } from '../session';

export default function InterviewRoom() {
  const { token } = useParams();
  const s = interviewSession;
  // A refresh loses the camera stream: go back through the checks, which resume the same session.
  if (!s.session || s.token !== token || !s.cam) return <Navigate to={`/interview/${token}/consent`} replace />;
  return <Room token={token} />;
}

function Room({ token }) {
  const nav = useNavigate();
  const start = interviewSession.session;
  const [stream, setStream] = useState(interviewSession.cam);
  const [question, setQuestion] = useState(start.question);
  const [progress, setProgress] = useState(start.progress);
  const [phase, setPhase] = useState('speaking'); // speaking | answering | sending | finishing
  const [typing, setTyping] = useState(!canListen);
  const [typed, setTyped] = useState('');
  const [muted, setMuted] = useState(false);
  const [err, setErr] = useState('');
  const [lost, setLost] = useState(false);
  const [warn, setWarn] = useState(false);
  const [finishFailed, setFinishFailed] = useState(false);
  const [pending, setPending] = useState(null); // answer waiting to be sent again after an error
  const answerFrom = useRef(0);
  const finishing = useRef(false);
  const video = useRef(null);
  const speech = useSpeech();
  const recorder = useRecorder({ stream, sessionId: start.session_id, startIndex: start.next_chunk, elapsedAtStart: start.elapsed_sec });
  const { speak, stopSpeaking, listen, stopListening } = speech;

  useEffect(() => { if (video.current) video.current.srcObject = stream; }, [stream]);

  // Camera or microphone switched off / unplugged during the interview
  useEffect(() => {
    const tracks = stream.getTracks();
    const h = () => setLost(true);
    tracks.forEach((t) => t.addEventListener('ended', h));
    return () => tracks.forEach((t) => t.removeEventListener('ended', h));
  }, [stream]);

  // Leaving the page by mistake
  useEffect(() => {
    const h = (e) => { if (!finishing.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  const beginAnswer = useCallback(() => {
    answerFrom.current = recorder.elapsed();
    setPhase('answering');
    if (!typing) listen();
  }, [recorder, typing, listen]);

  // Read each new question aloud, then open the answer
  useEffect(() => {
    if (!question) return;
    setPhase('speaking');
    speak(question.text, { muted, onEnd: beginAnswer });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setPhase('finishing'); setErr(''); setFinishFailed(false);
    stopSpeaking(); stopListening();
    await recorder.stop();
    try {
      const r = await m5.finishInterview(start.session_id);
      saveInterviewResult(token, r);
      clearInterviewSession();
      nav(`/interview/${token}/done`, { replace: true });
    } catch (e) {
      finishing.current = false;
      setErr(errorText(e, 'Couldn’t save the end of your interview. Check your connection and try again.'));
      setFinishFailed(true);
    }
  }, [recorder, start.session_id, token, nav, stopSpeaking, stopListening]);

  const send = async () => {
    let body = pending;
    if (!body) {
      const heard = typing ? typed.trim() : stopListening();
      body = { question_id: question.id, transcript: heard, from_sec: answerFrom.current, to_sec: recorder.elapsed(), typed: typing };
      setPending(body);
    }
    setPhase('sending'); setErr('');
    try {
      const r = await m5.sendAnswer(start.session_id, body);
      setPending(null); setTyped('');
      setProgress(r.progress);
      if (r.done) { finish(); return; }
      setQuestion(r.question);
    } catch (e) {
      setErr(errorText(e, 'Your answer wasn’t sent. Check your connection and send it again.'));
      setPhase('answering');
    }
  };

  const repeat = () => { stopListening(); setPhase('speaking'); speak(question.text, { muted, onEnd: beginAnswer }); };
  const switchTyping = () => {
    if (!typing) { const heard = stopListening(); setTyped((t) => t || heard); }
    else if (phase === 'answering') listen();
    setTyping(!typing);
  };

  const restartCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: { echoCancellation: true } });
      stream.getTracks().forEach((t) => t.stop());
      interviewSession.cam = s;
      setStream(s); setLost(false);
    } catch { setErr('Camera and microphone are still blocked. Allow them in the address bar and try again.'); }
  };

  const busy = phase === 'sending' || phase === 'finishing';
  const answerText = typing ? typed : speech.interim;
  // A spoken answer may be empty ("I don't know" heard as silence); a typed one needs text
  const canSend = phase === 'answering' && !lost && (!!pending || !typing || answerText.trim().length > 0);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h1">AI interview · Round 1</h1>
          <div className="sub mt-1">{interviewSession.invite?.job} · Question {progress.asked + (phase === 'finishing' ? 0 : 1)} of up to {progress.max}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {recorder.state === 'recording' && <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"><span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />Recording</span>}
          {recorder.unsent > 1 && <span className="text-xs font-semibold text-amber-700">Uploading {recorder.unsent} parts…</span>}
          <Timer seconds={start.duration_sec} warnAt={300} onWarn={() => setWarn(true)} onEnd={finish} />
        </div>
      </div>
      {warn && phase !== 'finishing' && <div className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800">5 minutes left. The interview ends on its own when the time is up; your answers so far are saved.</div>}

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[3_1_480px] flex-col gap-5">
          <Card>
            <div className="flex items-start gap-4">
              <span className={`flex h-12 w-12 flex-none items-center justify-center rounded-full bg-brand-600 text-xl text-white ${phase === 'speaking' ? 'ring-4 ring-brand-200' : ''}`}><Icon name="stars" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold tracking-wide text-brand-600">
                  AI INTERVIEWER {phase === 'speaking' && <span className="font-semibold text-muted">· speaking…</span>}
                  {question?.follow_up_of && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Follow-up on Q{question.follow_up_of}</span>}
                </div>
                <p className="mt-1.5 text-lg font-semibold leading-snug" aria-live="polite">{phase === 'finishing' ? 'Thank you. That was the last question – saving your interview…' : question?.text}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-ghost h-10" onClick={repeat} disabled={busy}><Icon name="arrow-counterclockwise" />Repeat question</button>
              <button className="btn-ghost h-10" onClick={() => { setMuted(!muted); if (!muted) stopSpeaking(); if (!muted && phase === 'speaking') beginAnswer(); }} aria-pressed={muted}>
                <Icon name={muted ? 'volume-mute' : 'volume-up'} />{muted ? 'Voice off' : 'Voice on'}</button>
            </div>
          </Card>

          <Card title={typing ? 'Type your answer' : 'Your answer · live captions'} right={canListen && <button className="text-sm font-semibold text-brand-600" onClick={switchTyping} disabled={busy}>{typing ? 'Answer out loud instead' : 'Type instead'}</button>}>
            {typing ? (
              <textarea rows={5} className="input h-auto py-2.5 font-normal" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={phase !== 'answering'}
                aria-label="Your answer" placeholder={phase === 'speaking' ? 'Wait for the question to finish…' : 'Type your answer here. Give an example from your work if you can.'} />
            ) : (
              <div className="min-h-[120px] rounded-xl border border-line bg-page px-4 py-3 text-[15px]" aria-live="polite">
                {phase === 'answering' && !speech.interim && <span className="flex items-center gap-2 text-muted"><Icon name="mic-fill" className="text-red-600" />Listening… start speaking</span>}
                {phase === 'speaking' && <span className="text-muted">Your microphone opens when the question finishes.</span>}
                {speech.interim}
              </div>
            )}
            {err && <div className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" />{err}</div>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-muted">Take your time. Say “I don’t know” if you don’t know – it’s fine to move on.</span>
              {finishFailed
                ? <button className="btn-primary h-12 px-6" onClick={finish}>Try again<Icon name="arrow-repeat" /></button>
                : <button className="btn-primary h-12 px-6" disabled={!canSend || busy} onClick={send}>
                    {phase === 'sending' ? 'Sending…' : phase === 'finishing' ? 'Saving…' : pending ? 'Send again' : 'Done answering'}<Icon name="arrow-right" />
                  </button>}
            </div>
          </Card>
        </div>

        <div className="flex min-w-0 flex-[2_1_300px] flex-col gap-5">
          <Card title="You">
            <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900">
              <video ref={video} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
              {lost && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900/90 px-4 text-center text-sm text-white">
                  <Icon name="camera-video-off" className="text-2xl" />Your camera or microphone stopped. The timer keeps running.
                  <button className="btn-primary" onClick={restartCamera}>Turn them back on</button>
                </div>
              )}
            </div>
          </Card>
          <Card title="Progress">
            <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.min(100, (progress.asked / progress.min) * 100)}%` }} /></div>
            <p className="mt-2 text-sm">{progress.asked} answered · {progress.min}–{progress.max} questions in all</p>
            <p className="mt-1 text-xs text-muted">The AI may ask a follow-up when an answer is short. The interview ends after the last question or when the time is up.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
