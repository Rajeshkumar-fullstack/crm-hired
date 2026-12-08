// Compare 2–3 candidates for the same job side by side (design "Compare"). Best value in each row is marked.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { errorText } from '../../../api/client';
import { candidatesApi } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Avatar, Badge, Icon, PageHeader } from '../../../shared/components/ui';
import { lpa } from '../../../shared/utils/when';
import MatchRing from '../components/MatchRing';

export default function Compare() {
  const [p] = useSearchParams();
  const ids = (p.get('ids') || '').split(',').filter(Boolean);
  const q = useLoad(() => candidatesApi.compare(ids), [p.get('ids')]);
  const [msg, setMsg] = useState(null);
  return (
    <Load q={q}>{({ job, candidates: cs }) => {
      const num = (fn, better = 'high') => { const v = cs.map(fn); const ok = v.filter((x) => x != null); const best = better === 'high' ? Math.max(...ok) : Math.min(...ok); return v.map((x) => ({ x, best: x != null && ok.length > 1 && x === best })); };
      const top = [...cs].sort((a, b) => b.match.score - a.match.score)[0].id;
      const share = async () => { try { const r = await candidatesApi.share(cs.filter((c) => c.can.share).map((c) => c.id)); setMsg({ ok: true, text: `${r.shared} shared with ${r.client} · waiting for their approval` }); q.reload(); } catch (e) { setMsg({ ok: false, text: errorText(e) }); } };
      const rows = [
        ['Experience', num((c) => c.experience), (x) => `${x} yrs`],
        ['Notice period', num((c) => c.notice_days, 'low'), (x) => (x ? `${x} days` : 'Immediate')],
        ['Expected CTC', num((c) => c.expected_ctc, 'low'), (x) => lpa(x)],
        ['Aptitude', num((c) => c.stage.aptitude?.score ?? null), (x) => (x == null ? '—' : `${x}%`)],
        ['Integrity', num((c) => c.stage.aptitude?.integrity ?? null), (x) => (x == null ? '—' : `${x}/100`)],
        ['AI interview', num((c) => c.stage.round1?.score ?? null), (x) => (x == null ? '—' : `${x}%`)],
        ['Coding test', num((c) => c.stage.round2?.score ?? null), (x) => (x == null ? '—' : `${x}%`)],
        ['Hire Confidence', num((c) => c.hire_confidence?.score ?? null), (x) => (x == null ? '—' : `${x}%`)],
      ];
      return (
        <>
          <PageHeader title="Compare candidates" sub={`${job.title}${job.client ? ` · ${job.client}` : ''} · ${cs.length} selected`}>
            <Link className="btn-ghost" to={`/candidates?job=${job.id}`}><Icon name="arrow-left" />Back</Link>
            {cs.some((c) => c.can.share) && <button className="btn-primary" onClick={share}><Icon name="send" />Share to client</button>}
          </PageHeader>
          <p className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm text-slate-700"><Icon name={job.blind ? 'eye-slash' : 'info-circle'} /> Blind mode is {job.blind ? 'on' : 'off'} for this job. Gender, age and photo are never used in any score.</p>
          {msg && <p role="status" className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${msg.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>}
          <section className="card relative overflow-x-auto p-0!">
            <table className="w-full min-w-[720px] table-fixed text-sm">
              <thead><tr className="border-b border-line"><th className="w-44 px-5 py-4 text-left text-xs uppercase text-muted"> </th>
                {cs.map((c) => <th key={c.id} className="px-4 py-4 text-left align-top"><Link to={`/candidates/${c.id}`} className="flex items-center gap-2.5"><Avatar initials={c.initials} size={40} /><span><b className="block">{c.name}</b><span className="block text-xs font-medium text-muted">{c.experience} yrs · {c.location}</span></span></Link>
                  <div className="mt-2 flex flex-wrap gap-1"><Badge kind={c.status_kind}>{c.status_label}</Badge>{c.id === top && <Badge kind="ok">Top match</Badge>}</div>
                  <Link to={`/candidates/${c.id}`} className="btn-ghost mt-2 h-8 px-3 text-xs">Profile</Link></th>)}</tr></thead>
              <tbody>
                <tr className="border-b border-line"><td className="px-5 py-4 font-semibold text-muted">AI match</td>{cs.map((c) => <td key={c.id} className="px-4 py-4"><MatchRing score={c.match.score} size={64} /></td>)}</tr>
                {cs[0].match.breakdown.map((b, i) => <tr key={b.key} className="border-b border-line"><td className="px-5 py-3 text-muted">{b.label} <span className="text-xs">/{b.weight}</span></td>{num((c) => c.match.breakdown[i].points).map((v, k) => <Cell key={cs[k].id} v={v} f={(x) => x} />)}</tr>)}
                <tr className="border-b border-line"><td className="px-5 py-3 text-muted">Matched skills</td>{cs.map((c) => <td key={c.id} className="px-4 py-3"><div className="flex flex-wrap gap-1">{c.match.matched.map((s) => <span key={s} className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-bold text-green-700">{s}</span>)}</div></td>)}</tr>
                <tr className="border-b border-line"><td className="px-5 py-3 text-muted">Missing skills</td>{cs.map((c) => <td key={c.id} className="px-4 py-3"><div className="flex flex-wrap gap-1">{c.match.missing.map((s) => <span key={s} className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">{s}</span>)}{!c.match.missing.length && <span className="text-xs text-muted">None</span>}</div></td>)}</tr>
                {rows.map(([l, vals, f]) => <tr key={l} className="border-b border-line last:border-0"><td className="px-5 py-3 text-muted">{l}</td>{vals.map((v, k) => <Cell key={cs[k].id} v={v} f={f} />)}</tr>)}
              </tbody>
            </table>
          </section>
          <p className="text-xs text-muted"><Icon name="star-fill" className="text-amber-500" /> marks the best value in a row. Scores help the team decide; a person makes the decision.</p>
        </>
      );
    }}</Load>
  );
}
function Cell({ v, f }) { return <td className={`px-4 py-3 ${v.best ? 'font-extrabold text-green-700' : ''}`}>{f(v.x)}{v.best && <Icon name="star-fill" className="ml-1 text-xs text-amber-500" />}</td>; }
