// MediaPipe face detection in the browser (no video leaves the device for this check).
// Loaded only on the test page. If it cannot load, face checks are skipped – never a violation.
let detectorPromise = null;
const WASM = import.meta.env.VITE_MEDIAPIPE_WASM || 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL = import.meta.env.VITE_FACE_MODEL_URL || 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

export function loadFaceDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const { FaceDetector, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(WASM);
      return FaceDetector.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.6,
      });
    })().catch(() => null);
  }
  return detectorPromise;
}

// Returns { faces, lookingAway } for one video frame, or null if detection is unavailable.
export function analyseFrame(detector, video) {
  if (!detector || !video || video.readyState < 2) return null;
  const res = detector.detectForVideo(video, performance.now());
  const faces = res.detections || [];
  let lookingAway = false;
  if (faces.length === 1) {
    // keypoints: 0 right eye, 1 left eye, 2 nose tip. Nose far from the eye midpoint = head turned.
    const k = faces[0].keypoints || [];
    if (k.length >= 3) {
      const eyeMidX = (k[0].x + k[1].x) / 2;
      const eyeDist = Math.abs(k[0].x - k[1].x) || 0.0001;
      lookingAway = Math.abs(k[2].x - eyeMidX) / eyeDist > 0.6;
    }
  }
  return { faces: faces.length, lookingAway };
}
