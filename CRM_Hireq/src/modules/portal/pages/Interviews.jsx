// Candidate: every test and interview of every application, with its state, result and what to do next.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { portal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import DateStrip from '../../../shared/components/DateStrip';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, Modal, PageHeader, Toast } from '../../../shared/components/ui';
import { fmtDayLong, fmtTime } from '../../../shared/utils/ist';
import { dayYear } from '../../../shared/utils/when';

const STATE = { todo: ['Not open yet', 'mut'], action: ['Action needed', 'warn'], booked: ['Booked', 'info'], review: ['Under review', 'warn'], passed: ['Passed', 'ok'], failed: ['Not passed', 'err'], closed: ['Closed', 'mut'] };
const ICON = { aptitude: 'ui-checks', round1: 'camera-video', round2: 'code-slash', hr: 'people' };
const MEETING = { teams: 'Microsoft Teams', meet: 'Google Meet' };

export default function Interviews() {
  const nav = useNavigate();
  const q = useLoad(() => portal.rounds());
  const [move, setMove] = useState(null); // application id whose HR interview is being moved
  const [toast, setToast] = useState('');
  return (
    <>
      <PageHeader title="Tests & interviews" sub="Start a test, book or change an interview, and see your results. All times are in IST." />
      <Load q={q}>{(apps) => (apps.length ? apps.map((a) => (
        <Card key={a.id} title={a.job.title} right={<Badge kind="info">{a.status_label}</Badge>}>
          <ul className="divide-y divide-line">
            {a.rounds.map((r) => (
              <li key={r.key} className="flex flex-col gap-3 py-4 first:pt-1 last:pb-0 sm:flex-row sm:items-center">
                <span className="hidden h-11 w-11 flex-none items-center justify-center rounded-ctl bg-brand-50 text-lg text-brand-600 sm:flex"><Icon name={ICON[r.key]} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold">{r.title}</h3><Badge kind={STATE[r.state][1]}>{STATE[r.state][0]}</Badge></div>
                  <p className="mt-1 text-xs text-muted">{r.about}</p>
                  {r.booking && <p className="mt-2 text-sm font-bold">{fmtDayLong(r.booking.start)}, {fmtTime(r.booking.start)} – {fmtTime(r.booking.end)}{r.booking.meeting && <span className="font-normal text-muted"> · {MEETING[r.booking.meeting]} with {r.booking.interviewer}</span>}</p>}
                  <p className="mt-1 text-sm">{r.note}{r.at && <span className="text-muted"> · {dayYear(r.at)}</span>}</p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {r.action && <Link to={r.action.to} className={r.state === 'action' ? 'btn-primary' : 'btn-ghost'}>{r.action.label}<Icon name="arrow-right" /></Link>}
                  {r.can_reschedule && <button className="btn-ghost" onClick={() => setMove(a.id)}><Icon name="arrow-repeat" />Change time</button>}
                  {r.booking?.join_url && <a className="btn-primary" href={r.booking.join_url} target="_blank" rel="noreferrer"><Icon name="camera-video" />Join interview</a>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )) : <StateView kind="empty" heading="No tests or interviews yet" sub="They appear here after you apply for a job." cta="See open jobs" onCta={() => nav('/careers')} />)}</Load>
      {move && <MoveModal id={move} onClose={() => setMove(null)} onMoved={(next) => { q.setData((now) => now.map((a) => (a.id === next.id ? next : a))); setMove(null); setToast('Your HR interview has a new time'); }} />}
      {toast && <Toast autoClose onClose={() => setToast('')}>{toast}</Toast>}
    </>
  );
}

function MoveModal({ id, onClose, onMoved }) {
  const q = useLoad(() => portal.hrSlots(id), [id], () => false);
  const [ymd, setYmd] = useState('');
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true); setErr('');
    try { onMoved(await portal.hrReschedule(id, pick)); }
    catch (e) { setErr(errorText(e)); setPick(''); setBusy(false); q.reload(); }
  };
  return (
    <Modal title="Pick a new time" onClose={onClose} footer={<><button className="btn-ghost" onClick={onClose}>Keep my current time</button><button className="btn-primary" disabled={!pick || busy} onClick={save}>{busy ? 'Saving…' : 'Confirm new time'}</button></>}>
      <p className="mb-4 text-sm text-muted">You can change your HR interview once. Your current time stays until you confirm.</p>
      {err && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">{err}</p>}
      <Load q={q} rows={2}>{(slots) => {
        const days = [...new Set(slots.map((s) => s.ymd))].map((d) => ({ ymd: d, count: slots.filter((s) => s.ymd === d).length }));
        const day = ymd || days[0]?.ymd;
        if (!days.length) return <p className="text-sm">No free times right now. Please check again later or contact your recruiter.</p>;
        return (
          <>
            <DateStrip days={days} value={day} onChange={(d) => { setYmd(d); setPick(''); }} />
            <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Time">
              {slots.filter((s) => s.ymd === day).map((s) => (
                <button key={s.start} role="radio" aria-checked={pick === s.start} onClick={() => setPick(s.start)}
                  className={`h-11 rounded-ctl border text-sm font-bold ${pick === s.start ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white hover:border-brand-200'}`}>{fmtTime(s.start)}</button>
              ))}
            </div>
          </>
        );
      }}</Load>
    </Modal>
  );
}
