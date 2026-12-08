// Schedule interview (staff): pick a candidate who is ready, then an open slot. Round 1 goes to a
// free tech-panel reviewer; HR interviews go to HR with a Teams / Meet link.
import { useMemo, useState } from 'react';
import { m5 } from '../../../api/m5Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import DateStrip from '../../../shared/components/DateStrip';
import { Icon, Modal } from '../../../shared/components/ui';
import { fmtTime, fmtWhen, ymdIST } from '../../../shared/utils/ist';
import { KIND, MEETING } from '../constants';

export default function ScheduleModal({ onClose, onDone }) {
  const ready = useLoad(() => m5.readyCandidates(), []);
  const [cid, setCid] = useState('');
  const cand = (ready.data || []).find((c) => c.id === cid);
  const slots = useLoad(() => (cand ? m5.staffSlots(cand.kind) : Promise.resolve([])), [cand?.kind, cid]);
  const [day, setDay] = useState('');
  const [pick, setPick] = useState(null); // { start, interviewer_id }
  const [meeting, setMeeting] = useState('teams');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const days = useMemo(() => {
    const m = new Map();
    (slots.data || []).forEach((s) => m.set(s.ymd, (m.get(s.ymd) || 0) + 1));
    return [...m].map(([ymd, count]) => ({ ymd, count }));
  }, [slots.data]);
  const shownDay = day && days.some((d) => d.ymd === day) ? day : days[0]?.ymd;
  const daySlots = (slots.data || []).filter((s) => s.ymd === shownDay);

  const save = async () => {
    setBusy(true); setErr('');
    try {
      await m5.schedule({ kind: cand.kind, token: cand.token, candidate_id: cand.id, start: pick.start, interviewer_id: pick.interviewer_id, meeting: cand.kind === 'hr' ? meeting : null });
      onDone(cand.kind === 'round1' ? 'Round 1 booked · invite sent' : `HR interview booked · ${MEETING[meeting]} link sent`, ymdIST(new Date(pick.start)));
    } catch (e) { setErr(errorText(e, 'Couldn’t book the slot. Please try again.')); slots.reload(); setPick(null); }
    finally { setBusy(false); }
  };

  return (
    <Modal title="Schedule interview" onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!pick || busy} onClick={save}><Icon name="calendar-check" />{busy ? 'Booking…' : pick ? `Book ${fmtWhen(pick.start)}` : 'Pick a slot'}</button></>}>
      <div className="flex flex-col gap-4">
        <label className="label">Candidate
          <select className="input" value={cid} onChange={(e) => { setCid(e.target.value); setPick(null); setDay(''); setErr(''); }} disabled={ready.state !== 'data'}>
            <option value="">{ready.state === 'loading' ? 'Loading…' : ready.state === 'empty' ? 'No candidates are waiting' : 'Choose a candidate'}</option>
            {(ready.data || []).map((c) => <option key={c.id} value={c.id}>{c.candidate.name} · {KIND[c.kind].long} · {c.stage}</option>)}
          </select>
        </label>
        {ready.state === 'error' && <div className="text-sm font-semibold text-red-700">{ready.error}</div>}
        {cand && cand.kind === 'hr' && (
          <div className="flex flex-col gap-1.5"><span className="text-[13px] font-bold">Meeting link</span>
            <div className="flex gap-2">{Object.entries(MEETING).map(([k, l]) => <button key={k} aria-pressed={meeting === k} className={meeting === k ? 'chip-on' : 'chip-off'} onClick={() => setMeeting(k)}>{l}</button>)}</div>
          </div>
        )}
        {cand && (
          <div className="flex flex-col gap-2.5">
            <span className="text-[13px] font-bold">Open slots · IST · {cand.kind === 'round1' ? 'a free tech-panel reviewer is added' : 'HR panel'}</span>
            {slots.state === 'loading' ? <div className="skeleton h-20" />
              : slots.state === 'error' ? <div className="text-sm font-semibold text-red-700">{slots.error}</div>
                : !days.length ? <div className="rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-800">No open slots in the next two weeks. Ask interviewers to open more time in availability.</div>
                  : <>
                    <DateStrip days={days} value={shownDay} onChange={(d) => { setDay(d); setPick(null); }} />
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {daySlots.flatMap((s) => s.interviewers.slice(0, 1).map((p) => {
                        const on = pick?.start === s.start;
                        return (
                          <button key={s.start} aria-pressed={on} onClick={() => setPick({ start: s.start, interviewer_id: p.id })}
                            className={`rounded-ctl border px-3 py-2 text-left text-sm ${on ? 'border-brand-600 bg-brand-50' : 'border-line bg-white hover:border-brand-200'}`}>
                            <div className="font-bold">{fmtTime(s.start)}</div><div className="truncate text-xs text-muted">{p.name}</div>
                          </button>
                        );
                      }))}
                    </div>
                  </>}
          </div>
        )}
        {err && <div className="flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" />{err}</div>}
      </div>
    </Modal>
  );
}
