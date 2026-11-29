import { useState } from 'react';
import { ClipboardCheck, Landmark, MessageCircle } from 'lucide-react';
import type { SessionSlots } from '../shared/types.ts';
import { EMPTY_SESSION_SLOTS } from '../shared/types.ts';
import { sendChat } from './lib/api.ts';
import ChatPanel from './components/ChatPanel.tsx';
import type { UiMessage } from './components/ChatPanel.tsx';
import ConditionBoard from './components/ConditionBoard.tsx';
import SelfTestDashboard from './components/SelfTestDashboard.tsx';

export default function App() {
  const [tab, setTab] = useState<'chat' | 'selftest'>('chat');
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [slots, setSlots] = useState<SessionSlots>({ ...EMPTY_SESSION_SLOTS, specialCases: [] });
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSend = async (text: string) => {
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setLoading(true);
    setError(null);
    try {
      const res = await sendChat(text, sessionId, slots);
      setSessionId(res.sessionId);
      setSlots(res.updatedSlots);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.replyText,
          sources: res.citations,
          verdict: res.verdict,
          engineMode: res.engineMode,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : '网络异常，请稍后重试。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col" style={{ padding: 'calc(24px * var(--site-space, 1))' }}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Landmark size={40} style={{ color: 'var(--site-accent)' }} />
          <div>
            <h1 className="font-bold">公积金退休销户提取咨询助手</h1>
            <p className="text-sm" style={{ color: 'var(--site-muted)' }}>
              依据官方政策文本 · 结论可溯源 · 官方渠道免费办理
            </p>
          </div>
        </div>
        <nav className="flex gap-2" aria-label="页面切换">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className="flex items-center gap-2 border px-4 py-2 font-semibold"
            style={{
              borderRadius: 'var(--site-radius)',
              borderColor: 'var(--site-border)',
              background: tab === 'chat' ? 'var(--site-accent)' : 'var(--site-surface)',
              color: tab === 'chat' ? 'var(--site-on-accent)' : 'var(--site-fg)',
            }}
          >
            <MessageCircle size={20} />
            对话咨询
          </button>
          <button
            type="button"
            onClick={() => setTab('selftest')}
            className="flex items-center gap-2 border px-4 py-2 font-semibold"
            style={{
              borderRadius: 'var(--site-radius)',
              borderColor: 'var(--site-border)',
              background: tab === 'selftest' ? 'var(--site-accent)' : 'var(--site-surface)',
              color: tab === 'selftest' ? 'var(--site-on-accent)' : 'var(--site-fg)',
            }}
          >
            <ClipboardCheck size={20} />
            自测看板
          </button>
        </nav>
      </header>

      <main className="mt-4 min-h-0 flex-1">
        {tab === 'chat' ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]" style={{ height: 'calc(100vh - 160px)' }}>
            <ChatPanel messages={messages} loading={loading} error={error} onSend={handleSend} />
            <ConditionBoard slots={slots} />
          </div>
        ) : (
          <SelfTestDashboard />
        )}
      </main>

      <footer className="mt-4 text-sm" style={{ color: 'var(--site-muted)' }}>
        政策依据以《住房公积金管理条例》及各地公积金中心现行规定为准；本助手不采集个人身份证号与账户信息。
      </footer>
    </div>
  );
}