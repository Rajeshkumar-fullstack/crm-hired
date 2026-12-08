// Fake / copied CV check (design "Fake CV review"): the AI flags copied text, overlapping jobs and
// impossible dates; a person decides. Nobody is rejected by the AI alone.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { candidatesApi } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Avatar, Badge, Card, Icon, PageHeader, Toast } from '../../../shared/components/ui';
import { ago, dateTime } from '../../../shared/utils/when';

const FLAG_ICON = { copied: 'files', overlap: 'calendar2-range', date: 'calendar-x' };
const STATE = { open: ['Waiting for review', 'warn'], genuine: ['Marked genuine', 'ok'], fake: ['Rejected · fake CV', 'err'] };

export function FakeCvList() {
  const q = useLoad(() => candidatesApi.fakeList(), []);
  const nav = useNavigate();
  return (
    <>
      <PageHeader title="Fake CV review" sub="CVs the AI thinks may be copied or have impossible dates. Check each one." />
      <Load q={q}>{(list) => (!list.length ? <StateView kind="empty" heading="No CVs to check" sub="When the AI finds a possible fake or copied CV, it appears here." /> : (
        <section className="card overflow-hidden p-0!">
          <ul className="divide-y divide-line">{list.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <Avatar initials={c.initials} size={38} />
              <div className="min-w-0 flex-1"><b>{c.name}</b><div className="text-xs text-muted">{c.job.title} · {c.fake.flags.length} warning{c.fake.flags.length > 1 ? 's' : ''}: {c.fake.flags.map((f) => f.title).join(' · ')} · {ago(c.fake.at)}</div></div>
              <Badge kind={STATE[c.fake.state][1]}>{STATE[c.fake.state][0]}</Badge>
              <button className={c.fake.state === 'open' ? 'btn-primary h-9' : 'btn-ghost h-9'} onClick={() => nav(`/candidates/fake-cv/${c.id}`)}>{c.fake.state === 'open' ? 'Review' : 'View'}</button>
            </li>
          ))}</ul>
        </section>
      ))}</Load>
    </>
  );
}

export function FakeCvReview() {
  const { id } = useParams();
  const nav = useNavigate();
  const q = useLoad(() => candidatesApi.get(id), [id]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const decide = async (decision) => {
    if (decision === 'fake' && !window.confirm('Reject this application as a fake CV? The candidate sees “not moving forward” in their portal.')) return;
    setBusy(true);
    try { await candidatesApi.fakeReview(id, { decision, note }); nav('/candidates/fake-cv', { replace: true }); }
    catch (e) { setToast({ kind: 'err', text: errorText(e) }); setBusy(false); }
  };
  return (
    <Load q={q}>{(c) => {
      if (!c.fake) return <StateView kind="empty" heading="No CV warnings for this candidate" />;
      const open = c.fake.state === 'open';
      return (
        <>
          <Link to="/candidates/fake-cv" className="text-sm font-bold text-brand-600"><Icon name="arrow-left" /> Fake CV review</Link>
          <PageHeader title={`Fake CV review · Applicant #${String(c.applicant_no).padStart(4, '0')}`} sub={`${c.job.title} · flagged by the AI CV check · ${dateTime(c.fake.state === 'open' ? c.fake.at : c.fake.flagged_at || c.fake.at)} · ${c.source}`}><Badge kind={STATE[c.fake.state][1]}>{STATE[c.fake.state][0]}</Badge></PageHeader>
          <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
            <Card title="What the AI found">
              <ul className="flex flex-col gap-3">{c.fake.flags.map((f) => (
                <li key={f.title} className="flex gap-3 rounded-xl border border-red-100 bg-red-50/60 p-3.5"><span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-red-100 text-red-700"><Icon name={FLAG_ICON[f.kind] || 'exclamation'} /></span><div><b className="text-sm">{f.title}</b><p className="text-sm">{f.detail}</p></div></li>
              ))}</ul>
            </Card>
            <Card title="From the CV">
              {c.fake.extract ? <>
                <h3 className="mb-1.5 text-xs font-extrabold uppercase text-muted">Experience</h3><ul className="mb-3 flex flex-col gap-1 text-sm">{c.fake.extract.experience.map((x) => <li key={x}>• {x}</li>)}</ul>
                <h3 className="mb-1.5 text-xs font-extrabold uppercase text-muted">Education</h3><ul className="flex flex-col gap-1 text-sm">{c.fake.extract.education.map((x) => <li key={x}>• {x}</li>)}</ul>
              </> : <p className="text-sm text-muted">No details extracted.</p>}
              <p className="mt-3 text-xs text-muted">AI match {c.match.score}% · screening waits until this check is done.</p>
            </Card>
          </div>
          {open ? (
            <Card title="Your decision">
              <label className="label">Note<textarea className="input h-24 py-2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called the candidate; the Wipro dates were a typo – confirmed with offer letter" />
                <span className={`text-xs font-medium ${note.trim().length >= 10 ? 'text-green-700' : 'text-muted'}`}>Required · at least 10 characters · saved in the audit log</span></label>
              <div className="mt-4 flex flex-wrap justify-end gap-2.5">
                <button className="btn-ghost" disabled={busy || note.trim().length < 10} onClick={() => decide('genuine')}><Icon name="check2-circle" />Mark genuine</button>
                <button className="btn-danger" disabled={busy || note.trim().length < 10} onClick={() => decide('fake')}><Icon name="x-octagon" />Reject · fake CV</button>
              </div>
            </Card>
          ) : <p className="text-sm text-muted">Checked by {c.fake.by} · {dateTime(c.fake.at)} · “{c.fake.note}”</p>}
          {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
        </>
      );
    }}</Load>
  );
}
