// The AI interviewer's voice and the live captions in the browser.
//  · speak(): reads the question aloud (browser voice in development; in production the AI service
//    returns Gemini / Azure Speech audio). Captions always show the text, so a candidate who can't hear still follows.
//  · listen(): live captions of the candidate's answer with the browser's speech recognition, where the
//    browser has it. The real transcript is made on the server from the recording (speech_to_text).
import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const canListen = !!Recognition;
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

export default function useSpeech() {
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const rec = useRef(null);
  const finalText = useRef('');
  const speakTimer = useRef(0);
  const speakId = useRef(0); // only the latest read-out may call its onEnd

  const stopSpeaking = useCallback(() => {
    speakId.current += 1;
    clearTimeout(speakTimer.current);
    if (canSpeak) window.speechSynthesis.cancel();
  }, []);

  // Calls onEnd once, when the voice finishes – or after the reading time if the browser has no voice.
  const speak = useCallback((text, { muted = false, onEnd } = {}) => {
    stopSpeaking();
    const id = speakId.current;
    let done = false;
    const finish = () => { if (!done && id === speakId.current) { done = true; clearTimeout(speakTimer.current); onEnd?.(); } };
    const words = text.split(/\s+/).length;
    speakTimer.current = setTimeout(finish, muted || !canSpeak ? 900 + words * 120 : 1500 + words * 420);
    if (muted || !canSpeak) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN'; u.rate = 1;
    u.onend = finish; u.onerror = finish;
    window.speechSynthesis.speak(u);
  }, [stopSpeaking]);

  const listen = useCallback(() => {
    finalText.current = ''; setInterim('');
    if (!Recognition) return false;
    try {
      const r = new Recognition();
      r.lang = 'en-IN'; r.continuous = true; r.interimResults = true;
      r.onresult = (e) => {
        let live = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) finalText.current += `${e.results[i][0].transcript} `;
          else live += e.results[i][0].transcript;
        }
        setInterim(`${finalText.current}${live}`.trim());
      };
      r.onend = () => { if (rec.current === r) { try { r.start(); } catch { /* stopped on purpose */ } } }; // keep listening through pauses
      r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { rec.current = null; setListening(false); } };
      rec.current = r;
      r.start();
      setListening(true);
      return true;
    } catch { setListening(false); return false; }
  }, []);

  // Returns what was heard (final + the last interim words).
  const stopListening = useCallback(() => {
    const r = rec.current; rec.current = null;
    try { r?.stop(); } catch { /* already stopped */ }
    setListening(false);
    const text = (interim || finalText.current).trim();
    return text;
  }, [interim]);

  useEffect(() => () => { stopSpeaking(); const r = rec.current; rec.current = null; try { r?.stop(); } catch { /* ignore */ } }, [stopSpeaking]);

  return { speak, stopSpeaking, listen, stopListening, interim, listening };
}
