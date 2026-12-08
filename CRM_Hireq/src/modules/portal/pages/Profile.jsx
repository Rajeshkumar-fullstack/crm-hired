// Candidate: own profile (read and update), sign-in, and privacy (DPDP Act 2023: download or delete my data).
import { useState } from 'react';
import { portal } from '../../../api/coreApi';
import { errorText } from '../../../api/client';
import { createPasskey } from '../../../shared/passkey';
import useLoad from '../../../shared/hooks/useLoad';
import Load from '../../../shared/components/Load';
import PasskeySheet from '../../../shared/components/PasskeySheet';
import { Badge, Card, Icon, Modal, PageHeader, Toast } from '../../../shared/components/ui';
import { dayYear, yrs } from '../../../shared/utils/when';

export default function Profile() {
  const q = useLoad(() => portal.profile());
  const [toast, setToast] = useState(null);
  const [del, setDel] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const say = (text, kind = 'ok') => setToast({ kind, text });
  const download = async () => {
    try {
      const d = await portal.exportData();
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
      a.download = 'my-zenith-tech-data.json'; a.click(); URL.revokeObjectURL(a.href);
      say('Your data was downloaded');
    } catch (e) { say(errorText(e), 'err'); }
  };
  const remove = async () => {
    setBusy(true);
    try { const r = await portal.requestDelete(); setDel(false); say(`Request received. Your data is deleted within ${r.within_days} days.`); }
    catch (e) { say(errorText(e), 'err'); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="My profile" sub="Keep your details up to date. Changes apply to all your applications." />
      <Load q={q}>{(me) => (
        <>
          <Details me={me} onSaved={(next) => { q.setData(next); say('Profile saved'); }} />
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="From your CV">
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div><dt className="text-xs text-muted">Experience</dt><dd className="font-bold">{yrs(me.experience)}</dd></div>
                <div><dt className="text-xs text-muted">Education</dt><dd className="font-bold">{me.education}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">{me.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div>
            </Card>
            <Card title="Sign-in and privacy">
              <p className="text-sm">{me.passkey ? <><Icon name="fingerprint" className="text-green-700" /> Password and passkey</> : <><Icon name="key" /> Password only. You need a passkey to accept an offer.</>}</p>
              {me.consent?.data && <p className="mt-1 text-sm text-muted">You agreed to the use of your data on {dayYear(me.consent.at)}. Recordings are deleted after 90 days.</p>}
              <div className="mt-4 flex flex-wrap gap-2.5">
                {!me.passkey && <button className="btn-primary" onClick={() => setSheet(true)}><Icon name="fingerprint" />Add a passkey</button>}
                <button className="btn-ghost" onClick={download}><Icon name="download" />Download my data</button>
                <button className="btn-danger" onClick={() => setDel(true)}><Icon name="trash" />Ask to delete my data</button>
              </div>
            </Card>
          </div>
        </>
      )}</Load>
      {sheet && <PasskeySheet kind="candidate" mode="confirm" title="Add a passkey" name={q.data?.name} onClose={() => setSheet(false)}
        onDone={async () => { q.setData(await portal.addPasskey(await createPasskey())); setSheet(false); say('Passkey added'); }} />}
      {del && (
        <Modal title="Delete my data?" onClose={() => setDel(false)} footer={<><button className="btn-ghost" onClick={() => setDel(false)}>Keep my data</button><button className="btn-danger" disabled={busy} onClick={remove}>Yes, delete my data</button></>}>
          <p className="text-sm">We delete your CV, test and interview recordings and your profile, and stop every open application. Records the law requires us to keep (like an accepted offer) stay until their legal period ends.</p>
        </Modal>
      )}
      {toast && <Toast autoClose={toast.kind === 'ok'} kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
    </>
  );
}

function Details({ me, onSaved }) {
  const [f, setF] = useState({ phone: me.phone, location: me.location, notice_days: String(me.notice_days), lakhs: String(me.expected_ctc / 100000) });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { onSaved(await portal.saveProfile({ phone: f.phone, location: f.location, notice_days: Number(f.notice_days), expected_ctc: Math.round(Number(f.lakhs) * 100000) })); }
    catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  return (
    <Card title={me.name}>
      <p className="-mt-2 mb-4 text-sm text-muted">{me.email}</p>
      <form onSubmit={save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Mobile number<input className="input" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} required /></label>
          <label className="label">City<input className="input" value={f.location} onChange={set('location')} required /></label>
          <label className="label">Notice period (days)<input className="input" type="number" min="0" max="180" value={f.notice_days} onChange={set('notice_days')} required /></label>
          <label className="label">Expected salary (₹ lakhs per year)<input className="input" type="number" min="1" step="any" value={f.lakhs} onChange={set('lakhs')} required /></label>
        </div>
        {err && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{err}</p>}
        <button className="btn-primary mt-4" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Card>
  );
}
