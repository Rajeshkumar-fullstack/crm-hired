// Import questions from an Excel or CSV file (the backend reads and checks the file).
import { useState } from 'react';
import { m4 } from '../../../api/m4Api';
import { errorText } from '../../../api/client';
import { Icon, Modal } from '../../../shared/components/ui';

const COLUMNS = ['question', 'topic', 'level (easy / medium / hard)', 'option_a', 'option_b', 'option_c', 'option_d', 'correct (A–D)', 'marks'];

export default function ImportQuestions({ onClose, onDone }) {
  const [file, setFile] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const pick = (f) => {
    setErr('');
    if (!f) return;
    if (!/\.(xlsx|csv)$/i.test(f.name)) { setErr('Choose an Excel (.xlsx) or CSV file.'); return; }
    if (f.size > 5 * 1024 * 1024) { setErr('The file is larger than 5 MB. Split it into smaller files.'); return; }
    setFile(f);
  };

  const upload = async () => {
    setBusy(true); setErr('');
    try { const r = await m4.importQuestions(file); onDone(r.message || `${r.added} questions added`); }
    catch (e) { setErr(errorText(e, 'Couldn’t import the file. Check the columns and try again.')); }
    finally { setBusy(false); }
  };

  return (
    <Modal title="Import questions" onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!file || busy} onClick={upload}>{busy ? 'Importing…' : 'Import'}</button></>}>
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-brand-200 bg-brand-50 px-4 py-8 text-center"
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
        <Icon name="file-earmark-spreadsheet" className="text-3xl text-brand-600" />
        <span className="font-bold">{file ? file.name : 'Drop an Excel or CSV file here, or click to choose'}</span>
        <span className="text-xs text-muted">Up to 5 MB · duplicates are skipped</span>
        <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => pick(e.target.files[0])} />
      </label>
      <div className="mt-4 text-[13px] font-bold">Columns in this order</div>
      <div className="mt-2 flex flex-wrap gap-1.5">{COLUMNS.map((c) => <span key={c} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{c}</span>)}</div>
      {err && <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" />{err}</div>}
    </Modal>
  );
}
