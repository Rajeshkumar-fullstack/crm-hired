// Interview calendar (design pages "Interviews · Calendar", laptop week view and phone list).
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { m5 } from '../../../api/m5Api';
import useLoad from '../../../shared/hooks/useLoad';
import { can } from '../../../shared/auth';
import StateView from '../../../shared/components/StateView';
import WeekCalendar from '../../../shared/components/WeekCalendar';
import { Avatar, Badge, Card, Icon, Modal, PageHeader, Toast } from '../../../shared/components/ui';
import { addDays, fmtDate, fmtDay, fmtTime, mondayOf, workWeek, ymdIST } from '../../../shared/utils/ist';
import { KIND, MEETING, STATUS } from '../constants';
import ScheduleModal from '../components/ScheduleModal';

function eventSub(i) {
  if (i.kind === 'hr') return `${i.candidate.name}`;
  return i.candidate.name;
}
function eventTitle(i) {
  if (i.kind === 'hr') return `HR · ${i.meeting === 'meet' ? 'Google Meet' : 'Teams'}`;
  return KIND[i.kind].label;
}
function StatusBadges({ i }) {
  const [label, kind] = STATUS[i.status] || [i.status, 'mut'];
  return (
    <span className="flex flex-wrap gap-1.5">
      {i.result ? <Badge kind={i.result.result === 'pass' ? 'ok' : 'err'}>{i.result.total}% · {i.result.result === 'pass' ? 'Pass' : 'Fail'}</Badge> : <Badge kind={kind}>{label}</Badge>}
      {i.reschedules > 0 && <Badge kind="warn">Rescheduled once</Badge>}
    </span>
  );
}

