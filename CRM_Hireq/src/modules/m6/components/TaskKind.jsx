// Small label for a Round 2 task type: icon + text (never colour alone).
import { Icon } from '../../../shared/components/ui';
import { KIND } from '../constants';

export default function TaskKind({ kind, compact = false }) {
  const k = KIND[kind] || KIND.coding;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700" title={compact ? k.label : undefined}>
      <Icon name={k.icon} />{compact ? <span className="sr-only">{k.label}</span> : k.label}
    </span>
  );
}

export function DemoJudgeNote({ judge }) {
  if (judge !== 'demo') return null;
  return (
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
      <Icon name="info-circle" /> Demo mode: results come from sample data, not a real Judge0 run. The code is not executed.
    </p>
  );
}
