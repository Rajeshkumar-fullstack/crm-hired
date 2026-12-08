// Bulk CV upload for an open job: every CV gets an AI match score (shortlist / review / not qualified).
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { candidatesApi } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { Icon, Modal } from '../../../shared/components/ui';

export default function BulkUpload({ j, onClose, onDone }) {
  const input = useRef(null);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const pick = (list) => setFiles([...list].map((f) => ({ name: f.name, size: f.size })));
  const go = async () => {
    setBusy(true); setErr('');
    try { setRes(await candidatesApi.bulkUpload(j.id, files)); onDone(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal title={`Upload CVs · ${j.title}`} onClose={onClose} footer={res ? <Link className="btn-primary" to={`/candidates?job=${j.id}`}>See candidates</Link> : <><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!files.length || busy || files.some((f) => f.size > 5 * 1024 * 1024)} onClick={go}>{busy ? 'Uploading…' : `Upload ${files.length || ''} CV${files.length === 1 ? '' : 's'}`}</button></>}>
      {err && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{err}</p>}
      {res ? (
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-2xl text-green-700"><Icon name="check-lg" /></span>
          <b className="text-lg">{res.uploaded} CVs uploaded · AI screening started</b>
          <p className="text-sm text-muted">{res.shortlisted} shortlisted · {res.review} for your review · {res.not_qualified} not qualified{res.skipped ? ` · ${res.skipped} skipped (not PDF or Word)` : ''}</p>
        </div>
      ) : (
        <>
          <button type="button" onClick={() => input.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50 px-4 py-8 text-center">
            <Icon name="cloud-arrow-up" className="text-3xl text-brand-600" /><b>Drop CVs here or choose files</b><span className="text-xs text-muted">PDF or Word · up to 50 files · 5 MB each</span>
          </button>
          <input ref={input} type="file" multiple accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => pick(e.target.files)} data-testid="cv-files" />
          {!!files.length && <ul className="mt-3 max-h-40 overflow-y-auto text-sm">{files.map((f) => <li key={f.name} className="flex justify-between border-b border-line py-1.5"><span className="truncate">{f.name}</span>{f.size > 5 * 1024 * 1024 && <span className="text-xs font-bold text-red-700">Over 5 MB</span>}</li>)}</ul>}
          <p className="mt-3 text-xs text-muted">Duplicate CVs (same email or phone) link to the existing profile. Each CV gets an AI match score with reasons.</p>
        </>
      )}
    </Modal>
  );
}
