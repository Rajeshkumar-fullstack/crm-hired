// Add / edit one multiple-choice question.
import { useState } from 'react';
import { m4 } from '../../../api/m4Api';
import { errorText } from '../../../api/client';
import { Icon, Modal } from '../../../shared/components/ui';
import { DEFAULT_MARKS as MARKS, TOPICS } from '../constants';

export default function QuestionForm({ question, onClose, onSaved }) {
  const isNew = !question.id;
  const [f, setF] = useState({
    text: question.text || '', topic: question.topic || TOPICS[0], level: question.level || 'medium',
    options: question.options || ['', '', '', ''], correct: question.correct ?? 0, marks: question.marks ?? 2,
  });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const problems = [];
  if (f.text.trim().length < 10) problems.push('Write the question (at least 10 characters).');
  if (f.options.some((o) => !o.trim())) problems.push('Fill in all four answers.');
  if (new Set(f.options.map((o) => o.trim().toLowerCase())).size < 4) problems.push('Each answer must be different.');

  const save = async () => {
    if (problems.length) { setErr(problems[0]); return; }
    setSaving(true); setErr('');
    try {
      const body = { ...f, text: f.text.trim(), options: f.options.map((o) => o.trim()) };
      if (isNew) await m4.createQuestion(body); else await m4.updateQuestion(question.id, body);
      onSaved(isNew);
    } catch (e) { setErr(errorText(e, 'Couldn’t save the question. Please try again.')); } finally { setSaving(false); }
  };

  return (
    <Modal title={isNew ? 'Add question' : 'Edit question'} onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save question'}</button></>}>
      <div className="flex flex-col gap-4">
        <label className="label">Question
          <textarea rows={3} className="input h-auto py-2.5 font-normal" value={f.text} onChange={(e) => set('text', e.target.value)} placeholder="For example: Which number comes next: 3, 9, 27, 81, …?" />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="label">Topic<select className="input" value={f.topic} onChange={(e) => set('topic', e.target.value)}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="label">Difficulty<select className="input" value={f.level} onChange={(e) => { set('level', e.target.value); set('marks', MARKS[e.target.value]); }}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
          <label className="label">Marks<input type="number" min={1} max={10} className="input" value={f.marks} onChange={(e) => set('marks', Number(e.target.value))} /></label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-[13px] font-bold">Answers · choose the correct one</legend>
          {f.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <input type="radio" name="correct" className="h-4 w-4 accent-brand-600" checked={f.correct === i} onChange={() => set('correct', i)} aria-label={`Answer ${'ABCD'[i]} is correct`} />
              <span className="w-5 text-sm font-bold text-muted">{'ABCD'[i]}</span>
              <input className="input" value={o} onChange={(e) => set('options', f.options.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Answer ${'ABCD'[i]}`} />
            </div>
          ))}
        </fieldset>
        {err && <div className="flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"><Icon name="exclamation-circle" />{err}</div>}
      </div>
    </Modal>
  );
}
