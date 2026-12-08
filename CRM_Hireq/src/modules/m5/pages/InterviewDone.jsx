// After the AI interview. The candidate never sees the score here or by email (results appear in the portal).
import { useParams } from 'react-router-dom';
import { Card, Icon } from '../../../shared/components/ui';
import { fmt } from '../../../shared/utils/time';
import { loadInterviewResult } from '../session';

export default function InterviewDone() {
  const { token } = useParams();
  const r = loadInterviewResult(token);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Card>
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl text-green-700"><Icon name="check-lg" /></span>
          <h1 className="h1">Interview finished</h1>
          <p className="sub max-w-md">Thank you{r?.candidate?.name ? `, ${r.candidate.name.split(' ')[0]}` : ''}. Your answers and recording are saved{r?.job ? ` for ${r.job}` : ''}.</p>
          {r && <div className="text-sm font-semibold text-muted">{r.answered} of {r.asked} questions answered · {fmt(r.duration_sec)}</div>}
        </div>
      </Card>
      <Card title="What happens next">
        <ol className="flex flex-col gap-3 text-sm">
          {[['stars', 'The AI scores your answers on the job only. A recruiter checks the result.'],
            ['bell', 'You get a message on email and WhatsApp when your result is ready, usually within 2 working days.'],
            ['code-slash', 'If you pass, the next step is Round 2 (a coding test). The invite comes to this portal.'],
            ['shield-lock', 'Your recording is deleted after 90 days. Scores are never sent by email.']].map(([ic, t]) => (
            <li key={ic} className="flex gap-3"><Icon name={ic} className="mt-0.5 text-brand-600" /><span>{t}</span></li>
          ))}
        </ol>
      </Card>
      <p className="text-center text-xs text-muted">You can close this window.</p>
    </div>
  );
}
