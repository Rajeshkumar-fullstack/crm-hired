// Candidate: choose a time for the AI interview (Round 1), see the booking, reschedule once, join.
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { m5 } from '../../../api/m5Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import StateView from '../../../shared/components/StateView';
import DateStrip from '../../../shared/components/DateStrip';
import { Card, Icon } from '../../../shared/components/ui';
import { fmtDate, fmtDay, fmtDayLong, fmtTime, minutesIST, ymdIST } from '../../../shared/utils/ist';

// .ics file so the candidate can add the interview to their own calendar
function icsFile(inv) {
  const z = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HireIQ//Interview//EN', 'BEGIN:VEVENT', `UID:${inv.token}@hireiq`, `DTSTAMP:${z(Date.now())}`,
    `DTSTART:${z(inv.booking.start)}`, `DTEND:${z(inv.booking.end)}`, `SUMMARY:AI interview · Round 1 · ${inv.job}`,
    `DESCRIPTION:Open the interview from your ${inv.company} candidate portal. Use a laptop with a camera and microphone.`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
}

export default function SlotPicker() {
  const { token } = useParams();
  const invite = useLoad(() => m5.getInvite(token), [token], () => false);
  const [changing, setChanging] = useState(false);
  if (invite.state !== 'data') return <StateView kind={invite.state} heading="This interview link can’t be opened" sub={invite.error} onRetry={invite.reload} />;
  const inv = invite.data;

  const header = (
    <div>
      <h1 className="h1">AI interview · Round 1 · {inv.job}</h1>
      <div className="sub mt-1">{inv.company} · voice and video · {inv.questions} questions · about {inv.duration_min} minutes</div>
    </div>
  );

  if (inv.status === 'no_show') {
    return <>{header}<StateView kind="error" heading="Interview not attended" sub="You missed the interview and the extra time we offered, so your status is No-show. Your recruiter will contact you." /></>;
  }
  if (inv.status === 'completed') {
    return <>{header}<StateView kind="success" heading="You have finished this interview" sub="Your results appear in your portal. We never send scores by email." /></>;
  }
  if ((inv.status === 'booked' || inv.status === 'in_progress') && !changing) {
    return <>{header}<Booked inv={inv} onChange={() => setChanging(true)} /></>;
  }
  return <>{header}<Picker inv={inv} token={token} rescheduling={changing} onCancel={() => setChanging(false)} onBooked={(next) => { invite.setData(next); setChanging(false); }} /></>;
}

function Booked({ inv, onChange }) {
  const [ics] = useState(() => icsFile(inv));
  const live = inv.status === 'in_progress';
  return (
    <div className="flex flex-wrap items-start gap-5">
      <Card className="min-w-0 flex-[3_1_420px]">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-brand-600 text-xl text-white"><Icon name="calendar-check" /></span>
          <div className="min-w-0">
            <div className="text-xs font-bold tracking-wide text-green-700">{live ? 'INTERVIEW STARTED' : 'BOOKED'}</div>
            <div className="mt-1 text-xl font-extrabold">{fmtDayLong(inv.booking.start)}</div>
            <div className="text-base font-semibold">{fmtTime(inv.booking.start)} – {fmtTime(inv.booking.end)} IST</div>
            <p className="sub mt-2">We sent the time to your email and WhatsApp as a link to this portal, with reminders 1 day and 1 hour before.</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {inv.can_join ? <Link className="btn-primary h-12 px-6" to={`/interview/${inv.token}/consent`}><Icon name="camera-video" />{live ? 'Continue interview' : 'Join interview'}</Link>
            : <button className="btn-primary h-12 px-6" disabled><Icon name="clock" />Opens {inv.join_opens_min_before} min before</button>}
          {!live && <a className="btn-ghost h-12" href={ics} download="hireiq-interview.ics"><Icon name="calendar-plus" />Add to my calendar</a>}
          {!live && inv.reschedules_left > 0 && <button className="btn-ghost h-12" onClick={onChange}><Icon name="arrow-repeat" />Reschedule</button>}
        </div>
        {!live && inv.reschedules_left < 1 && <p className="mt-3 text-xs text-muted">You have already rescheduled once. If you need another change, contact your recruiter.</p>}
        {!live && inv.reschedules_left > 0 && <p className="mt-3 text-xs text-muted">You can reschedule once.</p>}
      </Card>
      <Expect />
    </div>
  );
}

