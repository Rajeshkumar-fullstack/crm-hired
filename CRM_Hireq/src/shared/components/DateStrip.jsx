// Shared date picker (owned by M5): a row of days with how many open slots each has.
import { fmtDay } from '../utils/ist';

export default function DateStrip({ days, value, onChange }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="Day">
      {days.map(({ ymd, count }) => {
        const on = ymd === value;
        const [wd, ...rest] = fmtDay(ymd).split(' ');
        return (
          <button key={ymd} role="radio" aria-checked={on} disabled={!count} onClick={() => onChange(ymd)}
            className={`flex min-w-[76px] flex-none flex-col items-center rounded-card border px-3 py-2.5 text-center transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white hover:border-brand-200'}`}>
            <span className={`text-xs font-semibold ${on ? 'text-brand-100' : 'text-muted'}`}>{wd}</span>
            <span className="text-base font-extrabold">{rest.join(' ')}</span>
            <span className={`text-[11px] font-semibold ${on ? 'text-brand-100' : count ? 'text-green-700' : 'text-muted'}`}>{count ? `${count} slot${count > 1 ? 's' : ''}` : 'Full'}</span>
          </button>
        );
      })}
    </div>
  );
}
