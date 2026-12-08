// Client portal home: candidates the recruiter shared, with their scores and reports. The client
// approves a candidate for the HR interview or rejects with a comment.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { clientPortal } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Avatar, Badge, Icon, Kpi, Toast } from '../../../shared/components/ui';
import { currentUser } from '../../../shared/auth';
import { ago, lpa, yrs } from '../../../shared/utils/when';
import MatchRing from '../../m3/components/MatchRing';
import Decision from '../components/Decision';
import { CLIENT_STATE } from '../constants';

const STATES = [['waiting', 'Waiting for you'], ['approved', 'Approved'], ['rejected', 'Not approved'], ['all', 'All shared']];

export default function ClientCandidates() {
  const [params, setParams] = useSearchParams();
  const state = params.get('state') || 'waiting';
  const job = params.get('job') || '';
  const [toast, setToast] = useState('');
  const sum = useLoad(() => clientPortal.summary(), [toast]);
  const q = useLoad(() => clientPortal.candidates({ state, job }), [state, job, toast], (d) => !d.results.length);
  const setP = (k, v) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };
  const u = currentUser();
  const s = sum.data;
  return (
    <>
      <div>
        <h1 className="h1">Hello, {u.name.split(' ')[0]}</h1>
        <p className="sub mt-1">Candidates our recruiters shared for {u.client}. Every score shows the evidence behind it.</p>
      </div>
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Kpi icon="hourglass-split" label="Waiting for you" value={s ? s.waiting : '–'} note={s?.waiting ? 'Approve or reject below' : 'All caught up'} noteKind={s?.waiting ? 'warn' : 'ok'} />
        <Kpi icon="person-check" label="Approved" value={s ? s.approved : '–'} note="Go to the HR interview" noteKind="mut" />
        <Link to="/client/jobs" className="block"><Kpi icon="briefcase" label="Jobs to approve" value={s ? s.jobs_to_approve : '–'} note={s?.jobs_to_approve ? 'Open job requests →' : 'Nothing to approve'} noteKind={s?.jobs_to_approve ? 'warn' : 'mut'} /></Link>
        <Link to="/client/offers" className="block"><Kpi icon="file-earmark-text" label="Offers & joinings" value={s ? s.offers : '–'} note="See dates →" noteKind="mut" /></Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Show">
          {STATES.map(([k, l]) => <button key={k} role="tab" aria-selected={state === k} className={state === k ? 'chip-on' : 'chip-off'} onClick={() => setP('state', k === 'waiting' ? '' : k)}>{l}{k === 'waiting' && s?.waiting ? ` · ${s.waiting}` : ''}</button>)}
        </div>
        {q.data?.jobs?.length > 1 && (
          <label className="flex items-center gap-2 text-sm font-semibold text-muted">Job
            <select className="input h-10 w-56" value={job} onChange={(e) => setP('job', e.target.value)}>
              <option value="">All my jobs</option>
              {q.data.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
          </label>
        )}
      </div>

      <Load q={q}>{(d) => (!d.results.length
        ? <StateView kind="empty" heading={state === 'waiting' ? 'No candidates waiting for you' : 'No candidates here yet'}
            sub="Our recruiters share candidates here after they pass the test and both interview rounds. We let you know in this portal." />
        : (
          <div className="grid gap-4 lg:grid-cols-2">
            {d.results.map((c) => <CandidateCard key={c.id} c={c} onDone={(r, how) => setToast(how === 'approve' ? `${r.name} approved for the HR interview` : `${r.name} rejected · the recruiter has your comment`)} />)}
          </div>
        ))}</Load>
      {toast && <Toast onClose={() => setToast('')}>{toast}</Toast>}
    </>
  );
}

function CandidateCard({ c, onDone }) {
  const [label, kind] = CLIENT_STATE[c.client_state] || CLIENT_STATE.pending;
  const sc = c.scores;
  const rows = [
    ['Aptitude test', sc.aptitude ? `${sc.aptitude.score}% · integrity ${sc.aptitude.integrity}/100` : '—'],
    ['AI interview (Round 1)', sc.round1 ? `${sc.round1.score}% ${sc.round1.pass ? 'Pass' : 'Fail'}` : '—'],
    ['Coding test (Round 2)', sc.round2 ? `${sc.round2.score}% ${sc.round2.pass ? 'Pass' : 'Fail'}${sc.round2.cases ? ` · ${sc.round2.cases} cases` : ''}` : '—'],
  ];
  return (
    <article className="card rise flex min-w-0 flex-col gap-4">
      <div className="flex items-start gap-3">
        <Avatar initials={c.initials} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><Link to={`/client/candidates/${c.id}`} className="truncate text-base font-extrabold hover:text-brand-600">{c.name}</Link><Badge kind={kind}>{label}</Badge></div>
          <div className="text-sm text-muted">{c.job.title} · {c.location} · {yrs(c.experience)} · notice {c.notice_days ? `${c.notice_days} days` : 'immediate'}</div>
          <div className="text-xs text-muted">Shared {ago(c.shared_at)}{c.decided_by && c.client_state !== 'pending' ? ` · decided by ${c.decided_by}` : ''}</div>
        </div>
        <MatchRing score={c.match} size={60} />
      </div>
      <dl className="grid gap-1.5 rounded-xl bg-page p-3.5 text-sm">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>)}
        <div className="flex justify-between gap-3"><dt className="text-muted">Hire Confidence</dt><dd className="font-bold">{c.hire_confidence ? `${c.hire_confidence.score} · ${c.hire_confidence.level}` : '—'}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted">Expected CTC</dt><dd className="font-bold">{lpa(c.expected_ctc)}</dd></div>
      </dl>
      {c.comments.length > 0 && <p className="text-xs text-muted"><Icon name="chat-left-text" /> {c.comments.length} comment{c.comments.length > 1 ? 's' : ''} · latest: “{c.comments.at(-1).text}”</p>}
      <div className="mt-auto flex flex-wrap gap-2">
        <Link className="btn-ghost" to={`/client/candidates/${c.id}`}><Icon name="file-earmark-person" />Profile & reports</Link>
        <Decision c={c} onDone={onDone} />
      </div>
    </article>
  );
}
