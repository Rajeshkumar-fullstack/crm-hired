// Settings tabs: Integrations, Notification settings, Subscription.
import { useState } from 'react';
import { settings } from '../../../../api/coreApi';
import { errorText } from '../../../../api/client';
import { can } from '../../../../shared/auth';
import useLoad from '../../../../shared/hooks/useLoad';
import Load from '../../../../shared/components/Load';
import { Badge, Card, Icon, Toast } from '../../../../shared/components/ui';
import { dayYear, rupees } from '../../../../shared/utils/when';
import { ReadOnlyNote } from './SettingsLayout';

const LOGO = { outlook: 'microsoft', google_calendar: 'calendar3', teams: 'microsoft-teams', meet: 'camera-video', whatsapp: 'whatsapp', brevo: 'envelope-at', naukri: 'briefcase', linkedin: 'linkedin', indeed: 'search' };

export function Integrations() {
  const q = useLoad(() => settings.integrations());
  const [toast, setToast] = useState(null);
  const flip = async (x) => {
    try { const r = await settings.setIntegration(x.key, !x.connected); q.setData((l) => l.map((y) => (y.key === r.key ? r : y))); setToast({ kind: 'ok', text: `${r.name} ${r.connected ? 'connected' : 'disconnected'}` }); }
    catch (e) { setToast({ kind: 'err', text: errorText(e) }); }
  };
  return (
    <>
      <ReadOnlyNote />
      <Load q={q}>{(list) => (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((x) => (
            <div key={x.key} className="card flex items-start gap-3">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-ctl bg-brand-50 text-xl text-brand-600"><Icon name={LOGO[x.key] || 'plug'} /></span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-bold">{x.name}{x.connected ? <Badge kind="ok">Connected</Badge> : <Badge kind="mut">Not connected</Badge>}</div>
                <p className="mt-0.5 text-xs text-muted">{x.about}</p>
                {can('settings.edit') && <button className={`mt-3 h-9 ${x.connected ? 'btn-ghost' : 'btn-primary'}`} onClick={() => flip(x)}>{x.connected ? 'Disconnect' : 'Connect'}</button>}
              </div>
            </div>
          ))}
        </div>
      )}</Load>
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
    </>
  );
}

const PREFS = [
  ['email_digest', 'Daily email digest', 'One email each morning with links to what needs you'],
  ['integrity_flags', 'Integrity flags', 'When a test freezes or ends after violations'],
  ['client_feedback', 'Client feedback', 'When a client approves or rejects a shared candidate'],
  ['offer_expiry', 'Offer expiry', 'Two days before an offer runs out'],
  ['daily_management_email', 'Management summary', 'Daily hiring numbers for Management'],
];
export function NotifySettings() {
  const q = useLoad(() => settings.notifyPrefs());
  const [toast, setToast] = useState(null);
  const flip = async (k) => {
    try { q.setData(await settings.saveNotifyPrefs({ ...q.data, [k]: !q.data[k] })); setToast({ kind: 'ok', text: 'Notification settings saved' }); }
    catch (e) { setToast({ kind: 'err', text: errorText(e) }); }
  };
  return (
    <Load q={q}>{(p) => (
      <Card title="What we tell you" right={<span className="text-xs text-muted">In-app always on · email carries links only</span>}>
        <ul className="divide-y divide-line">
          {PREFS.map(([k, l, s]) => (
            <li key={k} className="flex items-center justify-between gap-4 py-3.5">
              <div><div className="font-bold">{l}</div><div className="text-xs text-muted">{s}</div></div>
              <button role="switch" aria-checked={!!p[k]} aria-label={l} onClick={() => flip(k)} className={`relative h-7 w-12 flex-none rounded-full transition ${p[k] ? 'bg-brand-600' : 'bg-slate-300'}`}><span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${p[k] ? 'left-6' : 'left-1'}`} /></button>
            </li>
          ))}
        </ul>
        {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
      </Card>
    )}</Load>
  );
}

export function Subscription() {
  const q = useLoad(() => settings.subscription());
  return (
    <Load q={q}>{(s) => (
      <>
        <div className="grid gap-3.5 md:grid-cols-3">
          {s.plans.map((p) => (
            <div key={p.key} className={`card flex flex-col gap-1.5 ${p.key === s.plan ? 'border-2 border-brand-600' : ''}`}>
              <div className="flex items-center justify-between"><b className="text-lg">{p.name}</b>{p.key === s.plan && <Badge kind="info">Current plan</Badge>}</div>
              <div className="text-2xl font-extrabold">{p.price ? <>{rupees(p.price)}<span className="text-sm font-semibold text-muted"> / month</span></> : 'Talk to us'}</div>
              <p className="text-sm text-muted">{p.about}</p>
            </div>
          ))}
        </div>
        <Card title="Usage this month">
          <ul className="flex flex-col gap-4">
            {s.usage.map((x) => { const pct = Math.min(100, Math.round((x.used / x.of) * 100)); return (
              <li key={x.label}><div className="mb-1.5 flex justify-between text-sm"><b>{x.label}</b><span className="text-muted">{x.used.toLocaleString('en-IN')} of {x.of.toLocaleString('en-IN')}</span></div>
                <div className="h-2.5 rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={x.label}><div className={`h-2.5 rounded-full ${pct > 85 ? 'bg-amber-500' : 'bg-brand-600'}`} style={{ width: `${pct}%` }} /></div></li>
            ); })}
          </ul>
        </Card>
        <div className="card flex flex-wrap items-center gap-3"><Icon name="microsoft" className="text-2xl text-brand-600" /><div className="flex-1 text-sm"><b>Billed through {s.billed_by}</b><p className="text-muted">Next invoice {rupees(s.next_invoice.amount)} on {dayYear(s.next_invoice.on)} · GST included. Plan changes are made in the Marketplace.</p></div>
          <a className="btn-ghost" href="https://azuremarketplace.microsoft.com/" target="_blank" rel="noreferrer"><Icon name="box-arrow-up-right" />Open in Marketplace</a></div>
      </>
    )}</Load>
  );
}