export default function InterviewCalendar() {
  const nav = useNavigate();
  const [week, setWeek] = useState(() => mondayOf(ymdIST()));
  const [view, setView] = useState('week');
  const [picked, setPicked] = useState(null);
  const loc = useLocation();
  // "Schedule HR interview" on a candidate profile opens the scheduler straight away
  const [scheduling, setScheduling] = useState(() => !!loc.state?.schedule && can('interviews.create'));
  const [toast, setToast] = useState(null);
  const days = workWeek(week);
  const list = useLoad(() => m5.listInterviews(days[0], days[4]), [week], () => false);
  const mayCreate = can('interviews.create');
  const waiting = useLoad(() => (mayCreate ? m5.waitingInvites() : Promise.resolve([])), []);

  const open = (i) => (i.kind === 'round1' && i.scorecard_id ? nav(`/interviews/scorecards/${i.scorecard_id}`) : setPicked(i));
  const rows = list.data || [];
  const events = rows.map((i) => ({ ...i, title: eventTitle(i), sub: eventSub(i), tone: i.status === 'no_show' || i.status === 'missed' ? 'red' : KIND[i.kind].tone }));
  const upcoming = rows.filter((i) => !['completed', 'no_show', 'missed'].includes(i.status));
  const past = rows.filter((i) => ['completed', 'no_show', 'missed'].includes(i.status));
  const thisWeek = week === mondayOf(ymdIST());

  const item = (i) => (
    <button key={i.id} onClick={() => open(i)} className="flex w-full flex-wrap items-start gap-x-4 gap-y-1.5 border-b border-slate-100 py-3.5 text-left last:border-0 hover:bg-page sm:px-2">
      <div className="w-24 flex-none"><div className="text-sm font-bold text-brand-600">{fmtDay(i.start)}</div><div className="text-xs text-muted">{fmtTime(i.start)}</div></div>
      <div className="min-w-0 flex-1 basis-40"><div className="font-bold">{i.candidate.name}</div><div className="text-xs text-muted">{KIND[i.kind].long}{i.meeting ? ` · ${MEETING[i.meeting]}` : ''}{i.interviewer ? ` · ${i.interviewer.name}` : ''}</div></div>
      <StatusBadges i={i} />
    </button>
  );

  return (
    <>
      <PageHeader title="Interview calendar" sub={list.data ? `Synced with Outlook and Google Calendar · ${rows.length} interview${rows.length === 1 ? '' : 's'} this week` : 'Synced with Outlook and Google Calendar'}>
        <Link className="btn-ghost" to="/interviews/availability"><Icon name="person-lines-fill" />Interviewer availability</Link>
        {mayCreate && <button className="btn-primary" onClick={() => setScheduling(true)}><Icon name="calendar-plus" />Schedule interview</button>}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-bold">
        <span className="text-brand-600">■ Round 1 · AI</span><span className="text-green-700">■ HR interview</span><span className="text-slate-600">■ Client call</span>
        <span className="font-medium text-muted">No-show → one reminder and one more slot, then status No-show</span>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button className="btn-ghost h-9 w-9 px-0" onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week"><Icon name="chevron-left" /></button>
            <h2 className="h2 min-w-36 text-center">Week of {fmtDay(week).replace(/^\w+ /, '')}</h2>
            <button className="btn-ghost h-9 w-9 px-0" onClick={() => setWeek(addDays(week, 7))} aria-label="Next week"><Icon name="chevron-right" /></button>
            {!thisWeek && <button className="btn-ghost h-9" onClick={() => setWeek(mondayOf(ymdIST()))}>This week</button>}
          </div>
          <div className="hidden gap-1.5 md:flex" role="group" aria-label="View">
            {[['week', 'Week'], ['list', 'List']].map(([k, l]) => <button key={k} aria-pressed={view === k} className={view === k ? 'chip-on' : 'chip-off'} onClick={() => setView(k)}>{l}</button>)}
          </div>
        </div>
        {list.state !== 'data' ? (
          <StateView kind={list.state} heading="Calendar sync failed" sub={`${list.error} Nothing was lost.`} onRetry={list.reload} />
        ) : rows.length === 0 ? (
          <StateView kind="empty" heading="No interviews this week" sub="Booked slots appear here" cta={mayCreate ? 'Schedule' : null} onCta={() => setScheduling(true)} />
        ) : (
          <>
            {view === 'week' && <div className="hidden md:block"><WeekCalendar days={days} events={events} onPick={open} /></div>}
            {/* Phone: always the list (design phone page) */}
            <div className={view === 'week' ? 'md:hidden' : ''}>
              {upcoming.length > 0 && <><h3 className="text-sm font-extrabold">Upcoming</h3><div>{upcoming.map(item)}</div></>}
              {past.length > 0 && <><h3 className="mt-4 text-sm font-extrabold">Done this week</h3><div>{past.map(item)}</div></>}
            </div>
          </>
        )}
      </Card>

      {mayCreate && waiting.state === 'data' && (
        <Card title="Waiting for the candidate to pick a slot" right={<span className="text-xs text-muted">Invite sent by email and WhatsApp · reminders go out automatically</span>}>
          {waiting.data.map((v) => (
            <div key={v.token} className="flex flex-wrap items-center gap-3 border-b border-slate-100 py-3 last:border-0">
              <Avatar initials={v.candidate.initials} />
              <div className="min-w-0 flex-1 basis-48"><div className="font-bold">{v.candidate.name}</div><div className="text-xs text-muted">{v.job} · invited {fmtDate(v.invited_at)} · {v.reminders.at(-1)}</div></div>
              <Badge kind={v.status === 'missed' ? 'warn' : 'info'}>{v.status === 'missed' ? 'Missed · one more slot offered' : 'Waiting for slot'}</Badge>
              <Link className="btn-ghost h-9" to={`/interview/${v.token}`} title="Open the candidate’s booking page (demo)"><Icon name="box-arrow-up-right" />Candidate link</Link>
            </div>
          ))}
        </Card>
      )}

      {picked && (
        <Modal title={`${KIND[picked.kind].long} · ${picked.candidate.name}`} onClose={() => setPicked(null)}
          footer={<button className="btn-ghost" onClick={() => setPicked(null)}>Close</button>}>
          <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-sm">
            <dt className="text-muted">When</dt><dd className="font-semibold">{fmtDay(picked.start)} · {fmtTime(picked.start)} – {fmtTime(picked.end)} IST</dd>
            <dt className="text-muted">For</dt><dd>{picked.job}</dd>
            {picked.interviewer && <><dt className="text-muted">{picked.kind === 'round1' ? 'Panel reviewer' : 'Interviewer'}</dt><dd>{picked.interviewer.name}</dd></>}
            {picked.meeting && <><dt className="text-muted">Meeting</dt><dd>{MEETING[picked.meeting]} · link sent to everyone</dd></>}
            <dt className="text-muted">Status</dt><dd><StatusBadges i={picked} /></dd>
          </dl>
          {picked.kind === 'round1' && picked.token && ['booked', 'in_progress'].includes(picked.status) && (
            <Link className="btn-ghost mt-4" to={`/interview/${picked.token}`}><Icon name="box-arrow-up-right" />Open candidate link (demo)</Link>
          )}
        </Modal>
      )}
      {scheduling && <ScheduleModal onClose={() => setScheduling(false)} onDone={(msg, startYmd) => { setScheduling(false); setToast(msg); setWeek(mondayOf(startYmd)); list.reload(); waiting.reload(); setTimeout(() => setToast(null), 3500); }} />}
      {toast && <Toast onClose={() => setToast(null)}>{toast}</Toast>}
    </>
  );
}
