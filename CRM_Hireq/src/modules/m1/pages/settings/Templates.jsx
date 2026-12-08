// Message templates (email / WhatsApp). Messages carry links only: never an OTP, password or score.
import { useRef, useState } from 'react';
import { settings } from '../../../../api/coreApi';
import { errorText } from '../../../../api/client';
import { can, currentUser } from '../../../../shared/auth';
import useLoad from '../../../../shared/hooks/useLoad';
import Load from '../../../../shared/components/Load';
import { Badge, Card, Icon, Toast } from '../../../../shared/components/ui';
import { ReadOnlyNote } from './SettingsLayout';

const VARS = ['[name]', '[job]', '[portal_link]', '[company]'];
const BAD = /\b(otp|one[- ]time password|password|passcode|score|\[score\])\b/i;
const SAMPLE = { '[name]': 'Priya', '[job]': 'Senior React Developer', '[portal_link]': 'https://careers.zenithtech.example/portal', '[company]': 'Zenith Tech' };

export default function Templates() {
  const q = useLoad(() => settings.templates());
  const [id, setId] = useState(null);
  return (
    <Load q={q}>{(list) => {
      const t = list.find((x) => x.id === id) || list[0];
      return (
        <div className="grid gap-5 xl:grid-cols-[280px_1fr]">
          <ul className="card flex flex-col gap-1 p-2!">
            {list.map((x) => (
              <li key={x.id}><button onClick={() => setId(x.id)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-bold ${x.id === t.id ? 'bg-brand-50 text-brand-700' : 'hover:bg-slate-50'}`}>
                {x.name}<span className="flex gap-1">{x.channels.map((c) => <Icon key={c} name={c === 'email' ? 'envelope' : 'whatsapp'} className="text-muted" />)}</span></button></li>
            ))}
          </ul>
          <Editor key={t.id} t={t} onSaved={(x) => q.setData((l) => l.map((y) => (y.id === x.id ? x : y)))} />
        </div>
      );
    }}</Load>
  );
}

function Editor({ t, onSaved }) {
  const edit = can('settings.edit');
  const [f, setF] = useState({ subject: t.subject, body: t.body, channels: t.channels });
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const area = useRef(null);
  const lastFocus = useRef('body');
  const bad = BAD.test(`${f.subject} ${f.body}`);
  const noLink = !f.body.includes('[portal_link]');
  const insert = (v) => {
    const k = lastFocus.current; const el = k === 'body' ? area.current : document.getElementById('tpl-subject');
    const s = el?.selectionStart ?? f[k].length; const e = el?.selectionEnd ?? s;
    setF({ ...f, [k]: f[k].slice(0, s) + v + f[k].slice(e) });
  };
  const preview = (s) => VARS.reduce((x, v) => x.split(v).join(SAMPLE[v]), s);
  const save = async () => { setBusy(true); try { onSaved(await settings.saveTemplate(t.id, f)); setToast({ kind: 'ok', text: 'Template saved' }); } catch (e) { setToast({ kind: 'err', text: errorText(e) }); } finally { setBusy(false); } };
  const test = async () => { try { const r = await settings.testTemplate(t.id); setToast({ kind: 'ok', text: `Test sent to ${r.sent_to || currentUser().email}` }); } catch (e) { setToast({ kind: 'err', text: errorText(e) }); } };
  const ch = (c) => setF({ ...f, channels: f.channels.includes(c) ? f.channels.filter((x) => x !== c) : [...f.channels, c] });
  return (
    <div className="flex flex-col gap-4">
      <ReadOnlyNote />
      <Card title={t.name} right={<div className="flex gap-2">{['email', 'whatsapp'].map((c) => <button key={c} type="button" disabled={!edit} className={f.channels.includes(c) ? 'chip-on' : 'chip-off'} onClick={() => ch(c)} aria-pressed={f.channels.includes(c)}>{c === 'email' ? 'Email' : 'WhatsApp'}</button>)}</div>}>
        <div className="flex flex-col gap-4">
          {f.channels.includes('email') && <label className="label">Subject<input id="tpl-subject" className="input" value={f.subject} disabled={!edit} onFocus={() => { lastFocus.current = 'subject'; }} onChange={(e) => setF({ ...f, subject: e.target.value })} /></label>}
          <label className="label">Message<textarea ref={area} className="input h-44 py-2.5 leading-relaxed" value={f.body} disabled={!edit} onFocus={() => { lastFocus.current = 'body'; }} onChange={(e) => setF({ ...f, body: e.target.value })} /></label>
          {edit && <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-muted">Insert:{VARS.map((v) => <button key={v} type="button" className="chip-off font-mono" onClick={() => insert(v)}>{v}</button>)}</div>}
          {bad && <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-octagon" /> Messages carry links only. Remove the OTP, password or score – the candidate sees details after signing in to the portal.</p>}
          {!bad && noLink && <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-800"><Icon name="link-45deg" /> Add [portal_link] so the candidate can open the details in their portal.</p>}
        </div>
      </Card>
      <Card title="Preview" right={<Badge kind="mut">Sample data</Badge>}>
        {f.channels.includes('email') && <div className="mb-2 text-sm"><span className="text-muted">Subject:</span> <b>{preview(f.subject)}</b></div>}
        <div className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-relaxed">{preview(f.body)}</div>
      </Card>
      <div className="flex flex-wrap justify-end gap-2.5">
        <button className="btn-ghost" onClick={test}><Icon name="send" />Send test to me</button>
        {edit && <button className="btn-primary" disabled={busy || bad || noLink} onClick={save}><Icon name="check2" />{busy ? 'Saving…' : 'Save template'}</button>}
      </div>
      {toast && <Toast kind={toast.kind} onClose={() => setToast(null)}>{toast.text}</Toast>}
    </div>
  );
}
