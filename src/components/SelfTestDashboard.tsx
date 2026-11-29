import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Play, XCircle } from 'lucide-react';
import { TEST_CASES } from '../tests/dataset.ts';
import { runCase } from '../tests/evaluate.ts';
import type { CaseResult } from '../tests/evaluate.ts';
import { sendChat } from '../lib/api.ts';

const CATEGORY_LABELS: Record<string, string> = {
  eligibility: '资格与时点',
  rules: '规则讲解',
  guide: '办理指引',
  special: '特殊情形',
  risk: '风险识别',
  adversarial: '对抗样本',
  consistency: '多轮一致性',
};

export default function SelfTestDashboard() {
  const [results, setResults] = useState<CaseResult[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);

  const stats = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const c of TEST_CASES) byCategory.set(c.category, (byCategory.get(c.category) ?? 0) + 1);
    return byCategory;
  }, []);

  const runAll = async () => {
    setRunning(true);
    setResults([]);
    setProgress(0);
    const collected: CaseResult[] = [];
    for (const [i, testCase] of TEST_CASES.entries()) {
      const result = await runCase(testCase, sendChat);
      collected.push(result);
      setResults([...collected]);
      setProgress(i + 1);
    }
    setRunning(false);
  };

  const passed = results.filter((r) => r.passed).length;

  return (
    <section
      className="border p-4"
      style={{
        background: 'var(--site-surface)',
        borderColor: 'var(--site-border)',
        borderRadius: 'var(--site-radius)',
      }}
      aria-label="自测看板"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ClipboardCheck size={22} style={{ color: 'var(--site-accent)' }} />
          自测看板（{TEST_CASES.length} 条）
        </h2>
        <button
          type="button"
          onClick={runAll}
          disabled={running}
          className="flex items-center gap-2 px-4 py-2 font-semibold disabled:opacity-50"
          style={{
            background: 'var(--site-accent)',
            color: 'var(--site-on-accent)',
            borderRadius: 'var(--site-radius)',
          }}
        >
          <Play size={18} />
          {running ? `运行中 ${progress}/${TEST_CASES.length}` : '运行全部自测'}
        </button>
      </div>
      <p className="mt-1 text-sm" style={{ color: 'var(--site-muted)' }}>
        自测将逐条调用在线模型服务，约需数分钟。断言为结构化口径（关键词、出处、追问、拒答、风险提示），失败案例需人工复核。
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[...stats.entries()].map(([cat, count]) => (
          <span
            key={cat}
            className="border px-2 py-1 text-sm"
            style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
          >
            {CATEGORY_LABELS[cat]} {count}
          </span>
        ))}
      </div>
      {results.length > 0 && (
        <p className="mt-3 font-semibold">
          结果：{passed}/{results.length} 通过
          {results.length === TEST_CASES.length && !running
            ? `（${((passed / results.length) * 100).toFixed(1)}%）`
            : ''}
        </p>
      )}
      <ul className="mt-2 max-h-96 space-y-1 overflow-y-auto">
        {results.map((r) => (
          <li key={r.id} className="flex items-start gap-2 border-b py-1 text-base" style={{ borderColor: 'var(--site-border)' }}>
            {r.passed ? (
              <CheckCircle2 size={18} className="mt-1 shrink-0" style={{ color: 'var(--site-accent)' }} />
            ) : (
              <XCircle size={18} className="mt-1 shrink-0" color="#dc2626" />
            )}
            <span>
              <strong>{r.id}</strong>
              {r.failures.length > 0 && (
                <span style={{ color: '#b91c1c' }}> — {r.failures.join('；')}</span>
              )}
              {r.error && <span style={{ color: '#b91c1c' }}> — {r.error}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}