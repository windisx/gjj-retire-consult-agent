import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Info, Loader2, Send } from 'lucide-react';
import type { EngineMode, PolicySource, SessionSlots, Verdict } from '../../api/shared/types.ts';
import { SLOT_LABELS } from '../../api/shared/types.ts';
import SourceCard from './SourceCard.tsx';
import TtsButton from './TtsButton.tsx';

export interface UiMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: PolicySource[];
  verdict?: Verdict;
  engineMode?: EngineMode;
  changedFields?: (keyof SessionSlots)[];
  uncertaintyNotice?: string;
  followUps?: string[];
}

const VERDICT_META: Record<Verdict, { badge: string; color: string; bg: string }> = {
  可办理: { badge: '✅ 具备办理条件', color: '#15803d', bg: '#f0fdf4' },
  需补充信息: { badge: '💬 需补充信息', color: '#b45309', bg: '#fffbeb' },
  暂不能办理: { badge: '⚠️ 暂不可办', color: '#b91c1c', bg: '#fef2f2' },
  风险预警: { badge: '🛡️ 防骗预警', color: '#b91c1c', bg: '#fef2f2' },
  超出范围拒答: { badge: '🚫 超出咨询范围', color: '#4b5563', bg: '#f3f4f6' },
  政策解答: { badge: '📖 规则解答', color: '#1d4ed8', bg: '#eff6ff' },
};

const QUICK_QUESTIONS: { label: string; turns: string[] }[] = [
  { label: '老单位倒闭了，退休还能取吗？', turns: ['老单位早就倒闭了，我退休了还能把公积金取出来吗？'] },
  { label: '中介收1500包过，是骗局吗？', turns: ['有中介收我1500块，说包过退休提取，靠谱吗？'] },
  { label: '公积金和养老金是一回事吗？', turns: ['住房公积金和养老金是一回事吗？'] },
  { label: '上海退休，能让子女代办吗？', turns: ['我在上海退休的，腿脚不便，能让子女代办提取吗？'] },
  { label: '武汉缴的公积金怎么取？', turns: ['我在武汉缴的公积金，退休了怎么取？'] },
  {
    label: '体验改口重算：先说条件齐全，再补充有贷款',
    turns: [
      '我在上海缴的公积金，已经退休了，账户封存了，没有公积金贷款也没冻结，能办销户提取吗？',
      '更正一下，我其实还有一笔公积金贷款没还完，请重新判断。',
    ],
  },
];

interface Props {
  messages: UiMessage[];
  loading: boolean;
  error: string | null;
  onSend: (text: string) => void;
  onDemo: (turns: string[]) => void;
}

