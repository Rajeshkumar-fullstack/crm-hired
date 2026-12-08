import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { candidatesApi, m7Hiring } from '../../../api/coreApi';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import { Card, PageHeader, Icon } from '../../../shared/components/ui';
import { can, currentUser } from '../../../shared/auth';
import Timeline from '../../m3/components/Timeline';
import { Table, Back, Notice } from '../components/Common';
const demo = String(import.meta.env.VITE_USE_MOCK ?? 'true') === 'true';
const titles = { interviews: 'HR interviews', offers: 'Offers', onboarding: 'Onboarding' };
const cache = new Map();
function useRecord(key, initial) {
    const [value, set] = useState(() => cache.get(key) ?? initial);
    return [value, next => {
            const v = typeof next === 'function' ? next(value) : next;
            cache.set(key, v);
            set(v);
        }];
}
const mayEdit = k => can(`${k}.update`) || (k === 'offers' && (can('offers.create') || can('offers.approve'))) || (k === 'interviews' && can('interviews.approve'));
const stageStatuses = { interviews: ['hr_interview'], offers: ['selected'], onboarding: ['offer_accepted'] };
async function stageList(kind) {
    const groups = await Promise.all(stageStatuses[kind].map(async (status) => {
        const first = await candidatesApi.list({ status, page: 1 });
        const rows = [...(first.results || [])];
        for (let page = 2; page <= (first.pages || 1); page++)
            rows.push(...((await candidatesApi.list({ status, page })).results || []));
        return rows.filter(c => c.status === status && !c.m7Removed?.includes(kind));
    }));
    return { results: [...new Map(groups.flat().map(c => [c.id, c])).values()] };
}
export function Queue({ kind }) {
    const q = useLoad(() => stageList(kind), [kind]);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    async function handleDelete(row) {
        if (busy || !can(`${kind}.delete`)) return;
        if (!window.confirm(`Remove ${row.name} from ${titles[kind]}? The candidate profile will be retained.`)) return;
        setBusy(true);
        try {
            await m7Hiring.remove(kind, row.id);
            await q.reload();
            setMessage('Record removed successfully.');
        } catch (error) {
            setMessage('Could not remove record.');
        } finally {
            setBusy(false);
        }
    }
    return <><Load q={q}>
        {d => <Table title={titles[kind]} rows={d.results.map(c => ({ id: c.id, name: c.name, role: c.job?.title, status: c.status_label }))} columns={[["name", "Candidate"], ["role", "Role"], ["status", "Status"]]} action={r => <>
            <Link className="btn-ghost text-brand-600" title="View" aria-label={`View ${r.name}`} to={`/m7/${kind}/${r.id}`}>
            <Icon name="eye"/>
            </Link>
                {mayEdit(kind) && <Link className="btn-ghost text-brand-600" title="Edit" aria-label={`Edit ${r.name}`} to={`/m7/${kind}/${r.id}/edit`}>
                <Icon name="pencil-square"/>
                </Link>}
                {can(`${kind}.delete`) && <button type="button" className="btn-ghost text-red-600" title="Delete" aria-label={`Delete ${r.name}`} disabled={busy} onClick={() => handleDelete(r)}>
                    <Icon name="trash"/>
                </button>}
            </>}/>}
    </Load><Notice message={message} clear={() => setMessage('')}/></>;
}
export function Detail({ kind, edit = false }) {
    const { id } = useParams(), q = useLoad(() => candidatesApi.get(id), [id]);
    return <>
    <Back to={`/m7/${kind}`} label={titles[kind]}/>
    <Load q={q}>
        {c => <>
        <PageHeader title={`${kind === 'offers' ? 'Offer letter' : kind === 'interviews' ? 'HR interview' : titles[kind]} · ${c.name}`} sub={[c.job?.title, c.job?.client].filter(Boolean).join(' · ')}/>
        {!demo && <p className="text-sm text-muted">M7 live write endpoints require backend integration.</p>}
        {kind === 'interviews' ? <Interview key={`${id}:${edit}`} c={c} edit={edit}/> : kind === 'offers' ? <Offer key={`${id}:${edit}`} c={c} edit={edit}/> : <Onboard key={`${id}:${edit}`} c={c} edit={edit}/>}
        </>}
    </Load>
    </>;
}
function Value({ label, value }) {
    return <div className="min-w-0">
    <div className="text-xs font-semibold text-muted">
    {label}
    </div>
    <div className="mt-1 whitespace-pre-wrap break-words text-sm">
    {value || 'Not provided'}
    </div>
    </div>;
}
function Interview({ c, edit }) {
    const saved = c.stage?.hr;
    const [f, F] = useRecord(`hr:${c.id}`, { ratings: saved?.ratings || [0, 0, 0], notes: saved?.notes || '', reason: saved?.reason || '', decision: ({ selected: 'Selected', rejected: 'Rejected', on_hold: 'On hold' })[saved?.decision] || '' });
    const [msg, T] = useState(''), [busy, B] = useState(false);
    const writable = edit && (can('interviews.update') || can('interviews.approve'));
    const decisionWritable = writable && (can('interviews.approve') || (currentUser()?.role?.toLowerCase() === 'admin' && can('interviews.update')));
    const update = (k, v) => F({ ...f, [k]: v });
    const scores = [c.match?.score, c.stage?.aptitude?.score, c.stage?.aptitude?.integrity, c.stage?.round1?.score, c.stage?.round2?.score];
    const summary = c.match?.reason || 'Combined AI evidence is not available.';
    const booking = c.hr_interview, meeting = booking?.meeting;
    const date = booking?.start ? new Date(booking.start).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) : '';
    const time = v => new Date(v).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
    const ready = decisionWritable && f.decision && f.notes.trim() && f.reason.trim() && !busy;
    async function submit(e) {
        e.preventDefault();
        if (!ready)
            return;
        B(true);
        try {
            await m7Hiring.feedback(c.id, f);
            T('Feedback saved.');
        }
        catch (x) {
            T('Could not save feedback.');
        }
        finally {
            B(false);
        }
    }
    return <>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.84fr)_minmax(0,1fr)]">
 
    <div className="space-y-4">
 
    <section className="rounded-2xl bg-[#203982] p-5 text-white">
 
    <div className="flex flex-wrap gap-2">
        {['Microsoft Teams', 'Google Meet'].map(name => <span key={name} className={`rounded-full border border-white/30 px-3 py-1.5 text-xs font-semibold ${meeting && String(meeting).toLowerCase().includes(name === 'Microsoft Teams' ? 'teams' : 'meet') ? 'bg-white text-[#203982]' : ''}`}>
        {name}
        </span>)}
    </div>
 
    <p className="mt-3 text-xs text-blue-100">
    {booking ? 'Scheduled interview' : 'Interview scheduling'}
    </p>
 
    <h2 className="mt-2 text-xl font-bold">
    {booking?.start ? `${date} · ${time(booking.start)}${booking.end ? ' – ' + time(booking.end) : ''}` : 'Not scheduled yet'}
    </h2>
 
    <p className="mt-2 text-sm text-blue-100">Panel: {booking?.interviewer?.name || 'Not assigned'}{booking?.interviewer?.role ? ` (${booking.interviewer.role})` : ''}</p>
 
    {booking?.join_url && /^https:\/\//i.test(booking.join_url) ? <a className="mt-3 inline-block rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-600" href={booking.join_url} target="_blank" rel="noreferrer">Join {meeting || 'interview'}</a> : <button type="button" disabled className="mt-3 rounded-lg bg-white/90 px-4 py-2 text-sm font-semibold text-brand-600 opacity-70">Meeting link unavailable</button>}
 
    </section>
 
    <Card title="Hire Confidence report" right={<strong className="text-2xl text-brand-600">
        {c.hire_confidence?.score != null ? `${c.hire_confidence.score}/100` : '—'}
        </strong>}>
 
    <div className="space-y-3">
        {['AI resume match', 'Aptitude test', 'Integrity', 'AI interview R1', 'Coding test R2'].map((label, i) => <div key={label} className="grid grid-cols-[minmax(100px,1fr)_minmax(60px,1.5fr)_32px] items-center gap-3 text-sm">
        <span>
        {label}
        </span>
        <div className="h-2 overflow-hidden rounded-full bg-brand-100">
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(0, Math.min(100, scores[i] ?? 0))}%` }}/>
        </div>
        <b className="text-right">
        {scores[i] ?? '—'}
        </b>
        </div>)}
    </div>
 
    <div className="mt-4 rounded-xl bg-brand-50 p-3 text-sm leading-relaxed text-muted">
    <b>AI summary:</b> 
    {summary}
    </div>
    </Card>
 
    
 
    </div>
 
    <Card title="Your feedback" className="flex flex-col lg:min-h-[calc(100vh-175px)]">
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
 
        {['Culture fit', 'Communication', 'Salary & notice fit'].map((label, i) => <div key={label} className="flex flex-wrap items-center justify-between gap-2">
        <b className="text-sm">
        {label}
        </b>
        <div className="flex gap-0.5 text-xl text-brand-600">
            {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" disabled={!writable} aria-label={`${label}: ${n} stars`} aria-pressed={n === f.ratings[i]} onClick={() => update('ratings', f.ratings.map((v, j) => i === j ? n : v))}>
            {n <= f.ratings[i] ? '★' : '☆'}
            </button>)}
        </div>
        </div>)}
 
    <label className="label">Feedback notes<textarea className="input resize-y" rows={4} required readOnly={!writable} value={f.notes} onChange={e => update('notes', e.target.value)}/></label>
 
    <div>
    <div className="label mb-2">Decision</div>
    <div className="grid grid-cols-3 gap-2">
        {['Selected', 'On hold', 'Rejected'].map(d => <button key={d} type="button" disabled={!decisionWritable} aria-pressed={f.decision === d} className={`rounded-xl border border-line px-2 py-3 text-sm font-semibold ${f.decision === d ? 'bg-brand-600 text-white' : 'bg-white'}`} onClick={() => update('decision', d)}>
        {d}
        </button>)}
    </div>
    </div>
 
    <label className="label">Reason (required before saving)<textarea className="input resize-y" rows={2} required readOnly={!decisionWritable} value={f.reason} onChange={e => update('reason', e.target.value)}/></label>
 
    {edit && writable && !decisionWritable && <p className="text-xs text-muted">Final decisions require HR approval permission.</p>}
 
    <div className="mt-auto pt-6">
        {edit ? <button className="btn-primary w-full disabled:!bg-blue-300 disabled:!text-white" disabled={!ready}>
        {busy ? 'Saving…' : !f.decision ? 'Choose a decision to continue' : 'Save decision'}
        </button> : <div className="rounded-xl bg-brand-50 px-4 py-3 text-center text-sm text-muted">
        {saved ? 'Saved feedback · Read only' : 'No saved decision · Read only'}
        </div>}
    </div>
 
    </form>
    </Card>
    </div>
    <Notice message={msg} clear={() => T('')}/>
    </>;
}
function Offer({ c, edit }) {
    const [f, F] = useRecord(`offer:${c.id}`, c.m7Offer || { template: 'Agency placement · Full-time', designation: c.offer?.designation || c.job?.title || '', ctc: c.offer?.ctc ?? c.expected_ctc ?? '', joining: c.offer?.joining?.slice(0, 10) || '', location: c.offer?.location || c.location || '', probation: '6 months', validity: 7, terms: c.offer?.terms?.join('\n') || '', status: c.status === 'offer_sent' ? 'Sent to candidate' : c.status === 'offer_declined' ? 'Declined' : 'Draft' }), [reason, R] = useState(''), [msg, T] = useState('');
    const update = (k, v) => F({ ...f, [k]: v }), writable = edit && (can('offers.create') || can('offers.update')) && f.status === 'Draft' && c.status === 'selected', currency = v => '₹' + Math.round(v).toLocaleString('en-IN'), total = Number(f.ctc) || 0;
    const fields = [['designation', 'Designation', 'text'], ['ctc', 'Annual CTC (₹)', 'number'], ['joining', 'Joining date', 'date'], ['location', 'Location', 'text'], ['probation', 'Probation', 'text'], ['validity', 'Offer valid for (days)', 'number']];
    return <>
    <div className="flex flex-wrap justify-end gap-2">
        {['Draft', 'HR Manager approval', 'Approved', 'Sent to candidate', 'Accepted'].map(s => <span key={s} className={`rounded-full border border-line px-3 py-1 text-xs font-semibold ${f.status === s ? 'bg-brand-600 text-white' : 'bg-white text-muted'}`}>
        {s}
        </span>)}
    </div>
    <div className="grid items-start gap-5 xl:grid-cols-2">
    <Card>
    <form className="space-y-4" onSubmit={e => {
            e.preventDefault();
            if (writable) {
                m7Hiring.offer(c.id, { ...f, action: 'submit' }).then(F).then(() => T('Submitted for approval')).catch(() => T('Could not submit offer.'));
            }
        }}>
        {edit ? <label className="label">Template<select className="input" disabled={!writable} value={f.template} onChange={e => update('template', e.target.value)}>
            {['Agency placement · Full-time', 'Direct hiring · Full-time', 'Contract employment'].map(s => <option key={s}>
            {s}
            </option>)}
        </select></label> : <Value label="Template" value={f.template}/>}
    <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([k, l, t]) => edit ? <label key={k} className="label">
        {l}
        <input className="input" type={t} min={t === 'number' ? 1 : undefined} required disabled={!writable} value={f[k]} onChange={e => update(k, e.target.value)}/>
        </label> : <Value key={k} label={l} value={k === 'ctc' && f[k] ? currency(total) : f[k]}/>)}
    </div>
    {edit ? <label className="label">Terms and conditions<textarea className="input" rows={4} required disabled={!writable} value={f.terms} onChange={e => update('terms', e.target.value)}/></label> : <Value label="Terms and conditions" value={f.terms}/>}
    <div className="rounded-xl bg-brand-50 p-4">
    <b>CTC breakup (auto)</b>
        {[['Basic (40%)', .4], ['HRA (20%)', .2], ['Special allowance', .3], ['PF + gratuity', .1]].map(([l, p]) => <div key={l} className="flex justify-between gap-2 py-1 text-sm">
        <span className="text-muted">
        {l}
        </span>
        <b>
        {currency(total * p)}
        </b>
        </div>)}
    </div>
    {edit && <button className="btn-primary w-full" disabled={!writable}>Send for HR Manager approval</button>}
    </form>
        {edit && f.status === 'HR Manager approval' && can('offers.approve') && <div className="mt-4 space-y-3">
        <button className="btn-primary w-full" onClick={() => {
                m7Hiring.offer(c.id, { action: 'approve' }).then(F).then(() => T('Approved and sent to candidate')).catch(() => T('Could not approve offer.'));
            }}>Approve offer</button>
        <textarea className="input" placeholder="Send-back reason" value={reason} onChange={e => R(e.target.value)}/>
        <button className="btn-ghost" disabled={!reason.trim()} onClick={() => {
                m7Hiring.offer(c.id, { action: 'return', reason }).then(F).then(() => T('Returned to draft')).catch(() => T('Could not return offer.'));
            }}>Send back</button>
        </div>}
    </Card>
    <Card>
    <div className="p-3 sm:p-5">
    <div className="flex flex-wrap justify-between gap-2 border-b-2 border-blue-300 pb-4">
    <b className="text-brand-700">
    {demo ? 'Zenith Tech Pvt Ltd' : 'Employer'}
    </b>
    <span className="text-xs text-muted">Ref {c.id}</span>
    </div>
    <div className="mt-6 space-y-4 font-serif leading-relaxed">
    <p>Dear {c.name},</p>
    <p>We are pleased to offer you the position of <b>
    {f.designation}
    </b> at our {f.location} office, with an annual cost to company of <b>
    {currency(total)}
    </b>.</p>
    <p>Your joining date is <b>
    {f.joining || 'Pending'}
    </b>. You will be on probation for {f.probation}. This offer is valid for {f.validity} days.</p>
    <p>
    <b>Terms:</b> 
    {f.terms}
    </p>
    <p>Please accept this offer in the HireIQ candidate portal using your passkey.</p>
    <p className="pt-5">Warm regards,<br />HR Manager</p>
    </div>
    </div>
    </Card>
    </div>
    <Notice message={msg} clear={() => T('')}/>
    </>;
}
function Onboard({ c, edit }) {
    const samples = [['ID proof (Aadhaar / PAN)', 'pan_card.pdf', '29 Nov', 'Verified'], ['Address proof', 'address_proof.pdf', '29 Nov', 'Verified'], ['Education certificates', 'btech_degree.pdf', '29 Nov', 'Verified'], ['Last 3 payslips', 'payslips_aug_oct.pdf', '30 Nov', 'Waiting review'], ['Experience / relieving letter', 'experience_letter.pdf', '30 Nov', 'Rejected'], ['Bank details', 'cancelled_cheque.pdf', '1 Dec', 'Waiting review'], ['Passport photo', 'photo.jpg', '1 Dec', 'Waiting review']];
    const [f, F] = useState({ rows: (c.documents || []).map(d => ({ key: d.key, label: d.label, file: d.file?.name || '—', date: d.uploaded_at?.slice(0, 10) || '—', status: ({ verified: 'Verified', rejected: 'Rejected', uploaded: 'Waiting review', missing: 'Missing' })[d.status], reason: d.reason || '' })), joining: c.offer?.joining?.slice(0, 10) || '', status: c.status === 'joined' ? 'Joined' : 'Awaiting joining' }), [msg, T] = useState('');
    const writable = edit && can('onboarding.update') && c.status === 'offer_accepted', verified = f.rows.filter(r => r.status === 'Verified').length, update = (k, v) => F({ ...f, [k]: v }), change = (i, status, reason = '') => {
        m7Hiring.documents(c.id, { key: f.rows[i].key, status: status.toLowerCase(), reason }).then(() => {
            update('rows', f.rows.map((r, j) => i === j ? { ...r, status, reason } : r));
            T('Document status updated');
        }).catch(() => T('Could not update document.'));
    };
    const colors = { Verified: 'bg-green-100 text-green-700', Rejected: 'bg-red-100 text-red-700', 'Waiting review': 'bg-amber-100 text-amber-700', Missing: 'bg-slate-100 text-slate-600' };
    return <>
    <Card>
    <div className="flex flex-wrap items-center gap-3">
    <b className="text-sm">Documents verified {verified} / {f.rows.length}</b>
    <div className="h-2 min-w-[100px] flex-1 rounded-full bg-brand-100 overflow-hidden">
    <div className="h-full bg-brand-600 rounded-full" style={{ width: `${f.rows.length ? verified / f.rows.length * 100 : 0}%` }}/>
    </div>
    <span className="text-xs text-muted">Candidate re-uploads rejected documents</span>
    </div>
    </Card>
    <Card>
    <div className="overflow-x-auto">
    <table className="w-full min-w-[620px] text-sm">
    <thead className="bg-brand-50 text-xs uppercase text-muted">
    <tr>
        {['Document', 'File', 'Uploaded', 'Status', ...(edit ? ['Action'] : [])].map(s => <th key={s} className="p-3 text-left">
        {s}
        </th>)}
    </tr>
    </thead>
    <tbody>
        {f.rows.map((r, i) => <tr key={r.label} className="border-b border-line">
        <td className="p-3 font-semibold">
        {r.label}
        </td>
        <td className="p-3 text-brand-600 break-all">
        {r.file}
        </td>
        <td className="p-3 whitespace-nowrap">
        {r.date}
        </td>
        <td className="p-3">
        <span className={`rounded-full px-2.5 py-1 text-xs whitespace-nowrap ${colors[r.status]}`}>
        {r.status}
        </span>
        </td>
            {edit && <td className="p-3">
            <div className="flex gap-2">
            <button disabled={!writable || r.status === 'Missing' || r.status === 'Verified'} className="rounded-lg bg-green-100 px-3 py-2 text-xs text-green-700 disabled:opacity-50" onClick={() => change(i, 'Verified')}>Verify</button>
            <button disabled={!writable || r.status === 'Missing'} className="rounded-lg bg-red-100 px-3 py-2 text-xs text-red-700 disabled:opacity-50" onClick={() => {
                    const reason = window.prompt('Enter rejection reason');
                    if (reason?.trim())
                        change(i, 'Rejected', reason.trim());
                }}>Reject</button>
            </div>
            </td>}
        </tr>)}
    </tbody>
    </table>
    </div>
    </Card>
    <Card title="Joining confirmation" right={<span className="rounded-full bg-brand-100 px-3 py-1 text-xs text-brand-700">
        {f.status}
        </span>}>
    <div className="space-y-3">
        {f.rows.filter(r => r.status === 'Rejected').map(r => <div key={r.label} className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        <b>{r.label}:</b> 
        {r.reason}
        </div>)}
    <div className="flex flex-wrap items-end gap-3">
    {edit ? <label className="label w-full sm:w-48">Joining date<input className="input" type="date" disabled={!writable} value={f.joining} onChange={e => update('joining', e.target.value)}/></label> : <Value label="Joining date" value={f.joining}/>} 
        {edit && <div className="flex flex-wrap gap-2 sm:ml-auto">
        <button className="btn-primary whitespace-nowrap" disabled={!writable || !f.joining || !f.rows.length || verified !== f.rows.length || f.status === 'Joined'} onClick={() => {
                update('status', 'Joined');
                T('Joined (demo)');
            }}>Mark as Joined</button>
        <button className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 disabled:opacity-50" disabled={!writable || !f.joining || f.status === 'Not joined'} onClick={() => {
                update('status', 'Not joined');
                T('Not joined (demo)');
            }}>Mark as Not joined</button>
        </div>}
    </div>
    {edit && verified !== f.rows.length && <p className="text-xs text-muted">Verify all documents before marking as joined.</p>}
    </div>
    </Card>
    <Notice message={msg} clear={() => T('')}/>
    </>;
}
