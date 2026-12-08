// After the Round 2 test: what happens next. The score is not shown here; the recruiter sees the report and
// the candidate's portal shows the result once it is final (after any plagiarism review).
import { Link, useLocation } from 'react-router-dom';
import { Card, Icon } from '../../../shared/components/ui';

export default function Round2Done() {
  const auto = useLocation().state?.auto;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 py-6 text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700"><Icon name="check2" /></span>
      <div>
        <h1 className="h1">Your coding test is submitted</h1>
        <p className="sub mt-1">{auto ? 'Time was up, so we submitted the work you had saved.' : 'Thank you. Your answers are saved and can no longer change.'}</p>
      </div>
      <Card className="text-left">
        <h2 className="h2">What happens next</h2>
        <ol className="mt-3 flex flex-col gap-3 text-sm">
          <li className="flex gap-3"><Icon name="check2-square" className="mt-0.5 text-brand-600" />Hidden tests run on your code, and an AI writes an evaluation.</li>
          <li className="flex gap-3"><Icon name="person-check" className="mt-0.5 text-brand-600" />A recruiter reviews the result. Nobody is rejected only because of the AI.</li>
          <li className="flex gap-3"><Icon name="bell" className="mt-0.5 text-brand-600" />You see the next step in your portal, usually within 2 working days.</li>
        </ol>
      </Card>
      <Link to="/portal" className="btn-primary mx-auto"><Icon name="arrow-left" />My applications</Link>
    </div>
  );
}
