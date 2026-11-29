import { useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronUp,
  HandCoins,
  MapPin,
  PersonStanding,
  RotateCcw,
  Snowflake,
  Users,
} from 'lucide-react';
import type { SessionSlots, SpecialCase } from '../../api/shared/types.ts';
import { SLOT_LABELS } from '../../api/shared/types.ts';

const ICONS = {
  city: MapPin,
  retireStatus: PersonStanding,
  accountSealed: Archive,
  hasUnpaidLoan: HandCoins,
  accountFrozen: Snowflake,
  specialCases: Users,
} as const;

type ScalarKey = Exclude<keyof SessionSlots, 'specialCases'>;

const OPTIONS: Record<ScalarKey, string[]> = {
  city: ['北京市', '上海市', '深圳市', '其他城市', '未知'],
  retireStatus: ['已退休', '即将退休未拿证', '未达退休条件', '未知'],
  accountSealed: ['是', '否', '未知'],
  hasUnpaidLoan: ['无', '有', '未知'],
  accountFrozen: ['否', '是', '未知'],
};

const SPECIAL_OPTIONS: SpecialCase[] = ['单位灭失', '异地缴存', '长期封存', '代办'];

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

interface Props {
  slots: SessionSlots;
  busy: boolean;
  onEditSlot: (key: ScalarKey, value: string) => void;
  onEditSpecialCases: (next: SpecialCase[]) => void;
  onClear: () => void;
}

export default function ConditionBoard({ slots, busy, onEditSlot, onEditSpecialCases, onClear }: Props) {
  const keys = Object.keys(SLOT_LABELS) as (keyof SessionSlots)[];
  const knownCount = keys.filter((k) => display(k, slots).known).length;
  const [editing, setEditing] = useState<ScalarKey | null>(null);
  const [open, setOpen] = useState(true);

  return (
    <aside
      className="border p-4 lg:self-start"
      style={{
        background: 'var(--site-surface)',
        borderColor: 'var(--site-border)',
        borderRadius: 'var(--site-radius)',
      }}
      aria-label="条件状态板"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">我的条件一览</h2>
        <button
          type="button"
          className="flex items-center gap-1 border px-2 py-1 text-sm font-semibold lg:hidden"
          style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {open ? '收起' : '展开'}
        </button>
      </div>
      <div className={open ? 'block' : 'hidden lg:block'}>
        <p className="mt-1 text-sm" style={{ color: 'var(--site-muted)' }}>
          已确认 {knownCount} / {keys.length} 项。点击任意条件即可修改，助手会自动按新条件重新判断。
        </p>
        <ul className="mt-3 space-y-2">
          {keys.map((key) => {
            const Icon = ICONS[key];
            const { text, known } = display(key, slots);
            return (
              <li
                key={key}
                className="border p-2"
                style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-base">
                    <Icon size={18} style={{ color: 'var(--site-accent)' }} />
                    {SLOT_LABELS[key]}
                  </span>
                  {key === 'specialCases' ? (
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
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditing((cur) => (cur === key ? null : (key as ScalarKey)))}
                      className="shrink-0 px-2 py-0.5 text-sm font-semibold underline decoration-dotted disabled:opacity-50"
                      style={{
                        borderRadius: 'var(--site-radius)',
                        background: known ? 'var(--site-accent)' : 'var(--site-bg)',
                        color: known ? 'var(--site-on-accent)' : 'var(--site-muted)',
                        border: known ? 'none' : '1px dashed var(--site-border)',
                      }}
                      aria-label={`修改${SLOT_LABELS[key]}`}
                    >
                      {text} ▾
                    </button>
                  )}
                </div>
                {key !== 'specialCases' && editing === key && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {OPTIONS[key as ScalarKey].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditing(null);
                          onEditSlot(key as ScalarKey, opt);
                        }}
                        className="border px-2 py-1 text-sm font-semibold disabled:opacity-50"
                        style={{
                          borderColor: 'var(--site-accent)',
                          borderRadius: 'var(--site-radius)',
                          background: slots[key as ScalarKey] === opt ? 'var(--site-accent)' : 'var(--site-surface)',
                          color: slots[key as ScalarKey] === opt ? 'var(--site-on-accent)' : 'var(--site-accent)',
                        }}
                      >
                        {opt === '未知' ? '待确认' : opt}
                      </button>
                    ))}
                  </div>
                )}
                {key === 'specialCases' && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {SPECIAL_OPTIONS.map((opt) => {
                      const active = slots.specialCases.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onEditSpecialCases(
                              active
                                ? slots.specialCases.filter((s) => s !== opt)
                                : [...slots.specialCases, opt],
                            )
                          }
                          className="border px-2 py-1 text-sm font-semibold disabled:opacity-50"
                          style={{
                            borderColor: 'var(--site-accent)',
                            borderRadius: 'var(--site-radius)',
                            background: active ? 'var(--site-accent)' : 'var(--site-surface)',
                            color: active ? 'var(--site-on-accent)' : 'var(--site-accent)',
                          }}
                          aria-pressed={active}
                        >
                          {active ? '✓ ' : ''}{opt}
                        </button>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          disabled={busy}
          onClick={onClear}
          className="mt-3 flex w-full items-center justify-center gap-2 border px-3 py-2 font-semibold disabled:opacity-50"
          style={{
            borderColor: 'var(--site-danger)',
            color: 'var(--site-danger)',
            background: 'var(--site-surface)',
            borderRadius: 'var(--site-radius)',
          }}
        >
          <RotateCcw size={18} />
          清空重新咨询
        </button>
        <p className="mt-3 text-sm" style={{ color: 'var(--site-muted)' }}>
          隐私安全声明：不采集、不保存身份证号与个人账户信息。
        </p>
      </div>
    </aside>
  );
}