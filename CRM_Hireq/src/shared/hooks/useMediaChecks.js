// Shared media permission logic (camera, microphone, full screen share).
// Used by the aptitude pre-check (M4) and reused by the AI interview room (M5).
import { useCallback, useEffect, useRef, useState } from 'react';

const initial = { camera: 'idle', mic: 'idle', screen: 'idle' }; // idle | asking | ready | blocked | wrong

export default function useMediaChecks() {
  const [status, setStatus] = useState(initial);
  const [message, setMessage] = useState({});
  const [level, setLevel] = useState(0);
  const camStream = useRef(null);
  const screenStream = useRef(null);
  const audioCtx = useRef(null);
  const raf = useRef(0);

  const set = (k, v, msg = '') => { setStatus((s) => ({ ...s, [k]: v })); setMessage((m) => ({ ...m, [k]: msg })); };

  const askCameraMic = useCallback(async () => {
    set('camera', 'asking'); set('mic', 'asking');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: { echoCancellation: true } });
      camStream.current = s;
      set('camera', 'ready', s.getVideoTracks()[0]?.label || 'Camera on');
      set('mic', 'ready', s.getAudioTracks()[0]?.label || 'Microphone on');
      // microphone level meter
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx.current = new Ctx();
      const an = audioCtx.current.createAnalyser();
      an.fftSize = 512;
      audioCtx.current.createMediaStreamSource(s).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const loop = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
        setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
        raf.current = requestAnimationFrame(loop);
      };
      loop();
      return s;
    } catch (e) {
      const blocked = e?.name === 'NotAllowedError';
      const msg = blocked ? 'Access was blocked. Click the camera icon in the address bar and allow it.' : 'No camera or microphone found. Connect one and try again.';
      set('camera', 'blocked', msg); set('mic', 'blocked', msg);
      return null;
    }
  }, []);

  const askScreen = useCallback(async () => {
    set('screen', 'asking');
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'monitor' }, audio: false });
      const track = s.getVideoTracks()[0];
      const surface = track.getSettings?.().displaySurface;
      if (surface && surface !== 'monitor') {
        s.getTracks().forEach((t) => t.stop());
        set('screen', 'wrong', 'Please share your entire screen, not a window or tab.');
        return null;
      }
      screenStream.current = s;
      track.addEventListener('ended', () => set('screen', 'idle', 'Screen sharing stopped. Share it again to continue.'));
      try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch { /* user can press F11 */ }
      set('screen', 'ready', 'Entire screen shared · full-screen mode on');
      return s;
    } catch {
      set('screen', 'blocked', 'Screen sharing was cancelled. It is required for this test.');
      return null;
    }
  }, []);

  // Stop only the microphone meter (the streams carry on, e.g. into the test page).
  const stopMeter = useCallback(() => {
    cancelAnimationFrame(raf.current);
    audioCtx.current?.close?.().catch(() => {});
    audioCtx.current = null;
  }, []);

  const stopAll = useCallback(() => {
    stopMeter();
    camStream.current?.getTracks().forEach((t) => t.stop());
    screenStream.current?.getTracks().forEach((t) => t.stop());
  }, [stopMeter]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const allReady = status.camera === 'ready' && status.mic === 'ready' && status.screen === 'ready';
  return { status, message, level, allReady, askCameraMic, askScreen, stopAll, stopMeter, camStream, screenStream };
}
