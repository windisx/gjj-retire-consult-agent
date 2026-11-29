import { Archive, HandCoins, MapPin, PersonStanding, Snowflake, Users } from 'lucide-react';
import type { SessionSlots } from '../../shared/types.ts';
import { SLOT_LABELS } from '../../shared/types.ts';

const ICONS = {
  city: MapPin,
  retireStatus: PersonStanding,
  accountSealed: Archive,
  hasUnpaidLoan: HandCoins,
  accountFrozen: Snowflake,
  specialCases: Users,
} as const;

function display(key: keyof SessionSlots, slots: SessionSlots): { text: string; known: boolean } {
  if (key === 'specialCases') {
    return slots.specialCases.length > 0
      ? { text: slots.specialCases.join('、'), known: true }
      : { text: '待确认', known: false };
  }
  const v = slots[key];
  if (v === '未知') return { text: '待确认', known: false };
  return { text: v, known: true };
}

export default function ConditionBoard({ slots }: { slots: SessionSlots }) {
  const keys = Object.keys(SLOT_LABELS) as (keyof SessionSlots)[];
  const knownCount = keys.filter((k) => display(k, slots).known).length;
  return (
    <aside
      className="border p-4"
      style={{
        background: 'var(--site-surface)',
        borderColor: 'var(--site-border)',
        borderRadius: 'var(--site-radius)',
      }}
      aria-label="条件状态板"
    >
      <h2 className="text-lg font-bold">我的条件一览</h2>
      <p className="text-sm" style={{ color: 'var(--site-muted)' }}>
        已确认 {knownCount} / {keys.length} 项。条件有变化，直接在对话里告诉助手，结论会随之更新。
      </p>
      <ul className="mt-3 space-y-2">
        {keys.map((key) => {
          const Icon = ICONS[key];
          const { text, known } = display(key, slots);
          return (
            <li
              key={key}
              className="flex items-center justify-between gap-2 border p-2"
              style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
            >
              <span className="flex items-center gap-2 text-base">
                <Icon size={18} style={{ color: 'var(--site-accent)' }} />
                {SLOT_LABELS[key]}
              </span>
              <span
                className="shrink-0 px-2 py-0.5 text-sm font-semibold"
                style={{
                  borderRadius: 'var(--site-radius)',
                  background: known ? 'var(--site-accent)' : 'var(--site-bg)',
                  color: known ? 'var(--site-on-accent)' : 'var(--site-muted)',
                  border: known ? 'none' : '1px dashed var(--site-border)',
                }}
              >
                {text}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm" style={{ color: 'var(--site-muted)' }}>
        本助手不记录您的身份证号、银行账号等个人信息。
      </p>
    </aside>
  );
}