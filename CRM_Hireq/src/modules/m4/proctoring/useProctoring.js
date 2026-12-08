// Watches the candidate during the test and reports violations to the backend.
// The backend applies the 3-strike rule and answers with the action to show:
//   warn (1st) → final (2nd) → freeze or terminate (3rd).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { m4 } from '../../../api/m4Api';
import { loadFaceDetector, analyseFrame } from './faceDetector';
import { recordClip, takeScreenshot } from './clipRecorder';

const COOLDOWN_MS = 15000;       // the same violation type is not counted twice within 15 s
const INCIDENT_MS = 5000;        // one tab switch fires blur + leaving full screen together: count it once
const NO_FACE_MS = 3000;         // no face for 3 s
const LOOK_AWAY_MS = 5000;       // looking away for more than 5 s (rule 6.2)
const VOICE_MS = 2500;           // sustained talking / other voices
const VOICE_LEVEL = 0.12;        // RMS level counted as speech
const GRACE_MS = 2000;           // after the candidate re-shares the screen or returns to full screen

// Leaving the test window shows up as several browser events at once; they are one incident.
const FOCUS_TYPES = ['tab_switch', 'left_fullscreen', 'screen_share_stopped'];
// For these the screen recording is better evidence than the camera.
const SCREEN_EVIDENCE = ['tab_switch', 'left_fullscreen', 'copy_paste'];

