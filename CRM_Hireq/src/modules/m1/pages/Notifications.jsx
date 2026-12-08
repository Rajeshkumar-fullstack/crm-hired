// All in-app notifications for the signed-in role (bell → "See all").
import { useNavigate } from 'react-router-dom';
import { home } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { PageHeader } from '../../../shared/components/ui';
import { NoteRow } from '../components/NotificationBell';
import { useState } from 'react';

export default function Notifications() {
  const q = useLoad(() => home.notifications());
  const nav = useNavigate();
  const [only, setOnly] = useState(false);
  const open = async (n) => { if (!n.read) await home.markRead({ ids: [n.id] }); nav(n.link); };
  return (
    <>
      <PageHeader title="Notifications" sub="Updates for your role. Emails and WhatsApp messages carry links only.">
        <button className="btn-ghost" onClick={async () => { await home.markRead({ all: true }); q.reload(); }}>Mark all read</button>
      </PageHeader>
      <div className="flex gap-2"><button className={only ? 'chip-off' : 'chip-on'} onClick={() => setOnly(false)}>All</button><button className={only ? 'chip-on' : 'chip-off'} onClick={() => setOnly(true)}>Unread</button></div>
      <Load q={q}>{(list) => {
        const l = only ? list.filter((n) => !n.read) : list;
        return <section className="card overflow-hidden p-0!"><ul className="divide-y divide-line">{l.map((n) => <NoteRow key={n.id} n={n} onClick={() => open(n)} />)}{!l.length && <li className="px-5 py-10 text-center text-sm text-muted">You’re all caught up.</li>}</ul></section>;
      }}</Load>
    </>
  );
}