export default function ChatPanel({ messages, loading, error, onSend, onDemo }: Props) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, loading]);

  const submit = () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    onSend(text);
  };

  return (
    <section
      className="flex h-full min-h-0 flex-col border"
      style={{
        background: 'var(--site-surface)',
        borderColor: 'var(--site-border)',
        borderRadius: 'var(--site-radius)',
      }}
      aria-label="政策咨询对话"
    >
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto"
        style={{ padding: 'calc(16px * var(--site-space, 1))' }}
      >
        {messages.length === 0 && (
          <div
            className="border p-4"
            style={{
              borderColor: 'var(--site-border)',
              borderRadius: 'var(--site-radius)',
              background: 'var(--site-bg)',
            }}
          >
            <p className="text-lg font-bold">您好！我是「退有所依」咨询助手。</p>
            <p className="mt-1" style={{ color: 'var(--site-muted)' }}>
              帮你用大白话弄清退休销户提取：能不能办、卡在哪、依据哪条官方规定。信息不够时我会主动问您几个关键条件。
            </p>
            <p className="mt-3 font-semibold">点击下方按钮，一键体验常见问题：</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  disabled={loading}
                  onClick={() => (q.turns.length > 1 ? onDemo(q.turns) : onSend(q.turns[0]))}
                  className="border px-3 py-2.5 text-left text-base font-semibold disabled:opacity-50"
                  style={{
                    borderColor: 'var(--site-accent)',
                    borderRadius: 'var(--site-radius)',
                    background: 'var(--site-surface)',
                    color: 'var(--site-accent)',
                    transition: 'background calc(180ms * var(--site-motion, 1))',
                  }}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-4 space-y-4">
          {messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div className="max-w-[92%] space-y-2 lg:max-w-[85%]">
                {m.role === 'assistant' && m.verdict && (
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    <span
                      className="px-2.5 py-1"
                      style={{
                        color: VERDICT_META[m.verdict].color,
                        background: VERDICT_META[m.verdict].bg,
                        border: `1px solid ${VERDICT_META[m.verdict].color}`,
                        borderRadius: 'var(--site-radius)',
                      }}
                    >
                      {VERDICT_META[m.verdict].badge}
                    </span>
                    <span style={{ color: 'var(--site-muted)' }}>
                      {m.engineMode === 'rule-fallback'
                        ? '规则模板兜底（模型暂不可用）'
                        : 'Qwen 智能体 + 官方政策库护栏'}
                    </span>
                  </p>
                )}
                {m.role === 'assistant' && m.changedFields && m.changedFields.length > 0 && (
                  <p
                    className="border px-3 py-2 text-sm font-semibold"
                    style={{
                      borderColor: '#bfdbfe',
                      background: '#eff6ff',
                      color: '#1e40af',
                      borderRadius: 'var(--site-radius)',
                    }}
                  >
                    已根据您的新情况重新判断：{m.changedFields.map((k) => SLOT_LABELS[k]).join('、')}
                  </p>
                )}
                <div
                  className="whitespace-pre-wrap px-4 py-3"
                  style={{
                    borderRadius: 'var(--site-radius)',
                    background: m.role === 'user' ? 'var(--site-accent)' : 'var(--site-bg)',
                    color: m.role === 'user' ? 'var(--site-on-accent)' : 'var(--site-fg)',
                    border: m.role === 'user' ? 'none' : '1px solid var(--site-border)',
                  }}
                >
                  {m.content}
                </div>
                {m.role === 'assistant' && (
                  <>
                    <TtsButton text={m.content} />
                    {m.sources && m.sources.length > 0 && (
                      <div className="space-y-2">
                        <p className="font-semibold">📚 政策依据与出处</p>
                        {m.sources.map((s) => <SourceCard key={s.kbId} source={s} />)}
                      </div>
                    )}
                    {m.uncertaintyNotice && (
                      <p
                        className="flex items-start gap-2 border px-3 py-2 text-sm"
                        style={{
                          borderColor: '#fcd34d',
                          background: '#fffbeb',
                          color: '#92400e',
                          borderRadius: 'var(--site-radius)',
                        }}
                      >
                        <Info size={18} className="mt-0.5 shrink-0" />
                        {m.uncertaintyNotice}
                      </p>
                    )}
                    {i === messages.length - 1 && !loading && m.followUps && m.followUps.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {m.followUps.slice(0, 3).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => onSend(f)}
                            className="border px-3 py-1.5 text-sm font-semibold"
                            style={{
                              borderColor: 'var(--site-accent)',
                              color: 'var(--site-accent)',
                              background: 'var(--site-surface)',
                              borderRadius: '999px',
                            }}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <p className="flex items-center gap-2" style={{ color: 'var(--site-muted)' }}>
              <Loader2 size={18} className="animate-spin" />
              正在为您核对官方政策条文…
            </p>
          )}
          {error && (
            <p
              className="flex items-start gap-2 border p-3 text-base"
              role="alert"
              style={{
                borderColor: '#dc2626',
                color: '#b91c1c',
                borderRadius: 'var(--site-radius)',
                background: '#fef2f2',
              }}
            >
              <AlertTriangle size={20} className="mt-1 shrink-0" />
              {error}
            </p>
          )}
        </div>
      </div>
      <div
        className="flex items-end gap-2 border-t"
        style={{ borderColor: 'var(--site-border)', padding: 'calc(12px * var(--site-space, 1))' }}
      >
        <label htmlFor="chat-input" className="sr-only">
          输入您的政策问题
        </label>
        <textarea
          id="chat-input"
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="请输入您的问题，例如：我下个月退休，公积金怎么取？"
          className="min-w-0 flex-1 resize-none border px-3 py-2 text-lg outline-none"
          style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
        />
        <button
          type="button"
          onClick={submit}
          disabled={loading || input.trim().length === 0}
          className="flex items-center gap-2 px-5 py-3 text-lg font-semibold disabled:opacity-50"
          style={{
            background: 'var(--site-accent)',
            color: 'var(--site-on-accent)',
            borderRadius: 'var(--site-radius)',
          }}
        >
          <Send size={20} />
          发送
        </button>
      </div>
    </section>
  );
}