// Shared week calendar (owned by M5, reusable by M7 for HR interviews): Mon–Fri columns, hour rows,
// events placed by their IST start time. Lunch (1 PM) is left out, as on the design board.
import { fmtDay, minutesIST, ymdIST } from '../utils/ist';

export const HOURS = [9, 10, 11, 12, 14, 15, 16, 17];
const ROW = 64; // px per hour
const label = (h) => `${h > 12 ? h - 12 : h}:00`;

// y position (px) of a time in minutes after midnight
function y(min) {
  const h = Math.floor(min / 60);
  const idx = HOURS.indexOf(h);
  if (idx >= 0) return idx * ROW + ((min % 60) / 60) * ROW;
  if (h === 13) return HOURS.indexOf(14) * ROW; // lunch → top of 2 PM row
  return h < HOURS[0] ? 0 : HOURS.length * ROW;
}

const TONE = {
  blue: 'border-brand-600 bg-brand-100 text-brand-700',
  green: 'border-green-600 bg-green-50 text-green-700',
  slate: 'border-slate-500 bg-slate-100 text-slate-700',
  red: 'border-red-500 bg-red-50 text-red-700',
};

export default function WeekCalendar({ days, events, onPick }) {
  const today = ymdIST();
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[760px]" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
        <div />
        {days.map((d) => <div key={d} className={`pb-3 text-center text-sm font-bold ${d === today ? 'text-brand-600' : ''}`}>{fmtDay(d)}</div>)}
        <div className="relative" style={{ height: HOURS.length * ROW }}>
          {HOURS.map((h, i) => <div key={h} className="absolute right-2 -translate-y-0 text-xs text-muted" style={{ top: i * ROW + 2 }}>{label(h)}</div>)}
        </div>
        {days.map((d) => (
          <div key={d} className="relative border-l border-slate-100" style={{ height: HOURS.length * ROW }}>
            {HOURS.map((h, i) => <div key={h} className="absolute inset-x-0 border-t border-slate-100" style={{ top: i * ROW }} />)}
            {events.filter((e) => ymdIST(new Date(e.start)) === d).map((e) => {
              const top = y(minutesIST(e.start));
              const h = Math.max(40, y(minutesIST(e.end)) - top - 4);
              return (
                <button key={e.id} onClick={() => onPick?.(e)} title={`${e.title} · ${e.sub}`}
                  className={`absolute inset-x-1.5 overflow-hidden rounded-lg border-l-[3px] px-2.5 py-1.5 text-left text-xs transition hover:shadow-lift ${TONE[e.tone] || TONE.blue}`}
                  style={{ top: top + 2, height: h }}>
                  <div className="truncate font-bold">{e.title}</div>
                  <div className="truncate text-slate-600">{e.sub}</div>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
