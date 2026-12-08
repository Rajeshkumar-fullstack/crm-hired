// Interviewer availability (design page "Interviews · Interviewer availability").
// Tap a day to switch AM → PM → Off. AI books Round 1 and HR interviews only into open slots.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { m5 } from '../../../api/m5Api';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import StateView from '../../../shared/components/StateView';
import { Avatar, Card, Icon, PageHeader, Toast } from '../../../shared/components/ui';
import { addDays, fmtDay, fmtRange, mondayOf, ymdIST } from '../../../shared/utils/ist';

const NEXT = { am: 'pm', pm: 'off', off: 'am' };
const CELL = {
  am: ['AM', '9:00 – 12:30', 'border-brand-200 bg-brand-50 text-brand-700'],
  pm: ['PM', '2:00 – 6:00', 'border-brand-200 bg-brand-50 text-brand-700'],
  off: ['Off', 'Not free', 'border-dashed border-slate-300 bg-slate-50 text-slate-400'],
};

export default function Availability() {
  const [week, setWeek] = useState(() => mondayOf(ymdIST()));
  const data = useLoad(() => m5.getAvailability(week), [week], () => false);
  if (data.state !== 'data') {
    return <><PageHeader title="Interviewer availability" sub="AI books Round 1 and HR interviews only into open slots" /><StateView kind={data.state} heading="Couldn’t load availability" sub={data.error} onRetry={data.reload} /></>;
  }
  // key: a different week starts with a fresh, unchanged grid
  return <Grid key={week} initial={data.data} week={week} setWeek={setWeek} onSaved={(ppl) => data.setData((d) => ({ ...d, people: ppl }))} />;
}

function Grid({ initial, week, setWeek, onSaved }) {
  const [people, setPeople] = useState(initial.people);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const changed = people.filter((p, i) => initial.days.some((d) => p.days[d] !== initial.people[i].days[d]));
  const anyEditable = people.some((p) => p.editable);
  const r = initial.rules;

  const flip = (pid, d) => setPeople((ps) => ps.map((p) => (p.id === pid ? { ...p, days: { ...p.days, [d]: NEXT[p.days[d]] } } : p)));
  const goWeek = (n) => {
    if (changed.length && !window.confirm('You have changes that are not saved. Leave this week without saving?')) return;
    setWeek(addDays(week, n));
  };
  const save = async () => {
    setSaving(true);
    try {
      await m5.saveAvailability({ week_start: initial.week_start, people: changed.map((p) => ({ id: p.id, days: p.days })) });
      setToast({ kind: 'ok', msg: 'Availability saved · open slots updated' });
      onSaved(people); // the saved grid becomes the new starting point (no reload, so the toast stays)
    } catch (e) { setToast({ kind: 'err', msg: errorText(e, 'Couldn’t save. Your changes are still here.') }); }
    finally { setSaving(false); setTimeout(() => setToast(null), 4000); }
  };

  return (
    <>
      <PageHeader title="Interviewer availability" sub="AI books Round 1 and HR interviews only into open slots">
        <Link className="btn-ghost" to="/interviews"><Icon name="calendar3" />Calendar</Link>
        {anyEditable && <button className="btn-primary" disabled={!changed.length || saving} onClick={save}><Icon name="check-lg" />{saving ? 'Saving…' : 'Save availability'}</button>}
      </PageHeader>

      <div className="flex flex-wrap items-start gap-5">
        <Card className="min-w-0 flex-[2_1_520px]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button className="btn-ghost h-9 w-9 px-0" onClick={() => goWeek(-7)} aria-label="Previous week"><Icon name="chevron-left" /></button>
              <h2 className="h2">{week === mondayOf(ymdIST()) ? 'This week' : 'Week'} · {fmtRange(week)}</h2>
              <button className="btn-ghost h-9 w-9 px-0" onClick={() => goWeek(7)} aria-label="Next week"><Icon name="chevron-right" /></button>
            </div>
            <span className="text-xs text-muted">{anyEditable ? 'Tap a slot to switch morning / afternoon / off · times in IST' : 'View only · times in IST'}</span>
          </div>
          <div className="overflow-x-auto">
            <div className="grid min-w-[640px] items-center gap-2" style={{ gridTemplateColumns: '200px repeat(5, minmax(0, 1fr))' }}>
              <div />
              {initial.days.map((d) => <div key={d} className="text-center text-xs font-bold text-muted">{fmtDay(d)}</div>)}
              {people.map((p) => (
                <div key={p.id} className="contents">
                  <div className="flex items-center gap-2.5 border-t border-slate-100 py-3">
                    <Avatar initials={p.initials} />
                    <div className="min-w-0"><div className="truncate font-bold">{p.name}</div><div className="truncate text-xs text-muted">{p.role}</div></div>
                  </div>
                  {initial.days.map((d) => {
                    const [a, b, c] = CELL[p.days[d]];
                    const dirty = p.days[d] !== initial.people.find((x) => x.id === p.id).days[d];
                    return (
                      <div key={d} className="border-t border-slate-100 py-3">
                        <button disabled={!p.editable} onClick={() => flip(p.id, d)} aria-label={`${p.name} ${fmtDay(d)}: ${a}`}
                          className={`flex h-16 w-full flex-col items-center justify-center rounded-ctl border text-center transition disabled:cursor-default ${c} ${dirty ? 'ring-2 ring-amber-300' : ''} ${p.editable ? 'hover:shadow-lift' : ''}`}>
                          <span className="text-xs font-extrabold">{a}</span><span className="text-[11px] font-semibold">{b}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          {changed.length > 0 && <div className="mt-3 text-xs font-semibold text-amber-700">Changes not saved yet · outlined in amber</div>}
        </Card>

        <Card className="min-w-0 flex-[1_1_300px]" title="Calendar sync">
          <div className="flex flex-col gap-2.5">
            {initial.sync.map((s) => (
              <div key={s.provider} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3">
                <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-full ${s.status === 'ready' ? 'bg-green-100 text-green-700' : 'bg-red-50 text-red-700'}`}><Icon name={s.status === 'ready' ? 'check-lg' : 'exclamation-lg'} /></span>
                <div className="min-w-0 flex-1"><div className="font-bold">{s.provider}</div><div className="text-xs text-muted">{s.users} · busy times blocked</div></div>
                <span className={`text-xs font-bold ${s.status === 'ready' ? 'text-green-700' : 'text-red-700'}`}>{s.status === 'ready' ? 'Ready' : 'Sync failed'}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between"><h2 className="h2">Slot times</h2><span className="text-xs text-muted">{r.timezone}</span></div>
          <div className="mt-3 flex flex-col gap-2.5">
            <div className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3"><Icon name="sun" className="text-brand-600" /><div><div className="font-bold">Morning (AM)</div><div className="text-xs text-muted">9:00 AM – 12:30 PM · {r.am.length} interview slots</div></div></div>
            <div className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3"><Icon name="clock" className="text-brand-600" /><div><div className="font-bold">Afternoon (PM)</div><div className="text-xs text-muted">2:00 PM – 6:00 PM · {r.pm.length} interview slots</div></div></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {[`${r.interview_min}-min interview`, `${r.break_min}-min break between`, `Lunch ${r.lunch}`].map((t) => <span key={t} className="rounded-full bg-slate-100 px-3 py-1.5 font-semibold text-slate-700">{t}</span>)}
          </div>
        </Card>
      </div>
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.msg}</Toast>}
    </>
  );
}
