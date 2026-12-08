// Evidence for each violation: a screenshot at the moment it happens and a 10-second clip
// recorded from the camera + microphone straight after it (rule 6.2 "Evidence").
export function takeScreenshot(video) {
  return new Promise((resolve) => {
    if (!video || !video.videoWidth) return resolve(null);
    const c = document.createElement('canvas');
    c.width = video.videoWidth; c.height = video.videoHeight;
    c.getContext('2d').drawImage(video, 0, 0);
    c.toBlob((b) => resolve(b), 'image/jpeg', 0.8);
  });
}

export function recordClip(stream, seconds = 10) {
  return new Promise((resolve) => {
    if (!stream || typeof MediaRecorder === 'undefined') return resolve(null);
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    let rec;
    try { rec = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 600000 } : undefined); } catch { return resolve(null); }
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => resolve(chunks.length ? new Blob(chunks, { type: 'video/webm' }) : null);
    rec.start(1000);
    setTimeout(() => rec.state !== 'inactive' && rec.stop(), seconds * 1000);
  });
}
