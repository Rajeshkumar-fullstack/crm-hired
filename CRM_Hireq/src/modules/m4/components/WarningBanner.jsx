// On-screen warning for the 1st and 2nd violation (3-strike rule).
import { Icon } from '../../../shared/components/ui';

export default function WarningBanner({ action, count, what, at, onClose }) {
  const final = action === 'final';
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm rise ${final ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
      <Icon name="exclamation-triangle-fill" className="text-lg" />
      <span className="min-w-0 flex-1">
        <b>{final ? `Final warning (${count} of 3):` : `Warning ${count} of 3:`}</b> {what.toLowerCase()} at {at}.{' '}
        {final ? 'One more and the test pauses for recruiter review.' : 'The next time is a final warning; the third pauses the test for recruiter review.'}
      </span>
      <button className="btn-ghost h-9" onClick={onClose}>I understand</button>
    </div>
  );
}
