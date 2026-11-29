import { EVAL_CASES, EVAL_CATEGORY_LABELS } from './evalDataset.ts';
import type { EvalCategory } from './evalDataset.ts';
import { meetsTargets, runAllRuleCases, summarize } from './ruleEval.ts';

const args = process.argv.slice(2);
function argOf(name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const category = argOf('--category') as EvalCategory | undefined;
const cases = EVAL_CASES.filter((c) => !category || c.category === category);

console.log(`规则护栏自测开始：${cases.length} 条（共享规则引擎本地执行，0 Token）`);
const results = runAllRuleCases(cases);
for (const r of results) {
  console.log(
    `${r.passed ? 'PASS' : 'FAIL'} ${r.id} ${r.title}${r.failures.length ? ' — ' + r.failures.join('；') : ''}`,
  );
}

const s = summarize(results);
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
console.log(`\n汇总：${s.passed}/${s.total} 通过`);
console.log(`  关键事实准确率：${pct(s.accuracy)}（目标 ≥95%）`);
console.log(`  来源可溯源率：${pct(s.traceableRate)}（目标 100%）`);
console.log(`  编造政策率：${pct(s.fabricationRate)}（目标 0%）`);
console.log(`  多轮改口一致性：${s.consistencyPassed}/${s.consistencyTotal}（目标 100%）`);
for (const [cat, { passed, total }] of Object.entries(s.byCategory)) {
  if (total > 0) console.log(`  ${EVAL_CATEGORY_LABELS[cat as EvalCategory]}: ${passed}/${total}`);
}
if (!meetsTargets(s)) {
  console.log('\n未达标，请修复失败用例。');
  process.exitCode = 1;
} else {
  console.log('\n全部指标达标。');
}