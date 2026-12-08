// Shared "device checks" list: camera, microphone, screen share, each must be green.
// `items` picks the rows: the aptitude test needs all three, the AI interview only camera and microphone.
import { Icon, Badge } from './ui';

const ROW = {
  camera: { icon: 'camera-video', title: 'Camera', ok: 'Your face is clearly visible' },
  mic: { icon: 'mic', title: 'Microphone', ok: 'Sound level OK' },
  screen: { icon: 'display', title: 'Screen share', ok: 'Entire screen shared · full-screen mode on' },
};

export default function MediaPermission({ media, items = ['camera', 'mic', 'screen'] }) {
  const { status, message, level, askCameraMic, askScreen } = media;
  const badge = (s) => (s === 'ready' ? <Badge kind="ok">Ready</Badge> : s === 'asking' ? <Badge kind="mut">Waiting…</Badge>
    : s === 'blocked' || s === 'wrong' ? <Badge kind="err">Not allowed</Badge> : <Badge kind="warn">Needed</Badge>);
  return (
    <div className="flex flex-col gap-2.5">
      {items.map((k) => {
        const s = status[k];
        const ask = k === 'screen' ? askScreen : askCameraMic;
        return (
          <div key={k} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white px-3.5 py-3">
            <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-full ${s === 'ready' ? 'bg-green-100 text-green-700' : 'bg-brand-50 text-brand-600'}`}>
              <Icon name={s === 'ready' ? 'check-lg' : ROW[k].icon} />
            </span>
            <div className="min-w-0 flex-1 basis-48">
              <div className="text-sm font-bold">{ROW[k].title}</div>
              <div className={`text-xs ${s === 'blocked' || s === 'wrong' ? 'text-red-700 font-semibold' : 'text-muted'}`}>
                {s === 'ready' ? (message[k] && k !== 'screen' ? `${message[k]} · ${ROW[k].ok}` : ROW[k].ok) : message[k] || 'Not checked yet'}
              </div>
              {k === 'mic' && s === 'ready' && (
                <div className="mt-1.5 h-1.5 w-40 overflow-hidden rounded-full bg-slate-100" aria-label="Microphone level">
                  <div className="h-full rounded-full bg-green-500 transition-[width]" style={{ width: `${Math.round(level * 100)}%` }} />
                </div>
              )}
            </div>
            {s === 'ready' ? badge(s) : (
              <button className="btn-ghost h-9" onClick={ask} disabled={s === 'asking'}>
                {s === 'blocked' || s === 'wrong' ? 'Try again' : k === 'screen' ? 'Share screen' : 'Allow'}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
