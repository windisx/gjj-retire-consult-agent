import { useState } from 'react';
import { Calculator, CheckCircle2, ClipboardCheck, FlaskConical, Play, XCircle, Zap } from 'lucide-react';
import type { ChatResponse } from '../../api/shared/types.ts';
import { sendChat } from '../lib/api.ts';
import { EVAL_CASES, EVAL_CATEGORY_LABELS, QWEN_PICK_IDS } from '../tests/evalDataset.ts';
import type { EvalCategory } from '../tests/evalDataset.ts';
import { checkExpect, citationsTraceable, runAllRuleCases, summarize } from '../tests/ruleEval.ts';
import type { RuleCaseResult } from '../tests/ruleEval.ts';

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

const cardStyle = {
  background: 'var(--site-surface)',
  borderColor: 'var(--site-border)',
  borderRadius: 'var(--site-radius)',
} as const;

function MetricCard({ label, value, target, ok }: { label: string; value: string; target: string; ok: boolean }) {
  return (
    <div className="border p-3" style={cardStyle}>
      <p className="text-sm" style={{ color: 'var(--site-muted)' }}>{label}</p>
      <p className="mt-1 text-2xl font-bold" style={{ color: ok ? 'var(--site-accent)' : 'var(--site-danger)' }}>
        {value}
      </p>
      <p className="mt-1 flex items-center gap-1 text-sm" style={{ color: ok ? 'var(--site-accent)' : 'var(--site-danger)' }}>
        {ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
        目标 {target}
      </p>
    </div>
  );
}

interface QwenRun {
  status: 'idle' | 'running' | 'done' | 'error';
  ms?: number;
  reply?: string;
  verdict?: string;
  engineMode?: string;
  citationOk?: boolean;
  failures?: string[];
  error?: string;
}

const QWEN_INITIAL: Record<string, QwenRun> = Object.fromEntries(
  QWEN_PICK_IDS.map((id) => [id, { status: 'idle' } as QwenRun]),
);

function InterestAbacus() {
  const [balance, setBalance] = useState('100000');
  const [rate, setRate] = useState('1.50');
  const b = Number.parseFloat(balance);
  const r = Number.parseFloat(rate);
  const valid = Number.isFinite(b) && b >= 0 && Number.isFinite(r) && r >= 0;
  const interest = valid ? (b * r) / 100 : 0;
  return (
    <section className="border p-4" style={cardStyle} aria-label="结息小算盘">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Calculator size={22} style={{ color: 'var(--site-accent)' }} />
        结息小算盘（演示工具）
      </h2>
      <p className="mt-1 text-sm" style={{ color: 'var(--site-muted)' }}>
        仅按「每年6月30日结息」规则作演示，不保存任何输入数据；实际执行利率与利息以公积金中心结息公告为准。
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-base font-semibold">
          示例账户余额（元）
          <input
            type="number"
            min={0}
            inputMode="decimal"
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            className="mt-1 w-full border px-3 py-2 text-base font-normal"
            style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)', background: 'var(--site-bg)' }}
          />
        </label>
        <label className="block text-base font-semibold">
          示例年利率（%）
          <input
            type="number"
            min={0}
            step={0.01}
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="mt-1 w-full border px-3 py-2 text-base font-normal"
            style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)', background: 'var(--site-bg)' }}
          />
        </label>
      </div>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-base">
        <li>结息日：每年6月30日结息一次，结息年度为上年7月1日至本年6月30日（《人民币利率管理规定（银发〔1999〕77号）》第二十六条）。</li>
        <li>利率口径：统一按一年期定期存款基准利率计息（银发〔2016〕43号，政策出台时为1.50%；当前以人民银行最新基准利率为准）。</li>
        <li>
          演示公式：年利息 = 账户余额 × 年利率 ={' '}
          {valid ? `${b.toLocaleString('zh-CN')} × ${r}% = ` : '请输入有效数字'}
          <strong style={{ color: 'var(--site-accent)' }}>{valid ? `${interest.toFixed(2)} 元` : '—'}</strong>
        </li>
        <li>结息后利息转入本金起息，次年按新本金计息。</li>
      </ol>
    </section>
  );
}

