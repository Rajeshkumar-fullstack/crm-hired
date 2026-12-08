// Offers & joinings for the client's jobs (client portal flow, last step): HR interview, selected,
// offer sent / accepted, joined. Salary details stay between the company and the candidate.
import { clientPortal } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Avatar, Badge, Card } from '../../../shared/components/ui';
import { ago, dayYear } from '../../../shared/utils/when';

export default function ClientOffers() {
  const q = useLoad(() => clientPortal.offers(), [], (d) => !d.length);
  return (
    <>
      <div><h1 className="h1">Offers & joinings</h1><p className="sub mt-1">Candidates you approved, from the HR interview to their first day.</p></div>
      <Load q={q}>{(list) => (!list.length
        ? <StateView kind="empty" heading="No offers yet" sub="Candidates appear here after you approve them and HR books the interview." />
        : (
          <Card>
            <ul className="flex flex-col divide-y divide-line">
              {list.map((c) => (
                <li key={c.id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3"><Avatar initials={c.initials} />
                    <div className="min-w-0"><b>{c.name}</b><div className="text-xs text-muted">{c.job} · updated {ago(c.updated_at)}</div></div></div>
                  <div className="text-sm text-muted sm:w-64">{next(c)}</div>
                  <Badge kind={c.status_kind}>{c.status_label}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        ))}</Load>
    </>
  );
}

function next(c) {
  if (c.status === 'joined') return 'Joined';
  if (c.offer?.accepted_at) return `Accepted ${dayYear(c.offer.accepted_at)} · joins ${dayYear(c.offer.joining)}`;
  if (c.offer?.sent_at) return `Offer sent ${dayYear(c.offer.sent_at)} · valid 7 days`;
  if (c.status === 'selected') return `Selected ${c.hr ? dayYear(c.hr.at) : ''} · offer being prepared`;
  if (c.status === 'offer_declined') return 'Declined the offer';
  return 'HR interview booked';
}
