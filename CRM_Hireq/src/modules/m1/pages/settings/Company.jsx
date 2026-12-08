// Company profile and hiring defaults (rule 6: cutoffs, pass marks, offer validity, recording retention).
import { useState } from 'react';
import { settings } from '../../../../api/coreApi';
import { errorText } from '../../../../api/client';
import { can } from '../../../../shared/auth';
import useLoad from '../../../../shared/hooks/useLoad';
import Load from '../../../../shared/components/Load';
import { Card, Icon, Toast } from '../../../../shared/components/ui';
import { ReadOnlyNote } from './SettingsLayout';

const DEFAULTS = [
  ['shortlist_cutoff', 'AI shortlist cutoff', '%', 'CVs at or above this go straight to the shortlist'],
  ['review_min', 'Recruiter review from', '%', 'Between this and the cutoff: a recruiter decides. Below: not qualified'],
  ['aptitude_pass', 'Aptitude pass mark', '%', 'Candidates must score above this'],
  ['round_pass', 'Round 1 / Round 2 pass mark', '%', 'Default for new jobs'],
  ['offer_valid_days', 'Offer valid for', 'days', 'Reminder goes out on day 5'],
  ['retention_days', 'Keep recordings for', 'days', 'Deleted automatically after this (DPDP Act 2023)'],
];

export default function Company() {
  const q = useLoad(() => settings.company());
  return <Load q={q}>{(c) => <CompanyForm key={JSON.stringify(c)} c={c} onSaved={(x) => q.setData(x)} />}</Load>;
}

function CompanyForm({ c, onSaved }) {
  const edit = can('settings.edit');
  const [f, setF] = useState(c);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setD = (k) => (e) => setF({ ...f, defaults: { ...f.defaults, [k]: e.target.value === '' ? '' : Number(e.target.value) } });
  const gstBad = f.gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(f.gst);
  const bandBad = !(f.defaults.review_min < f.defaults.shortlist_cutoff);
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const x = await settings.saveCompany(f); setToast({ kind: 'ok', text: 'Company settings saved' }); onSaved(x); }
    catch (er) { setToast({ kind: 'err', text: errorText(er) }); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <ReadOnlyNote />
      <fieldset disabled={!edit} className="grid gap-5 xl:grid-cols-2">
        <Card title="Company profile">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label sm:col-span-2">Company name<input className="input" value={f.name} onChange={set('name')} required /></label>
            <label className="label">Career site<input className="input" value={f.website} onChange={set('website')} /></label>
            <label className="label">GST number<input className="input uppercase" value={f.gst} onChange={(e) => setF({ ...f, gst: e.target.value.toUpperCase() })} aria-invalid={gstBad} />
              {gstBad && <span className="text-xs font-semibold text-red-700">Should look like 33AABCZ1234F1Z5</span>}</label>
            <label className="label sm:col-span-2">Address<textarea className="input h-20 py-2" value={f.address} onChange={set('address')} /></label>
            <label className="label sm:col-span-2">Time zone<input className="input bg-slate-50" value={f.time_zone} readOnly /><span className="text-xs font-medium text-muted">All times show in IST. Candidates abroad see their own time next to it.</span></label>
            <div className="label sm:col-span-2">Brand
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 flex-none items-center justify-center overflow-hidden rounded-xl border border-line bg-slate-50">{f.logo ? <img src={f.logo} alt="Company logo" className="h-full w-full object-contain" /> : <Icon name="image" className="text-xl text-muted" />}</span>
                <span className="flex-1 text-xs font-medium text-muted">Logo for career page, emails and offer letters · PNG or SVG, up to 1 MB</span>
                {edit && <label className="btn-ghost h-9 cursor-pointer px-3">Upload logo<input type="file" accept="image/png,image/svg+xml" className="sr-only" onChange={(e) => {
                  const file = e.target.files[0]; if (!file) return;
                  if (file.size > 1024 * 1024 || !/png|svg/.test(file.type)) { setToast({ kind: 'err', text: 'Use a PNG or SVG file up to 1 MB.' }); return; }
                  const r = new FileReader(); r.onload = () => setF((x) => ({ ...x, logo: r.result })); r.readAsDataURL(file);
                }} /></label>}
              </div>
            </div>
          </div>
        </Card>
        <Card title="Hiring defaults" right={<span className="text-xs text-muted">Each job can change these</span>}>
          <div className="grid gap-4 sm:grid-cols-2">
            {DEFAULTS.map(([k, l, unit, help]) => (
              <label key={k} className="label">{l}
                <span className="relative"><input className="input pr-12" type="number" min={0} max={unit === '%' ? 100 : 365} value={f.defaults[k]} onChange={setD(k)} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted">{unit}</span></span>
                <span className="text-xs font-medium text-muted">{help}</span>
              </label>
            ))}
          </div>
          {bandBad && <p className="mt-3 text-sm font-semibold text-red-700">“Recruiter review from” must be below the shortlist cutoff.</p>}
        </Card>
      </fieldset>
      {edit && <div className="flex justify-end"><button className="btn-primary" disabled={busy || gstBad || bandBad}><Icon name="check2" />{busy ? 'Saving…' : 'Save changes'}</button></div>}
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
    </form>
  );
}
