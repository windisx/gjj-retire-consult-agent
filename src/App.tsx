import { useEffect, useRef, useState } from 'react';
import { BookOpen, ClipboardCheck, Landmark, MessageCircle } from 'lucide-react';
import type { SessionSlots, SpecialCase } from '../api/shared/types.ts';
import { EMPTY_SESSION_SLOTS } from '../api/shared/types.ts';
import { sendChat } from './lib/api.ts';
import ChatPanel from './components/ChatPanel.tsx';
import type { UiMessage } from './components/ChatPanel.tsx';
import ConditionBoard from './components/ConditionBoard.tsx';
import KnowledgeTab from './components/KnowledgeTab.tsx';
import SelfTestDashboard from './components/SelfTestDashboard.tsx';
import { stopAllSpeech } from './components/TtsButton.tsx';

type Tab = 'chat' | 'knowledge' | 'selftest';
type ScalarKey = Exclude<keyof SessionSlots, 'specialCases'>;

const TABS: { id: Tab; label: string; icon: typeof MessageCircle }[] = [
  { id: 'chat', label: '政策咨询', icon: MessageCircle },
  { id: 'knowledge', label: '知识来源与合规说明', icon: BookOpen },
  { id: 'selftest', label: '自测与验收报告', icon: ClipboardCheck },
];

const REJUDGE_MESSAGE = '请根据我更新后的条件，重新判断我能不能办退休销户提取。';

const freshSlots = (): SessionSlots => ({ ...EMPTY_SESSION_SLOTS, specialCases: [] });

export default function App() {
  const [tab, setTab] = useState<Tab>('chat');
  const [elder, setElder] = useState(() => localStorage.getItem('gjj-elder-mode') === '1');
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [slots, setSlots] = useState<SessionSlots>(freshSlots);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<string | undefined>(undefined);
  const slotsRef = useRef<SessionSlots>(freshSlots());
  const busyRef = useRef(false);

  useEffect(() => {
    document.documentElement.classList.toggle('elder-mode', elder);
    localStorage.setItem('gjj-elder-mode', elder ? '1' : '0');
  }, [elder]);

  const handleSend = async (
    text: string,
    opts?: { overrideSlots?: SessionSlots; editedKeys?: (keyof SessionSlots)[] },
  ): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setLoading(true);
    setError(null);
    try {
      const res = await sendChat(text, sessionRef.current, opts?.overrideSlots ?? slotsRef.current);
      sessionRef.current = res.sessionId;
      slotsRef.current = res.updatedSlots;
      setSlots(res.updatedSlots);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.replyText,
          sources: res.citations,
          verdict: res.verdict,
          engineMode: res.engineMode,
          changedFields: res.changedFields.length > 0 ? res.changedFields : (opts?.editedKeys ?? []),
          uncertaintyNotice: res.uncertaintyNotice,
          followUps: res.suggestedFollowUps,
        },
      ]);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : '网络异常，请稍后重试。');
      return false;
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  };

  const handleDemo = async (turns: string[]) => {
    for (const t of turns) {
      const ok = await handleSend(t);
      if (!ok) break;
    }
  };

  const handleEditSlot = (key: ScalarKey, value: string) => {
    const override = { ...slotsRef.current, [key]: value } as SessionSlots;
    void handleSend(REJUDGE_MESSAGE, { overrideSlots: override, editedKeys: [key] });
  };

  const handleEditSpecialCases = (next: SpecialCase[]) => {
    const override = { ...slotsRef.current, specialCases: next };
    void handleSend(REJUDGE_MESSAGE, { overrideSlots: override, editedKeys: ['specialCases'] });
  };

  const handleClear = () => {
    if (busyRef.current) return;
    stopAllSpeech();
    sessionRef.current = undefined;
    slotsRef.current = freshSlots();
    setSlots(freshSlots());
    setMessages([]);
    setError(null);
  };

  return (
    <div
      className="mx-auto flex min-h-screen max-w-6xl flex-col"
      style={{ padding: 'calc(20px * var(--site-space, 1))' }}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Landmark size={40} style={{ color: 'var(--site-accent)' }} />
          <div>
            <h1 className="font-bold">退有所依 · 住房公积金退休销户提取咨询助手</h1>
            <p className="text-sm" style={{ color: 'var(--site-muted)' }}>
              依据官方政策文本 · 结论可溯源 · 官方渠道免费办理
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-pressed={elder}
          onClick={() => setElder((v) => !v)}
          className="flex items-center gap-2 border px-4 py-2 font-semibold"
          style={{
            borderRadius: 'var(--site-radius)',
            borderColor: 'var(--site-accent)',
            background: elder ? 'var(--site-accent)' : 'var(--site-surface)',
            color: elder ? 'var(--site-on-accent)' : 'var(--site-accent)',
          }}
        >
          👴 长辈大字模式：{elder ? '开' : '关'}
        </button>
      </header>

      <nav className="mt-3 flex flex-wrap gap-2" aria-label="页面切换">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="flex items-center gap-2 border px-4 py-2 font-semibold"
            style={{
              borderRadius: 'var(--site-radius)',
              borderColor: 'var(--site-border)',
              background: tab === id ? 'var(--site-accent)' : 'var(--site-surface)',
              color: tab === id ? 'var(--site-on-accent)' : 'var(--site-fg)',
            }}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
      </nav>

      <main className="mt-4 min-h-0 flex-1">
        {tab === 'chat' && (
          <div className="grid gap-4 lg:h-[calc(100vh-250px)] lg:min-h-[420px] lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="h-[68vh] min-h-0 lg:h-auto">
              <ChatPanel
                messages={messages}
                loading={loading}
                error={error}
                onSend={(text) => void handleSend(text)}
                onDemo={(turns) => void handleDemo(turns)}
              />
            </div>
            <ConditionBoard
              slots={slots}
              busy={loading}
              onEditSlot={handleEditSlot}
              onEditSpecialCases={handleEditSpecialCases}
              onClear={handleClear}
            />
          </div>
        )}
        {tab === 'knowledge' && <KnowledgeTab />}
        {tab === 'selftest' && (
          <div className="space-y-4">
            <p
              className="border px-4 py-3 text-sm font-semibold"
              style={{
                borderColor: '#fcd34d',
                background: '#fffbeb',
                color: '#92400e',
                borderRadius: 'var(--site-radius)',
              }}
            >
              验收报告框架占位：通过率汇总、失败案例人工复核记录与报告导出将在 Step 5 完善。下方自测看板可立即运行 55 条用例。
            </p>
            <SelfTestDashboard />
          </div>
        )}
      </main>

      <footer
        className="sticky bottom-0 mt-4 border-t py-2 text-sm"
        style={{
          borderColor: 'var(--site-border)',
          background: 'var(--site-bg)',
          color: 'var(--site-muted)',
        }}
      >
        隐私安全声明：不采集、不保存身份证号与个人账户信息。政策依据以《住房公积金管理条例》及各地公积金中心现行规定为准。
      </footer>
    </div>
  );
}