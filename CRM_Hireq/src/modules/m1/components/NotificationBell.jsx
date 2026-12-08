// Notifications bell (M1): in-app updates for the signed-in role, newest first.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { home } from '../../../api/coreApi';
import { Icon } from '../../../shared/components/ui';
import { ago } from '../../../shared/utils/when';

export const NOTE_ICON = { ai: ['stars', 'bg-brand-50 text-brand-600'], flag: ['exclamation-triangle', 'bg-red-50 text-red-700'], ok: ['check-lg', 'bg-green-50 text-green-700'],
  offer: ['currency-rupee', 'bg-green-50 text-green-700'], clock: ['hourglass-split', 'bg-amber-50 text-amber-700'], r1: ['camera-video', 'bg-brand-50 text-brand-600'],
  up: ['upload', 'bg-brand-50 text-brand-600'], job: ['briefcase', 'bg-brand-50 text-brand-600'], code: ['code-slash', 'bg-brand-50 text-brand-600'] };

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState([]);
  const ref = useRef(null);
  const nav = useNavigate();
  const load = () => home.notifications().then(setList).catch(() => {});
  useEffect(() => { load(); const id = setInterval(load, 60000); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (!open) return undefined;
    load();
    const h = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, [open]);
  const unread = list.filter((n) => !n.read).length;
  const openOne = async (n) => { setOpen(false); if (!n.read) await home.markRead({ ids: [n.id] }).catch(() => {}); load(); nav(n.link); };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative flex h-10 w-10 items-center justify-center rounded-ctl border border-line bg-white hover:bg-brand-50" aria-label={`Notifications, ${unread} unread`} aria-expanded={open}>
        <Icon name="bell" />
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-20 z-30 rounded-xl border border-line bg-white shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <b>Notifications</b>
            <button className="text-sm font-semibold text-brand-600 disabled:text-muted" disabled={!unread} onClick={async () => { await home.markRead({ all: true }); load(); }}>Mark all read</button>
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {list.slice(0, 8).map((n) => <NoteRow key={n.id} n={n} onClick={() => openOne(n)} />)}
            {!list.length && <li className="px-4 py-6 text-center text-sm text-muted">No notifications yet</li>}
          </ul>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-3 text-center text-sm font-bold text-brand-600">See all</Link>
        </div>
      )}
    </div>
  );
}

export function NoteRow({ n, onClick }) {
  const [ic, cl] = NOTE_ICON[n.kind] || NOTE_ICON.ai;
  return (
    <li>
      <button onClick={onClick} className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-brand-50 ${n.read ? '' : 'bg-brand-50/50'}`}>
        <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-full ${cl}`}><Icon name={ic} /></span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{n.title}</span><span className="block text-xs text-muted">{n.text} · {ago(n.at)}</span></span>
        {!n.read && <span className="mt-2 h-2 w-2 flex-none rounded-full bg-brand-600" aria-label="Unread" />}
      </button>
    </li>
  );
}
