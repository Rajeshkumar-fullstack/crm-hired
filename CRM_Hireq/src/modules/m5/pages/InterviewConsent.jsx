// Before the AI interview: camera and microphone, face match with the profile photo (section 3A),
// and consent. Nothing is recorded until the candidate clicks "I agree" (rule 6.3).
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { m5 } from '../../../api/m5Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import useMediaChecks from '../../../shared/hooks/useMediaChecks';
import MediaPermission from '../../../shared/components/MediaPermission';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon } from '../../../shared/components/ui';
import { takeScreenshot } from '../../m4/proctoring/clipRecorder';
import { canListen } from '../hooks/useSpeech';
import { interviewSession } from '../session';

export default function InterviewConsent() {
  const { token } = useParams();
  const nav = useNavigate();
  const invite = useLoad(() => m5.getInvite(token), [token], () => false);
  const media = useMediaChecks();
  const video = useRef(null);
  const handedOver = useRef(false);
  const [face, setFace] = useState({ state: 'idle', score: null, msg: '' });
  const [consent, setConsent] = useState(false);
  const [starting, setStarting] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (media.status.camera === 'ready' && video.current && media.camStream.current) video.current.srcObject = media.camStream.current;
  }, [media.status.camera, media.camStream]);
  const { stopAll, stopMeter } = media;
  useEffect(() => () => { if (handedOver.current) stopMeter(); else stopAll(); }, [stopAll, stopMeter]);

  const checkFace = async () => {
    setFace({ state: 'checking' });
    const v = video.current;
    if (v && !v.videoWidth) await new Promise((r) => { const t = setTimeout(r, 3000); v.addEventListener('loadeddata', () => { clearTimeout(t); r(); }, { once: true }); });
    const shot = await takeScreenshot(v);
    if (!shot) { setFace({ state: 'fail', msg: 'Turn on your camera first.' }); return; }
    try {
      const r = await m5.faceMatch(token, shot);
      setFace(r.match ? { state: 'ok', score: r.score } : { state: 'fail', msg: 'Your face did not match your profile photo. Sit in good light, face the camera and try again.' });
    } catch (e) { setFace({ state: 'fail', msg: errorText(e) }); }
  };

  const green = [media.status.camera, media.status.mic].filter((s) => s === 'ready').length + (face.state === 'ok' ? 1 : 0);
  const ready = green === 3 && consent;

  const start = async () => {
    setStarting(true); setErr('');
    try {
      const session = await m5.startInterview(token, { consent: true, face_score: face.score });
      Object.assign(interviewSession, { token, cam: media.camStream.current, session, invite: invite.data });
      handedOver.current = true;
      nav(`/interview/${token}/live`);
    } catch (e) { setErr(errorText(e, 'Couldn’t start the interview. Please try again.')); setStarting(false); }
  };

  if (invite.state !== 'data') return <StateView kind={invite.state} heading="This interview link can’t be opened" sub={invite.error} onRetry={invite.reload} />;
  const inv = invite.data;
  if (!['booked', 'in_progress'].includes(inv.status)) return <Navigate to={`/interview/${token}`} replace />;
  if (!inv.can_join) {
    return <StateView kind="empty" heading="Your interview room isn’t open yet" sub={`It opens ${inv.join_opens_min_before} minutes before your time.`} />;
  }

  return (
    <>
      <div>
        <h1 className="h1">AI interview · Round 1 · {inv.job}</h1>
        <div className="sub mt-1">About {inv.duration_min} minutes · {inv.questions} questions · voice and video{inv.status === 'in_progress' ? ' · you will continue where you stopped' : ''}</div>
      </div>
      <div className="flex flex-wrap items-start gap-5">
        <Card className="min-w-0 flex-[1_1_320px]" title="Before you begin">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900">
            <video ref={video} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
            {media.status.camera !== 'ready' && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-slate-300"><Icon name="camera-video-off" className="text-2xl" />Camera is off</div>}
          </div>
          {face.state === 'ok' && <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-green-700"><Icon name="check-circle" />Face matches your profile photo · {face.score}%</div>}
          {!canListen && <div className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">This browser can’t show live captions of your voice. You can still answer out loud (it is recorded), or type your answers. Chrome or Edge works best.</div>}
        </Card>

        <div className="flex min-w-0 flex-[2_1_420px] flex-col gap-5">
          <Card title="Device checks" right={<span className="text-xs text-muted">both must be green</span>}>
            <MediaPermission media={media} items={['camera', 'mic']} />
          </Card>
          <Card title="Identity">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3.5 py-3">
              <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-full ${face.state === 'ok' ? 'bg-green-100 text-green-700' : 'bg-brand-50 text-brand-600'}`}><Icon name={face.state === 'ok' ? 'check-lg' : 'person-bounding-box'} /></span>
              <div className="min-w-0 flex-1 basis-48">
                <div className="text-sm font-bold">Face match with your profile photo</div>
                <div className={`text-xs ${face.state === 'fail' ? 'font-semibold text-red-700' : 'text-muted'}`}>{face.state === 'ok' ? `Profile photo matched to your live face · ${face.score}%` : face.msg || 'We compare your live face with your profile photo.'}</div>
              </div>
              {face.state === 'ok' ? <Badge kind="ok">Ready</Badge> : (
                <button className="btn-ghost h-9" onClick={checkFace} disabled={media.status.camera !== 'ready' || face.state === 'checking'}>{face.state === 'checking' ? 'Checking…' : face.state === 'fail' ? 'Try again' : 'Check my face'}</button>
              )}
            </div>
          </Card>
          <Card title="Recording consent">
            <ul className="mb-3 flex flex-col gap-1.5 text-sm text-slate-700">
              <li>• Your camera, microphone and answers are recorded, and a transcript is made from the recording.</li>
              <li>• The AI scores your answers on the job only – never your gender, religion, caste, age, photo or marital status.</li>
              <li>• A recruiter can watch the recording; every view is logged. Recordings are deleted after {inv.retention_days} days; scores are kept.</li>
            </ul>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 flex-none accent-brand-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>I agree to be recorded for this interview and to the use of my answers for this job (DPDP Act 2023).</span>
            </label>
          </Card>
          {err && <div className="flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" />{err}</div>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link className="text-sm font-semibold text-muted hover:text-brand-600" to={`/interview/${token}`}><Icon name="arrow-left" /> Back</Link>
            <span className="text-sm font-semibold text-muted">{green} of 3 checks green{consent ? ' · consent given' : ''}</span>
            <button className="btn-primary h-12 px-6" disabled={!ready || starting} onClick={start}>{starting ? 'Starting…' : 'I agree · start interview'}<Icon name="arrow-right" /></button>
          </div>
        </div>
      </div>
    </>
  );
}
