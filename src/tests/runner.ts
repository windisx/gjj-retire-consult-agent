import { TEST_CASES } from './dataset.ts';
import { runCase } from './evaluate.ts';
import type { CaseResult, ChatFn } from './evaluate.ts';
import type { ChatResponse } from '../../api/shared/types.ts';

const args = process.argv.slice(2);
function argOf(name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const base = argOf('--base') ?? 'http://127.0.0.1:8787';
const category = argOf('--category');
const limit = Number(argOf('--limit') ?? '0');

const chatFn: ChatFn = async (message, sessionId) => {
  const res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sessionId }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as ChatResponse;
};

const cases = TEST_CASES.filter((c) => !category || c.category === category).slice(
  0,
  limit > 0 ? limit : undefined,
);

console.log(`自测开始：${cases.length} 条，目标 ${base}`);
const results: CaseResult[] = [];
for (const testCase of cases) {
  const result = await runCase(testCase, chatFn);
  results.push(result);
  console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.id}${result.failures.length ? ' — ' + result.failures.join('；') : ''}${result.error ? ' — ' + result.error : ''}`);
}

const passed = results.filter((r) => r.passed).length;
console.log(`\n汇总：${passed}/${results.length} 通过（${((passed / results.length) * 100).toFixed(1)}%）`);
const byCategory = new Map<string, { pass: number; total: number }>();
for (const [i, r] of results.entries()) {
  const cat = cases[i].category;
  const entry = byCategory.get(cat) ?? { pass: 0, total: 0 };
  entry.total += 1;
  if (r.passed) entry.pass += 1;
  byCategory.set(cat, entry);
}
for (const [cat, { pass, total }] of byCategory) {
  console.log(`  ${cat}: ${pass}/${total}`);
}
if (passed < results.length) process.exitCode = 1;