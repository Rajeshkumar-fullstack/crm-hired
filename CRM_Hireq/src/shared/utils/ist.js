// Dates and times in India Standard Time (every interview slot is in IST, whatever the browser's zone).
// Dates are passed around as 'YYYY-MM-DD' strings so a day never shifts across time zones.
const TZ = 'Asia/Kolkata';

export const ymdIST = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export const atIST = (ymd, hhmm) => new Date(`${ymd}T${hhmm}:00+05:30`);
const noon = (ymd) => new Date(`${ymd}T12:00:00+05:30`);

export function addDays(ymd, n) {
  const d = noon(ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return ymdIST(d);
}
export const weekday = (ymd) => noon(ymd).getUTCDay(); // 0 Sunday … 6 Saturday
export function mondayOf(ymd) {
  const w = weekday(ymd);
  return addDays(ymd, w === 0 ? -6 : 1 - w);
}
export const workWeek = (monday) => [0, 1, 2, 3, 4].map((n) => addDays(monday, n));

// Minutes after midnight in IST
export function minutesIST(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return Number(p.hour) * 60 + Number(p.minute);
}

export const fmtTime = (d) => new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(d)).toUpperCase();
export const fmtDay = (ymdOrDate) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(typeof ymdOrDate === 'string' && ymdOrDate.length === 10 ? noon(ymdOrDate) : new Date(ymdOrDate));
export const fmtDayLong = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d));
export const fmtDate = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d));
export const fmtWhen = (d) => `${fmtDay(d)} · ${fmtTime(d)}`;
// "7–11 Dec" for a work week
export function fmtRange(monday) {
  const fri = addDays(monday, 4);
  const a = noon(monday); const b = noon(fri);
  const mon = (x) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'short' }).format(x);
  const day = (x) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric' }).format(x);
  return mon(a) === mon(b) ? `${day(a)}–${day(b)} ${mon(b)}` : `${day(a)} ${mon(a)} – ${day(b)} ${mon(b)}`;
}
