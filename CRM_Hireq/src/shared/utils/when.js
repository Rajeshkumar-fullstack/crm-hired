// "2m", "3h", "2d" and "12 Nov" style times, money in Indian format (₹ and lakhs)
export function ago(d) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.round(s / 86400)}d ago`;
  return day(d);
}
export const day = (d) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(d));
export const dayYear = (d) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(d));
export const dateTime = (d) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date(d));
export const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const lpa = (n) => `₹${+(n / 100000).toFixed(1)} LPA`;
export const lpaRange = (a, b) => `₹${+(a / 100000).toFixed(1)}–${+(b / 100000).toFixed(1)} LPA`;
export const yrs = (n) => `${n} yr${n === 1 ? '' : 's'}`;