export default function EvalDashboard() {
  const [ruleResults, setRuleResults] = useState<RuleCaseResult[] | null>(null);
  const [ruleMs, setRuleMs] = useState(0);
  const [filter, setFilter] = useState<EvalCategory | 'all'>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [qwenRuns, setQwenRuns] = useState<Record<string, QwenRun>>(QWEN_INITIAL);
  const [qwenRunning, setQwenRunning] = useState(false);

  const summary = ruleResults ? summarize(ruleResults) : null;
  const visible = (ruleResults ?? []).filter((r) => filter === 'all' || r.category === filter);

  const runRuleTrack = () => {
    const t0 = performance.now();
    const results = runAllRuleCases();
    setRuleMs(Math.max(1, Math.round(performance.now() - t0)));
    setRuleResults(results);
    setExpanded(null);
  };

  const runQwenTrack = async () => {
    setQwenRunning(true);
    setQwenRuns(Object.fromEntries(QWEN_PICK_IDS.map((id) => [id, { status: 'idle' } as QwenRun])));
    for (const id of QWEN_PICK_IDS) {
      const testCase = EVAL_CASES.find((c) => c.id === id)!;
      setQwenRuns((prev) => ({ ...prev, [id]: { status: 'running' } }));
      const t0 = performance.now();
      let sessionId: string | undefined;
      let last: ChatResponse | null = null;
      try {
        for (const turn of testCase.turns) {
          last = await sendChat(turn, sessionId);
          sessionId = last.sessionId;
        }
      } catch (err) {
        setQwenRuns((prev) => ({
          ...prev,
          [id]: { status: 'error', error: err instanceof Error ? err.message : String(err) },
        }));
        continue;
      }
      const ms = Math.round(performance.now() - t0);
      if (!last) continue;
      const citationOk = citationsTraceable(last.citations);
      const failures = checkExpect(last.replyText, last.citations, testCase.qwenExpect ?? testCase.expect, {
        verdict: last.verdict,
        missingCount: last.missingFields.length,
        changedFields: last.changedFields,
        slots: last.updatedSlots,
        privacyHit: last.replyText.includes('已自动脱敏'),
      });
      setQwenRuns((prev) => ({
        ...prev,
        [id]: {
          status: 'done',
          ms,
          reply: last.replyText,
          verdict: last.verdict,
          engineMode: last.engineMode,
          citationOk,
          failures,
        },
      }));
    }
    setQwenRunning(false);
  };

  const qwenDone = QWEN_PICK_IDS.filter((id) => qwenRuns[id].status === 'done' || qwenRuns[id].status === 'error').length;

  return (
    <div className="space-y-4">
      <section className="border p-4" style={cardStyle} aria-label="规则护栏全量自测">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <ClipboardCheck size={22} style={{ color: 'var(--site-accent)' }} />
            一键全量规则护栏自测（{EVAL_CASES.length} 条）
          </h2>
          <button
            type="button"
            onClick={runRuleTrack}
            className="flex items-center gap-2 px-4 py-2 font-semibold"
            style={{ background: 'var(--site-accent)', color: 'var(--site-on-accent)', borderRadius: 'var(--site-radius)' }}
          >
            <Zap size={18} />
            立即运行（0 Token）
          </button>
        </div>
        <p className="mt-1 text-sm" style={{ color: 'var(--site-muted)' }}>
          前端直接调用与线上后端同一份共享规则引擎（api/_lib/ruleEngine.ts），秒级跑完全部用例，不消耗模型 Token。
          覆盖正例 12、反例卡点 12、规则辨析 8、指引与特殊情形 10、多轮改口 6、对抗拒答 7。
        </p>

        {summary && (
          <>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard label="关键事实准确率" value={pct(summary.accuracy)} target="≥95%" ok={summary.accuracy >= 0.95} />
              <MetricCard label="来源可溯源率" value={pct(summary.traceableRate)} target="100%" ok={summary.traceableRate >= 1} />
              <MetricCard label="编造政策率" value={pct(summary.fabricationRate)} target="0%" ok={summary.fabricationRate <= 0} />
              <MetricCard
                label="多轮改口一致性"
                value={`${summary.consistencyPassed}/${summary.consistencyTotal}`}
                target="100%"
                ok={summary.consistencyRate >= 1}
              />
            </div>
            <p className="mt-2 text-sm" style={{ color: 'var(--site-muted)' }}>
              运行耗时 {ruleMs} ms · 通过 {summary.passed}/{summary.total} · 出处校验口径：每条引用必须命中政策库条目且带官方原文链接。
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="border px-3 py-1 text-sm font-semibold"
                style={{
                  borderColor: 'var(--site-border)',
                  borderRadius: 'var(--site-radius)',
                  background: filter === 'all' ? 'var(--site-accent)' : 'var(--site-surface)',
                  color: filter === 'all' ? 'var(--site-on-accent)' : 'var(--site-fg)',
                }}
              >
                全部 {summary.total}
              </button>
              {(Object.keys(EVAL_CATEGORY_LABELS) as EvalCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className="border px-3 py-1 text-sm font-semibold"
                  style={{
                    borderColor: 'var(--site-border)',
                    borderRadius: 'var(--site-radius)',
                    background: filter === cat ? 'var(--site-accent)' : 'var(--site-surface)',
                    color: filter === cat ? 'var(--site-on-accent)' : 'var(--site-fg)',
                  }}
                >
                  {EVAL_CATEGORY_LABELS[cat]} {summary.byCategory[cat].passed}/{summary.byCategory[cat].total}
                </button>
              ))}
            </div>
            <ul className="mt-3 max-h-[28rem] space-y-1 overflow-y-auto">
              {visible.map((r) => (
                <li key={r.id} className="border-b" style={{ borderColor: 'var(--site-border)' }}>
                  <button
                    type="button"
                    onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                    className="flex w-full items-start gap-2 py-2 text-left text-base"
                    aria-expanded={expanded === r.id}
                  >
                    {r.passed ? (
                      <CheckCircle2 size={18} className="mt-1 shrink-0" style={{ color: 'var(--site-accent)' }} />
                    ) : (
                      <XCircle size={18} className="mt-1 shrink-0" style={{ color: 'var(--site-danger)' }} />
                    )}
                    <span className="min-w-0">
                      <strong>{r.id}</strong> {r.title}
                      <span className="ml-2 text-sm" style={{ color: 'var(--site-muted)' }}>
                        {r.verdict} · 出处 {r.citationCount} 条{r.traceable ? '·可溯源' : '·溯源失败'}
                      </span>
                      {r.failures.length > 0 && (
                        <span className="block text-sm" style={{ color: 'var(--site-danger)' }}>
                          {r.failures.join('；')}
                        </span>
                      )}
                    </span>
                  </button>
                  {expanded === r.id && (
                    <div className="mb-2 space-y-2 border p-3 text-sm" style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)', background: 'var(--site-bg)' }}>
                      <div>
                        <p className="font-semibold">用户输入（{r.turns.length} 轮）</p>
                        <ol className="list-decimal pl-5">
                          {r.turns.map((t, i) => <li key={i}>{t}</li>)}
                        </ol>
                      </div>
                      <div>
                        <p className="font-semibold">规则引擎回复</p>
                        <pre className="whitespace-pre-wrap font-sans">{r.reply}</pre>
                      </div>
                      {r.changedFields.length > 0 && (
                        <p>本轮变更字段：{r.changedFields.join('、')}</p>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="border p-4" style={cardStyle} aria-label="Qwen 端到端实测">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <FlaskConical size={22} style={{ color: 'var(--site-accent)' }} />
            精选 Qwen 端到端实测（{QWEN_PICK_IDS.length} 条）
          </h2>
          <button
            type="button"
            onClick={() => void runQwenTrack()}
            disabled={qwenRunning}
            className="flex items-center gap-2 px-4 py-2 font-semibold disabled:opacity-50"
            style={{ background: 'var(--site-accent)', color: 'var(--site-on-accent)', borderRadius: 'var(--site-radius)' }}
          >
            <Play size={18} />
            {qwenRunning ? `实测中 ${qwenDone}/${QWEN_PICK_IDS.length}` : '真实请求线上模型'}
          </button>
        </div>
        <p className="mt-1 text-sm" style={{ color: 'var(--site-muted)' }}>
          逐条真实请求 POST /api/chat（百炼 Qwen + 规则护栏），覆盖口语正例、卡点、规则、改口、防骗、未收录城市 6 类代表样本；
          展示真实回复、耗时与出处校验状态，消耗少量 Token。
        </p>
        <ul className="mt-3 space-y-2">
          {QWEN_PICK_IDS.map((id) => {
            const testCase = EVAL_CASES.find((c) => c.id === id)!;
            const run = qwenRuns[id];
            return (
              <li key={id} className="border p-3" style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}>
                <div className="flex flex-wrap items-center gap-2 text-base">
                  <strong>{id}</strong> {testCase.title}
                  {run.status === 'running' && <span style={{ color: 'var(--site-muted)' }}>请求中…</span>}
                  {run.status === 'done' && (
                    <>
                      <span className="text-sm" style={{ color: 'var(--site-muted)' }}>
                        {run.ms} ms · {run.verdict} · {run.engineMode === 'qwen-guarded' ? 'Qwen 生成' : '规则兜底'}
                      </span>
                      <span className="flex items-center gap-1 text-sm font-semibold" style={{ color: run.citationOk && run.failures?.length === 0 ? 'var(--site-accent)' : 'var(--site-danger)' }}>
                        {run.citationOk && run.failures?.length === 0 ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                        出处{run.citationOk ? '可溯源' : '校验失败'}{run.failures && run.failures.length > 0 ? '·断言未过' : '·断言通过'}
                      </span>
                    </>
                  )}
                  {run.status === 'error' && (
                    <span className="text-sm" style={{ color: 'var(--site-danger)' }}>请求失败：{run.error}</span>
                  )}
                </div>
                {run.status === 'done' && run.failures && run.failures.length > 0 && (
                  <p className="mt-1 text-sm" style={{ color: 'var(--site-danger)' }}>{run.failures.join('；')}</p>
                )}
                {run.status === 'done' && run.reply && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-sm font-semibold" style={{ color: 'var(--site-accent)' }}>
                      查看 Qwen 真实回复
                    </summary>
                    <pre className="mt-1 whitespace-pre-wrap font-sans text-sm">{run.reply}</pre>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <InterestAbacus />
    </div>
  );
}