export default function useProctoring({ attemptId, camStream, screenStream, videoRef, active, startedAt }) {
  const [events, setEvents] = useState([]);      // what the candidate has been warned about
  const [action, setAction] = useState(null);    // latest action from the backend
  const [integrity, setIntegrity] = useState(100);
  const [faceCheck, setFaceCheck] = useState('loading'); // loading | on | off
  const last = useRef({});
  const lastFocus = useRef(0);
  const busy = useRef(false);
  const held = useRef(0);
  const ended = useRef(false);
  const pendingKey = `m4-pending-${attemptId}`;
  const pending = useRef(JSON.parse(localStorage.getItem(pendingKey) || '[]'));
  const live = useRef({ camStream, screenStream, active });
  useLayoutEffect(() => { live.current = { camStream, screenStream, active }; });

  const applyResult = useCallback((type, atSec, res) => {
    setEvents((e) => [...e, { type, atSec, ...res }]);
    setIntegrity(res.integrity);
    setAction({ ...res, type, atSec });
    if (res.action === 'freeze' || res.action === 'terminate') ended.current = true;
  }, []);

  const flushPending = useCallback(async () => {
    while (pending.current.length && !ended.current) {
      const item = pending.current[0];
      try {
        const res = await m4.reportViolation(attemptId, item);
        pending.current.shift();
        applyResult(item.type, item.at_sec, res);
      } catch (e) {
        if (e?.response?.status >= 400 && e.response.status < 500) pending.current.shift(); // rejected for good (e.g. test closed)
        else break;
      }
    }
    localStorage.setItem(pendingKey, JSON.stringify(pending.current));
  }, [attemptId, applyResult, pendingKey]);

  const report = useCallback(async (type, detail = '') => {
    const { active: on, camStream: cam, screenStream: scr } = live.current;
    if (!on || !attemptId || ended.current || held.current > 0) return;
    const now = Date.now();
    if (last.current[type] && now - last.current[type] < COOLDOWN_MS) return;
    if (FOCUS_TYPES.includes(type) && now - lastFocus.current < INCIDENT_MS) return;
    if (busy.current) return; // one at a time, so the count stays correct
    last.current[type] = now;
    if (FOCUS_TYPES.includes(type)) lastFocus.current = now;
    busy.current = true;
    const atSec = Math.round((now - startedAt) / 1000);
    const screenshot = await takeScreenshot(videoRef.current);
    try {
      const res = await m4.reportViolation(attemptId, { type, at_sec: atSec, detail });
      applyResult(type, atSec, res);
      // evidence uploads in the background; the test is not blocked
      const scrLive = scr?.getVideoTracks?.()[0]?.readyState === 'live';
      const source = SCREEN_EVIDENCE.includes(type) && scrLive ? scr : cam;
      recordClip(source, 10).then((clip) => m4.uploadClip(attemptId, res.violation_id, { clip, screenshot }).catch(() => {}));
    } catch (e) {
      if (!e?.response) {
        // offline: keep it and send when the connection is back
        pending.current.push({ type, at_sec: atSec, detail });
        localStorage.setItem(pendingKey, JSON.stringify(pending.current));
      }
    } finally {
      busy.current = false;
    }
  }, [attemptId, startedAt, videoRef, applyResult, pendingKey]);

  // Run something the candidate is asked to do (re-share the screen, return to full screen)
  // without counting the browser events it causes as rule breaks.
  const excuse = useCallback(async (fn) => {
    held.current += 1;
    try { return await fn(); } finally { setTimeout(() => { held.current -= 1; }, GRACE_MS); }
  }, []);

  // Browser events: tab switch, full screen, copy / paste, screen share stopped
  useEffect(() => {
    if (!active) return undefined;
    const onVis = () => document.visibilityState === 'hidden' && report('tab_switch', 'Tab hidden');
    const onBlur = () => report('tab_switch', 'Window lost focus');
    const onFs = () => !document.fullscreenElement && report('left_fullscreen');
    const onCopy = (e) => { e.preventDefault(); report('copy_paste', e.type); };
    const onOnline = () => flushPending();
    const track = screenStream?.getVideoTracks?.()[0];
    const onEnded = () => report('screen_share_stopped');
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFs);
    ['copy', 'paste', 'cut'].forEach((t) => document.addEventListener(t, onCopy));
    window.addEventListener('online', onOnline);
    track?.addEventListener('ended', onEnded);
    flushPending();
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFs);
      ['copy', 'paste', 'cut'].forEach((t) => document.removeEventListener(t, onCopy));
      window.removeEventListener('online', onOnline);
      track?.removeEventListener('ended', onEnded);
    };
  }, [active, report, screenStream, flushPending]);

  // Camera: face count and looking away (MediaPipe), checked twice a second
  useEffect(() => {
    if (!active) return undefined;
    let stop = false; let detector = null;
    let noFaceSince = 0; let awaySince = 0;
    loadFaceDetector().then((d) => { detector = d; if (!stop) setFaceCheck(d ? 'on' : 'off'); });
    const id = setInterval(() => {
      if (stop || !detector) return;
      let r = null;
      try { r = analyseFrame(detector, videoRef.current); } catch { r = null; }
      if (!r) return;
      const t = Date.now();
      if (r.faces === 0) { noFaceSince ||= t; if (t - noFaceSince > NO_FACE_MS) report('no_face'); } else noFaceSince = 0;
      if (r.faces > 1) report('multiple_faces', `${r.faces} faces`);
      if (r.lookingAway) { awaySince ||= t; if (t - awaySince > LOOK_AWAY_MS) report('looking_away'); } else awaySince = 0;
    }, 500);
    return () => { stop = true; clearInterval(id); };
  }, [active, report, videoRef]);

  // Microphone: sustained voice
  useEffect(() => {
    if (!active || !camStream?.getAudioTracks?.().length) return undefined;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const an = ctx.createAnalyser(); an.fftSize = 1024;
    ctx.createMediaStreamSource(camStream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    let since = 0;
    const id = setInterval(() => {
      an.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      const rms = Math.sqrt(sum / buf.length);
      const t = Date.now();
      if (rms > VOICE_LEVEL) { since ||= t; if (t - since > VOICE_MS) { report('other_voice'); since = 0; } } else since = 0;
    }, 200);
    return () => { clearInterval(id); ctx.close().catch(() => {}); };
  }, [active, camStream, report]);

  const clearAction = useCallback(() => setAction(null), []);
  // The test is over (submitted): nothing after this moment is a rule break.
  const stop = useCallback(() => { ended.current = true; }, []);
  return { events, action, integrity, faceCheck, clearAction, report, excuse, stop };
}
