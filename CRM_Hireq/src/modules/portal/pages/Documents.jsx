// Candidate: joining documents. HR marks each one Verified or Rejected; a rejected one is uploaded again (6.4).
import { useState } from 'react';
import { portal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import StateView from '../../../shared/components/StateView';
import { Badge, Card, Icon, PageHeader } from '../../../shared/components/ui';
import { dayYear } from '../../../shared/utils/when';

const STATE = { missing: ['To upload', 'mut'], uploaded: ['Waiting for HR', 'info'], verified: ['Verified', 'ok'], rejected: ['Rejected', 'err'] };

export default function Documents() {
  const q = useLoad(() => portal.documents(), [], () => false);
  const put = (next) => q.setData((now) => now.map((x) => (x.id === next.id ? next : x)));
  return (
    <>
      <PageHeader title="Joining documents" sub="Upload each document once. The HR team checks them before you join." />
      <Load q={q}>{(list) => (list.length ? list.map((a) => (
        <Card key={a.id} title={a.job.title} right={<span className="text-sm font-semibold text-muted">{a.documents.filter((d) => d.status === 'verified').length} of {a.documents.length} verified</span>}>
          {a.joining && <p className="mb-3 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900"><Icon name="calendar-check" /> {a.joined ? 'You joined on' : 'Your joining date is'} <b>{dayYear(a.joining)}</b></p>}
          <ul className="divide-y divide-line">{a.documents.map((d) => <Row key={d.key} app={a} d={d} onSaved={put} />)}</ul>
          {!a.joined && <p className="mt-4 text-xs text-muted">PDF, JPG or PNG, up to {a.rules.max_mb} MB each.</p>}
        </Card>
      )) : <StateView kind="empty" heading="No documents needed yet" sub="Your document list opens after you accept an offer." />)}</Load>
    </>
  );
}

function Row({ app, d, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const upload = async (e) => {
    const f = e.target.files[0];
    e.target.value = ''; // the same file can be picked again
    if (!f) return;
    if (!app.rules.types.includes(f.name.split('.').pop().toLowerCase())) { setErr('Upload a PDF, JPG or PNG file.'); return; }
    if (f.size > app.rules.max_mb * 1048576) { setErr(`The file is larger than ${app.rules.max_mb} MB.`); return; }
    setBusy(true); setErr('');
    try { onSaved(await portal.uploadDocument(app.id, d.key, f)); } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  const text = busy ? 'Uploading…' : { missing: 'Upload', rejected: 'Upload again', uploaded: 'Replace' }[d.status];
  return (
    <li className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-bold">{d.label}</span><Badge kind={STATE[d.status][1]}>{STATE[d.status][0]}</Badge></div>
        {d.file && <p className="mt-1 truncate text-xs text-muted">{d.file.name} · {dayYear(d.uploaded_at)}</p>}
        {d.reason && <p className="mt-1 text-sm text-red-700">{d.reason}</p>}
        {err && <p role="alert" className="mt-1 text-sm font-semibold text-red-700">{err}</p>}
      </div>
      {d.status !== 'verified' && !app.joined && (
        <label className={`${d.status === 'uploaded' ? 'btn-ghost' : 'btn-primary'} relative cursor-pointer focus-within:ring-2 focus-within:ring-brand-200 ${busy ? 'pointer-events-none opacity-60' : ''}`}>
          <Icon name="upload" />{text}<span className="sr-only"> {d.label}</span>
          <input type="file" className="sr-only" disabled={busy} accept={app.rules.types.map((t) => `.${t}`).join(',')} onChange={upload} />
        </label>
      )}
    </li>
  );
}
