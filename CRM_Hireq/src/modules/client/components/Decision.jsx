// Approve for the HR interview, or reject with a comment (client portal flow). The comment goes to the
// recruiter and the candidate's timeline; a rejection needs one so the recruiter knows why.
import { useState } from 'react';
import { clientPortal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { Icon, Modal } from '../../../shared/components/ui';

export default function Decision({ c, onDone, size = '' }) {
  const [open, setOpen] = useState(null); // 'approve' | 'reject'
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const reject = open === 'reject';
  const ok = !reject || comment.trim().length >= 10;
  const close = () => { setOpen(null); setComment(''); setErr(''); };
  const save = async () => {
    setBusy(true); setErr('');
    try { const r = await clientPortal.decide(c.id, open, comment.trim()); close(); onDone(r, open); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  if (!c.can_decide) return null;
  return (
    <>
      <button className={`btn-primary ${size}`} onClick={() => setOpen('approve')}><Icon name="check2" />Approve for HR interview</button>
      <button className={`btn-danger ${size}`} onClick={() => setOpen('reject')}><Icon name="x-lg" />Reject</button>
      {open && (
        <Modal title={reject ? `Reject ${c.name}?` : `Approve ${c.name} for the HR interview?`} onClose={close}
          footer={<><button className="btn-ghost" onClick={close}>Cancel</button>
            <button className={reject ? 'btn-danger' : 'btn-primary'} disabled={!ok || busy} onClick={save}>{busy ? 'Saving…' : reject ? 'Reject candidate' : 'Approve'}</button></>}>
          <p className="text-sm text-muted">{reject
            ? 'The recruiter sees your comment. The candidate gets a polite update in their portal, never your comment.'
            : 'The recruiter books the HR interview next. You can see the date under Offers & joinings.'}</p>
          {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">{err}</p>}
          <label className="label mt-4">{reject ? 'Why are you rejecting? (required)' : 'Comment for the recruiter (optional)'}
            <textarea className="input h-28 py-2" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000}
              placeholder={reject ? 'e.g. We need deeper experience with payment systems for this team.' : 'e.g. Strong React work – please book the HR interview this week.'} />
            {reject && <span className={`text-xs font-medium ${comment.trim().length >= 10 ? 'text-green-700' : 'text-muted'}`}>At least 10 characters · {comment.trim().length} now</span>}
          </label>
        </Modal>
      )}
    </>
  );
}