function Expect() {
  return (
    <Card className="min-w-0 flex-[2_1_300px]" title="What to expect">
      <ul className="flex flex-col gap-3 text-sm">
        {[['laptop', 'Use a laptop or desktop with Chrome or Edge, a camera and a microphone, in a quiet room.'],
          ['person-video3', 'An AI interviewer asks questions about the job and your CV, and may ask a follow-up.'],
          ['mic', 'Answer out loud. Captions show what you say; you can also type an answer.'],
          ['record-circle', 'We record only after you click “I agree”. Recordings are deleted after 90 days.']].map(([ic, t]) => (
          <li key={ic} className="flex gap-3"><Icon name={ic} className="mt-0.5 text-brand-600" /><span>{t}</span></li>
        ))}
      </ul>
    </Card>
  );
}

function Picker({ inv, token, rescheduling, onCancel, onBooked }) {
  const slots = useLoad(() => m5.inviteSlots(token, ymdIST()), [token]);
  const [day, setDay] = useState('');
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const days = useMemo(() => {
    const m = new Map();
    (slots.data || []).forEach((s) => m.set(s.ymd, (m.get(s.ymd) || 0) + 1));
    return [...m].map(([ymd, count]) => ({ ymd, count }));
  }, [slots.data]);
  const shown = day && days.some((d) => d.ymd === day) ? day : days[0]?.ymd;
  const times = (slots.data || []).filter((s) => s.ymd === shown);
  const am = times.filter((s) => minutesIST(s.start) < 720);
  const pm = times.filter((s) => minutesIST(s.start) >= 720);

  const book = async () => {
    setBusy(true); setErr('');
    try { onBooked(await m5.book(token, { start: pick })); }
    catch (e) { setErr(errorText(e, 'Couldn’t book this time. Please try again.')); setPick(''); slots.reload(); }
    finally { setBusy(false); }
  };

  const chip = (s) => {
    const on = pick === s.start;
    return <button key={s.start} role="radio" aria-checked={on} onClick={() => setPick(s.start)}
      className={`h-11 rounded-ctl border text-sm font-bold ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white hover:border-brand-200'}`}>{fmtTime(s.start)}</button>;
  };

  return (
    <div className="flex flex-wrap items-start gap-5">
      <Card className="min-w-0 flex-[3_1_420px]" title={rescheduling ? 'Pick a new time' : 'Pick a time that suits you'} right={<span className="text-xs text-muted">All times in IST · link valid until {fmtDate(inv.valid_until)}</span>}>
        {inv.status === 'missed' && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <Icon name="exclamation-triangle" className="mt-0.5" />
            <span>You missed your interview. We’ve given you <b>one more time</b> to book. If you miss this one too, your status becomes No-show.</span>
          </div>
        )}
        {rescheduling && <div className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900">You can reschedule once. Your current time ({fmtDayLong(inv.booking.start)}, {fmtTime(inv.booking.start)}) is kept until you pick a new one.</div>}
        {slots.state === 'loading' ? <div className="skeleton h-40" />
          : slots.state !== 'data' ? <StateView kind={slots.state} heading={slots.state === 'empty' ? 'No free times right now' : 'Couldn’t load the times'} sub={slots.state === 'empty' ? 'New times open every day. Check again tomorrow or contact your recruiter.' : slots.error} onRetry={slots.reload} />
            : (
              <div className="flex flex-col gap-4">
                <DateStrip days={days} value={shown} onChange={(d) => { setDay(d); setPick(''); }} />
                <div role="radiogroup" aria-label="Time" className="flex flex-col gap-3">
                  {am.length > 0 && <div><div className="mb-2 text-xs font-bold text-muted">MORNING</div><div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{am.map(chip)}</div></div>}
                  {pm.length > 0 && <div><div className="mb-2 text-xs font-bold text-muted">AFTERNOON</div><div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{pm.map(chip)}</div></div>}
                </div>
              </div>
            )}
        {err && <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" />{err}</div>}
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          {rescheduling && <button className="btn-ghost h-12" onClick={onCancel}>Keep my current time</button>}
          <button className="btn-primary h-12 px-6" disabled={!pick || busy} onClick={book}>
            {busy ? 'Booking…' : pick ? `Book ${fmtDay(pick)}, ${fmtTime(pick)}` : 'Choose a time'}<Icon name="arrow-right" />
          </button>
        </div>
      </Card>
      <Expect />
    </div>
  );
}
