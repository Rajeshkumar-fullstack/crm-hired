// Shown after 30 minutes without activity (design "Your session has ended").
import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { clearEnded } from '../../../shared/auth';
import { Icon } from '../../../shared/components/ui';

export default function SessionEnded() {
  const [p] = useSearchParams();
  const next = p.get('next');
  const as = p.get('as') || 'staff';
  useEffect(() => { clearEnded(); }, []);
  const login = as === 'candidate' ? '/portal/login?' : `/login?as=${as}&`;
  return (
    <div className="flex min-h-screen items-center justify-center px-5">
      <div className="card flex max-w-md flex-col items-center gap-3 p-8 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-2xl text-brand-600"><Icon name="lock" /></span>
        <h1 className="h1">Your session has ended</h1>
        <p className="sub">For your security we signed you out after 30 minutes without activity. Sign in again with your passkey to continue where you left off.</p>
        <Link className="btn-primary mt-2" to={`${login}${next ? `next=${encodeURIComponent(next)}` : ''}`}><Icon name="fingerprint" />Sign in with passkey</Link>
      </div>
    </div>
  );
}
