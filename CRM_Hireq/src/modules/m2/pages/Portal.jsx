// Candidate portal home: every application with its steps and next action, and the latest updates.
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { portal } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon } from '../../../shared/components/ui';
import { ago, day } from '../../../shared/utils/when';

const KIND = { not_qualified: 'mut', rejected: 'err', no_show: 'err', withdrawn: 'mut', selected: 'ok', joined: 'ok', offer_accepted: 'ok', client_approved: 'ok', round2_passed: 'ok' };

export default function Portal() {
  const loc = useLocation();
  const nav = useNavigate();
  const q = useLoad(() => portal.me());
  return (
    <Load q={q}>{(me) => (
      <>
        {loc.state?.applied && <div role="status" className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800"><Icon name="check-circle-fill" />Application sent for {loc.state.applied}.{loc.state.linked ? ' It is linked to your existing profile.' : ''} Our AI is reading your CV — your status updates here.</div>}
        <div><h1 className="h1">Hi {me.name.split(' ')[0]}</h1><p className="sub mt-1">Your applications at Zenith Tech. We’ll also send a link by email or WhatsApp when something needs you.</p></div>
        {!me.applications.length && <StateView kind="empty" heading="No applications yet" sub="Find a role that fits you." cta="See open jobs" onCta={() => nav('/careers')} />}
        {me.applications.map((a) => (
          <Card key={a.id} title={a.job.title} right={<Badge kind={KIND[a.status] || 'info'}>{a.status_label}</Badge>}>
            <p className="-mt-2 mb-4 text-xs text-muted">{a.job.location} · applied {day(a.applied_at)}</p>
            <ol className="flex flex-col gap-0 sm:flex-row" aria-label="Hiring steps">
              {a.steps.map((s, i) => (
                <li key={s.key} className="flex flex-1 items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
                  <div className="flex items-center gap-2 sm:w-full">
                    <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-bold ${s.state === 'done' ? 'bg-green-600 text-white' : s.state === 'current' ? 'bg-brand-600 text-white' : s.state === 'failed' ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                      {s.state === 'done' ? <Icon name="check-lg" /> : s.state === 'failed' ? <Icon name="x-lg" /> : i + 1}</span>
                    {i < a.steps.length - 1 && <span className={`hidden h-0.5 flex-1 sm:block ${s.state === 'done' ? 'bg-green-600' : 'bg-slate-200'}`} />}
                  </div>
                  <span className={`text-xs font-semibold sm:pr-2 ${s.state === 'current' ? 'text-brand-700' : 'text-muted'}`}>{s.title}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center">
              <p className="flex-1 text-sm">{a.message}</p>
              {a.next?.to !== '/portal/interviews' && <Link to="/portal/interviews" className="btn-ghost">Tests & interviews</Link>}
              {a.next && <Link to={a.next.to} className="btn-primary">{a.next.label}<Icon name="arrow-right" /></Link>}
            </div>
          </Card>
        ))}
        {!!me.applications.length && <Updates />}
      </>
    )}</Load>
  );
}

function Updates() {
  const q = useLoad(() => portal.updates(), [], () => false);
  return (
    <Card title="Latest updates">
      <Load q={q} rows={3}>{(list) => (
        <ul className="divide-y divide-line">
          {list.map((u) => (
            <li key={u.id}>
              <Link to={u.to} className="flex items-center gap-3 py-3 hover:text-brand-700">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-brand-50 text-brand-600"><Icon name={u.icon} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{u.title}</span><span className="block text-xs text-muted">{u.job} · {ago(u.at)}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}</Load>
    </Card>
  );
}
