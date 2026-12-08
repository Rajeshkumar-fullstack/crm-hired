// Candidate profile (design "Candidate profile"): timeline of every step, the explainable AI match
// (score, matched / missing skills, evidence from the CV, weights), Hire Confidence and the next actions.
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { candidatesApi } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { can } from '../../../shared/auth';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Avatar, Badge, Card, Icon, Modal, Toast } from '../../../shared/components/ui';
import { dateTime, lpa } from '../../../shared/utils/when';
import MatchRing from '../components/MatchRing';
import Timeline from '../components/Timeline';

const RESULT = { shortlisted: ['Shortlisted by AI', 'ok'], recruiter_review: ['Needs recruiter review', 'warn'], not_qualified: ['Not qualified', 'mut'] };

export default function CandidateProfile() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const q = useLoad(() => candidatesApi.get(id), [id]);
  const [toast, setToast] = useState(loc.state?.toast ? { kind: 'ok', text: loc.state.toast } : null);
  const [pool, setPool] = useState(false);
  const act = async (fn, ok) => { try { const r = await fn(); if (r?.id) q.setData(r); else q.reload(); setToast({ kind: 'ok', text: typeof ok === 'function' ? ok(r) : ok }); } catch (e) { setToast({ kind: 'err', text: errorText(e) }); } };

  return (
    <Load q={q}>{(c) => {
      const m = c.match;
      const hrReady = c.status === 'client_approved' || (c.status === 'round2_passed' && !c.job.client);
      return (
        <>
          <Link to="/candidates" className="text-sm font-bold text-brand-600 print:hidden"><Icon name="arrow-left" /> Candidates</Link>
          <section className="card flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="flex flex-1 items-center gap-4">
              <Avatar initials={c.initials} size={60} />
              <div className="min-w-0">
                <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold">{c.name}<Badge kind={c.status_kind}>{c.status_label}</Badge>{c.blind && <Badge kind="mut"><Icon name="eye-slash" /> Blind until shortlisted</Badge>}{c.talent_pool && <Badge kind="info"><Icon name="bookmark-star" /> {c.talent_pool.tag}</Badge>}</h1>
                <p className="mt-1 text-sm text-muted"><Link to={`/jobs/${c.job.id}`} className="font-bold text-brand-600">{c.job.title}</Link>{c.job.client && ` · ${c.job.client}`} · {c.location} · {c.experience} yrs · notice {c.notice_days ? `${c.notice_days} days` : 'immediate'} · expects {lpa(c.expected_ctc)}</p>
                <p className="mt-0.5 text-sm text-muted">{c.email ? <>{c.email} · {c.phone}</> : <><Icon name="lock" /> Contact details hidden for your role</>} · {c.source} · applicant #{String(c.applicant_no).padStart(4, '0')}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              {c.can.override && <Link className="btn-ghost" to={`/candidates/${c.id}/override`}><Icon name="sliders" />Override AI</Link>}
              {c.can.pool && (c.talent_pool
                ? <button className="btn-ghost" onClick={() => act(() => candidatesApi.pool(c.id, { remove: true }), 'Removed from the talent pool')}><Icon name="bookmark-x" />Remove from pool</button>
                : <button className="btn-ghost" onClick={() => setPool(true)}><Icon name="bookmark-plus" />Add to talent pool</button>)}
              {c.can.share && <button className="btn-primary" onClick={() => act(() => candidatesApi.share([c.id]), (r) => `Shared with ${r.client} · waiting for their approval`)}><Icon name="send" />Share to client</button>}
              {hrReady && can('interviews.create') && <button className="btn-primary" onClick={() => nav('/interviews', { state: { schedule: true } })}><Icon name="calendar-plus" />Schedule HR interview</button>}
            </div>
          </section>
          {c.fake?.state === 'open' && can('screening.override') && <Link to={`/candidates/fake-cv/${c.id}`} className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"><Icon name="exclamation-triangle-fill" /><span className="flex-1">Possible fake or copied CV · {c.fake.flags.length} warning{c.fake.flags.length > 1 ? 's' : ''}. Screening waits for your check.</span><b>Review →</b></Link>}
          {c.fake && c.fake.state !== 'open' && <p className="text-sm text-muted"><Icon name="shield-check" /> CV check: {c.fake.state === 'fake' ? 'rejected as fake' : 'marked genuine'} by {c.fake.by} · “{c.fake.note}”</p>}
          {c.note && <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800"><Icon name="info-circle" /> {c.note}</p>}
          {c.reject_reason && <p className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm"><b>Reason:</b> {c.reject_reason}</p>}

          <div className="grid gap-5 xl:grid-cols-[1fr_1.1fr]">
            <Card title="Timeline"><Timeline steps={c.timeline} /></Card>
            <div className="flex flex-col gap-5">
              <Card title="AI match" right={<Badge kind={RESULT[m.result][1]}>{RESULT[m.result][0]}</Badge>}>
                <div className="flex gap-4">
                  <MatchRing score={m.score} />
                  <div className="min-w-0 flex-1 text-sm"><p className="font-semibold">{m.reason}</p>
                    {m.experience_gap > 0 && <p className="mt-1 text-xs font-bold text-amber-700">Experience gap: {m.experience_gap} years</p>}
                    <p className="mt-1 text-xs text-muted">{m.model_version} · {dateTime(m.at)}</p></div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div><h3 className="mb-1.5 text-xs font-extrabold uppercase text-green-700">Matched skills</h3><div className="flex flex-wrap gap-1.5">{m.matched.map((s) => <span key={s} className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-bold text-green-700"><Icon name="check" />{s}</span>)}{!m.matched.length && <span className="text-xs text-muted">None</span>}</div></div>
                  <div><h3 className="mb-1.5 text-xs font-extrabold uppercase text-red-700">Missing skills</h3><div className="flex flex-wrap gap-1.5">{m.missing.map((s) => <span key={s} className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700"><Icon name="x" />{s}</span>)}{!m.missing.length && <span className="text-xs text-muted">None</span>}</div></div>
                </div>
                <h3 className="mb-1.5 mt-4 text-xs font-extrabold uppercase text-muted">Evidence from the CV</h3>
                <ul className="flex flex-col gap-1.5">{m.evidence.map((e) => <li key={e} className="rounded-lg border-l-4 border-brand-200 bg-slate-50 px-3 py-2 text-sm italic">{e}</li>)}</ul>
                <h3 className="mb-2 mt-4 text-xs font-extrabold uppercase text-muted">How the score is made</h3>
                <ul className="flex flex-col gap-2">{m.breakdown.map((b) => (
                  <li key={b.key} className="grid grid-cols-[100px_1fr_56px] items-center gap-3 text-sm"><span className="text-muted">{b.label}</span>
                    <span className="h-2.5 rounded-full bg-slate-100"><span className="block h-2.5 rounded-full bg-brand-600" style={{ width: `${b.weight ? (b.points / b.weight) * 100 : 0}%` }} /></span><b className="text-right">{b.points}/{b.weight}</b></li>
                ))}</ul>
                {c.override && <p className="mt-4 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm"><b>Overridden by {c.override.by}</b> · AI said {c.override.ai_score}% ({RESULT[c.override.ai_result]?.[0]}) → {RESULT[c.override.decision]?.[0] || c.override.decision}<span className="block text-xs">“{c.override.reason}” · {dateTime(c.override.at)} · in the audit log</span></p>}
              </Card>
              <HireConfidence hc={c.hire_confidence} />
            </div>
          </div>
          {c.client_comments?.length > 0 && (
            <Card title={`Comments from ${c.job.client}`}>
              <ul className="flex flex-col gap-2.5">{c.client_comments.map((m, i) => <li key={i} className="rounded-xl bg-page px-3.5 py-2.5 text-sm"><div className="text-xs text-muted"><b>{m.by}</b> · {dateTime(m.at)}</div>{m.text}</li>)}</ul>
            </Card>
          )}
          <Card title="Status history">
            <ul className="flex flex-col gap-2 text-sm">{[...c.history].reverse().map((h) => (
              <li key={`${h.at}${h.to}`} className="flex flex-wrap gap-x-3 border-b border-line pb-2 last:border-0"><span className="w-32 flex-none text-muted">{dateTime(h.at)}</span><b>{h.to.replace(/_/g, ' ')}</b><span className="text-muted">by {h.by}</span>{h.reason && <span className="w-full text-xs text-muted sm:w-auto">· {h.reason}</span>}</li>
            ))}{!c.history.length && <li className="text-muted">Seeded demo record · no changes yet.</li>}</ul>
            <p className="mt-3 text-xs text-muted"><Icon name="shield-check" /> Consent for data use recorded {c.consent?.at ? dateTime(c.consent.at) : '—'} (DPDP Act 2023).</p>
          </Card>
          {pool && <PoolModal c={c} onClose={() => setPool(false)} onSave={(tag) => { setPool(false); act(() => candidatesApi.pool(c.id, { tag }), 'Added to the talent pool'); }} />}
          {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
        </>
      );
    }}</Load>
  );
}

const PART = { match: 'AI match', aptitude: 'Aptitude + integrity', round1: 'AI interview', round2: 'Coding test' };
function HireConfidence({ hc }) {
  if (!hc) return <Card title="Hire Confidence"><p className="text-sm text-muted">Shows after the candidate finishes at least two rounds after screening.</p></Card>;
  const tone = hc.level === 'High' ? 'ok' : hc.level === 'Medium' ? 'warn' : 'err';
  return (
    <Card title="Hire Confidence" right={<button className="btn-ghost h-9 px-3 print:hidden" onClick={() => window.print()}><Icon name="file-earmark-pdf" />Download PDF</button>}>
      <div className="flex items-center gap-4">
        <MatchRing score={hc.score} size={84} label="Confidence" cutoff={80} low={65} />
        <div className="flex-1"><Badge kind={tone}>{hc.level} confidence</Badge>
          <ul className="mt-2 flex flex-col gap-1 text-sm">{hc.parts.map((p) => <li key={p.key} className="flex justify-between"><span className="text-muted">{PART[p.key]}</span><b>{p.score}%</b></li>)}</ul></div>
      </div>
      <p className="mt-3 text-xs text-muted">Weighted from every round so far · {hc.model_version}. A guide for the hiring team, never the only reason for a decision.</p>
    </Card>
  );
}

function PoolModal({ c, onClose, onSave }) {
  const [tag, setTag] = useState('Silver medalist');
  return (
    <Modal title={`Add ${c.name} to the talent pool`} onClose={onClose} footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={tag.trim().length < 3} onClick={() => onSave(tag)}>Add</button></>}>
      <label className="label">Tag<input className="input" value={tag} onChange={(e) => setTag(e.target.value)} autoFocus /><span className="text-xs font-medium text-muted">e.g. “Silver medalist”, “Strong backend · re-contact in Q1”. Recruiters search the pool by tag and skill.</span></label>
    </Modal>
  );
}
