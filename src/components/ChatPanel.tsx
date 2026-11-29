import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Send } from 'lucide-react';
import type { EngineMode, PolicySource, Verdict } from '../../shared/types.ts';
import SourceCard from './SourceCard.tsx';

export interface UiMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: PolicySource[];
  verdict?: Verdict;
  engineMode?: EngineMode;
}

const VERDICT_COLORS: Record<Verdict, string> = {
  可办理: '#15803d',
  需补充信息: '#b45309',
  暂不能办理: '#b91c1c',
  风险预警: '#b91c1c',
  超出范围拒答: '#6b7280',
  政策解答: '#1d4ed8',
};

const QUICK_QUESTIONS = [
  '我退休了，能把公积金全部取出来吗？',
  '退休提取和离职提取有什么区别？',
  '办理退休提取需要什么材料、多久能办好？',
  '原单位已经没有了，我的公积金账户怎么办？',
];

interface Props {
  messages: UiMessage[];
  loading: boolean;
  error: string | null;
  onSend: (text: string) => void;
}

export default function ChatPanel({ messages, loading, error, onSend }: Props) {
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
      className="flex min-h-0 flex-col border"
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
          <div className="space-y-3">
            <p className="text-lg font-semibold">您好！想了解退休销户提取的哪方面问题？</p>
            <p style={{ color: 'var(--site-muted)' }}>
              可以直接用大白话提问，也可以点下面的常见问题。信息不够时，我会主动问您几个关键条件。
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSend(q)}
                  className="border px-3 py-2 text-left text-base"
                  style={{
                    borderColor: 'var(--site-border)',
                    borderRadius: 'var(--site-radius)',
                    background: 'var(--site-bg)',
                    transition: 'background calc(180ms * var(--site-motion, 1))',
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-4">
          {messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div className="max-w-[85%] space-y-2">
                {m.role === 'assistant' && m.verdict && (
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    <span
                      className="px-2 py-0.5"
                      style={{
                        color: VERDICT_COLORS[m.verdict],
                        border: `1px solid ${VERDICT_COLORS[m.verdict]}`,
                        borderRadius: 'var(--site-radius)',
                      }}
                    >
                      {m.verdict}
                    </span>
                    {m.engineMode === 'rule-fallback' && (
                      <span style={{ color: 'var(--site-muted)' }}>模型暂不可用，已切换规则模板回复</span>
                    )}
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
                {m.sources?.map((s) => <SourceCard key={s.kbId} source={s} />)}
              </div>
            </div>
          ))}
          {loading && (
            <p className="flex items-center gap-2" style={{ color: 'var(--site-muted)' }}>
              <Loader2 size={18} className="animate-spin" />
              正在查阅政策，请稍候…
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