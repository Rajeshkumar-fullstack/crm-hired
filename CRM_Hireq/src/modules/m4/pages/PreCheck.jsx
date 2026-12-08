// "Before you begin": camera, microphone and screen share must be green, the live face must
// match the ID photo, and the candidate accepts the rules and recording consent (rule 6.2).
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { m4 } from '../../../api/m4Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import useMediaChecks from '../../../shared/hooks/useMediaChecks';
import MediaPermission from '../../../shared/components/MediaPermission';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon } from '../../../shared/components/ui';
import { takeScreenshot } from '../proctoring/clipRecorder';
import { testSession } from '../session';

const canShareScreen = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

export default function PreCheck() {
  const { token } = useParams();
  const nav = useNavigate();
  const invite = useLoad(() => m4.getInvite(token), [token], () => false);
  const media = useMediaChecks();
  const video = useRef(null);
  const [face, setFace] = useState({ state: 'idle', score: null, msg: '' }); // idle | checking | ok | fail
  const [consent, setConsent] = useState(false);
  const [starting, setStarting] = useState(false);
  const [err, setErr] = useState('');

  const handedOver = useRef(false);

  useEffect(() => {
    if (media.status.camera === 'ready' && video.current && media.camStream.current) video.current.srcObject = media.camStream.current;
  }, [media.status.camera, media.camStream]);

  // Leaving the page without starting the test turns the camera, microphone and screen share off.
  const { stopAll, stopMeter } = media;
  useEffect(() => () => { if (handedOver.current) stopMeter(); else stopAll(); }, [stopAll, stopMeter]);

  const checkFace = async () => {
    setFace({ state: 'checking' });
    // The camera can be "on" a moment before the first picture arrives – wait for it (up to 3 s).
    const v = video.current;
    if (v && !v.videoWidth) {
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 3000);
        v.addEventListener('loadeddata', () => { clearTimeout(t); resolve(); }, { once: true });
      });
    }
    const shot = await takeScreenshot(v);
    if (!shot) { setFace({ state: 'fail', msg: 'Turn on your camera first.' }); return; }
    try {
      const r = await m4.faceMatch(token, shot);
      setFace(r.match ? { state: 'ok', score: r.score } : { state: 'fail', msg: 'Your face did not match the ID photo. Sit in good light, face the camera and try again.' });
    } catch (e) { setFace({ state: 'fail', msg: errorText(e) }); }
  };

  const green = [media.status.camera, media.status.mic, media.status.screen].filter((s) => s === 'ready').length + (face.state === 'ok' ? 1 : 0);
  const ready = green === 4 && consent;

  const start = async () => {
    setStarting(true); setErr('');
    // Full screen must be asked for inside the click, before any network call.
    if (document.fullscreenEnabled && !document.fullscreenElement) await document.documentElement.requestFullscreen().catch(() => {});
    try {
      const attempt = await m4.startAttempt(token, { consent: true, face_score: face.score });
      Object.assign(testSession, { token, cam: media.camStream.current, screen: media.screenStream.current, attempt, invite: invite.data });
      handedOver.current = true;
      nav(`/test/${token}/live`);
    } catch (e) { setErr(errorText(e, 'Couldn’t start the test. Please try again.')); setStarting(false); }
  };

  if (invite.state !== 'data') {
    return <StateView kind={invite.state} heading="This test link can’t be opened" sub={invite.error} onRetry={invite.reload} />; // 404 invalid · 409 already taken · 410 expired
  }
  const inv = invite.data;
  const until = new Date(inv.valid_until).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  return (
    <>
      <div>
        <h1 className="h1">Aptitude test · {inv.job}</h1>
        <div className="sub mt-1">{inv.duration_min} minutes · {inv.questions} questions · link valid until {until}</div>
      </div>

      {!canShareScreen && (
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          <Icon name="laptop" className="mt-0.5" />This test needs screen sharing, which phones don’t support. Please open the same link on a laptop or desktop with Chrome or Edge.
        </div>
      )}

      <div className="flex flex-wrap items-start gap-5">
        <Card className="min-w-0 flex-[1_1_320px]" title="Before you begin">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900">
            <video ref={video} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
            {media.status.camera !== 'ready' && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-slate-300"><Icon name="camera-video-off" className="text-2xl" />Camera is off</div>}
          </div>
          {face.state === 'ok' && <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-green-700"><Icon name="check-circle" />Face matches your ID photo · {face.score}%</div>}
        </Card>

        <div className="flex min-w-0 flex-[2_1_420px] flex-col gap-5">
          <Card title="Device checks" right={<span className="text-xs text-muted">all three must be green</span>}>
            <MediaPermission media={media} />
          </Card>
          <Card title="Identity">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3.5 py-3">
              <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-full ${face.state === 'ok' ? 'bg-green-100 text-green-700' : 'bg-brand-50 text-brand-600'}`}><Icon name={face.state === 'ok' ? 'check-lg' : 'person-bounding-box'} /></span>
              <div className="min-w-0 flex-1 basis-48">
                <div className="text-sm font-bold">Face match with ID photo</div>
                <div className={`text-xs ${face.state === 'fail' ? 'font-semibold text-red-700' : 'text-muted'}`}>
                  {face.state === 'ok' ? `ID photo matched to your live face · ${face.score}%` : face.msg || 'We compare your live face with the ID photo you uploaded.'}
                </div>
              </div>
              {face.state === 'ok' ? <Badge kind="ok">Ready</Badge> : (
                <button className="btn-ghost h-9" onClick={checkFace} disabled={media.status.camera !== 'ready' || face.state === 'checking'}>{face.state === 'checking' ? 'Checking…' : face.state === 'fail' ? 'Try again' : 'Check my face'}</button>
              )}
            </div>
          </Card>
          <div className="flex items-start gap-2.5 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900">
            <Icon name="shield-check" className="mt-0.5 text-brand-600" />
            <span><b>3-strike rule:</b> a warning, then a final warning, then the test pauses for recruiter review. Looking away alone never rejects you.</span>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-5 w-5 flex-none accent-brand-600" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I accept the test rules and agree to camera, microphone and screen recording for this test (DPDP Act 2023). Recordings are deleted after {inv.retention_days} days.</span>
          </label>
          {err && <div className="flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" />{err}</div>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-muted">{green} of 4 checks green{consent ? ' · consent given' : ''}</span>
            <button className="btn-primary h-12 px-6" disabled={!ready || starting} onClick={start}>{starting ? 'Starting…' : 'Start test'}<Icon name="arrow-right" /></button>
          </div>
        </div>
      </div>
    </>
  );
}
