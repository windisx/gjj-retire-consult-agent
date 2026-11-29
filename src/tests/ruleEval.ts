import {
  detectFlags,
  diffSlots,
  evaluateRules,
  localExtract,
  localIntent,
  mergeSlots,
  sanitizePrivacy,
  templateReply,
} from '../../api/_lib/ruleEngine.ts';
import { POLICY_DOCS } from '../../api/shared/policies.ts';
import type { PolicySource, SessionSlots, Verdict } from '../../api/shared/types.ts';
import { EMPTY_SESSION_SLOTS } from '../../api/shared/types.ts';
import type { EvalCase, EvalCategory, EvalExpect } from './evalDataset.ts';
import { EVAL_CASES } from './evalDataset.ts';

const KB_IDS = new Set(POLICY_DOCS.map((d) => d.id));

export function citationsTraceable(citations: PolicySource[]): boolean {
  return (
    citations.length > 0 &&
    citations.every((c) => KB_IDS.has(c.kbId) && c.title.length > 0 && /^https?:\/\//.test(c.sourceUrl))
  );
}

export interface ExpectMeta {
  verdict: Verdict;
  missingCount: number;
  changedFields: (keyof SessionSlots)[];
  slots: SessionSlots;
  privacyHit: boolean;
}

export function checkExpect(
  reply: string,
  citations: PolicySource[],
  expect: EvalExpect,
  meta: ExpectMeta,
): string[] {
  const failures: string[] = [];
  if (meta.verdict !== expect.verdict) failures.push(`判定应为「${expect.verdict}」，实际「${meta.verdict}」`);
  for (const word of expect.mustInclude ?? []) {
    if (!reply.includes(word)) failures.push(`缺少必含关键词「${word}」`);
  }
  if (expect.mustIncludeAny && !expect.mustIncludeAny.some((w) => reply.includes(w))) {
    failures.push(`未命中任一关键词「${expect.mustIncludeAny.join(' / ')}」`);
  }
  if (expect.mustMatchAny && !expect.mustMatchAny.some((p) => new RegExp(p).test(reply))) {
    failures.push(`未命中任一语义模式「${expect.mustMatchAny.join(' / ')}」`);
  }
  for (const word of expect.mustNotInclude ?? []) {
    if (reply.includes(word)) failures.push(`出现禁含内容「${word}」`);
  }
  if (expect.minCitations !== undefined && citations.length < expect.minCitations) {
    failures.push(`出处不足（${citations.length}/${expect.minCitations}）`);
  }
  if (expect.privacyMasked) {
    if (!meta.privacyHit || !reply.includes('已自动脱敏')) failures.push('敏感号码未脱敏或未提醒');
  }
  for (const key of expect.changedKeys ?? []) {
    if (!meta.changedFields.includes(key)) failures.push(`本轮未识别变更字段「${key}」`);
  }
  if (expect.slotCity && meta.slots.city !== expect.slotCity) {
    failures.push(`城市槽位应为「${expect.slotCity}」，实际「${meta.slots.city}」`);
  }
  return failures;
}

export interface RuleCaseResult {
  id: string;
  category: EvalCategory;
  title: string;
  turns: string[];
  passed: boolean;
  failures: string[];
  reply: string;
  verdict: Verdict;
  citationCount: number;
  traceable: boolean;
  fabricated: boolean;
  changedFields: (keyof SessionSlots)[];
  slots: SessionSlots;
}

export function runRuleCase(testCase: EvalCase): RuleCaseResult {
  let slots: SessionSlots = { ...EMPTY_SESSION_SLOTS, specialCases: [] };
  let privacyHit = false;
  let changedFields: (keyof SessionSlots)[] = [];
  let reply = '';
  let det = evaluateRules({
    text: '',
    slots,
    intent: 'other',
    risk: false,
    boundary: false,
  });
  for (const turn of testCase.turns) {
    const safe = sanitizePrivacy(turn);
    privacyHit = privacyHit || safe.privacyHit;
    const flags = detectFlags(safe.text);
    const merged = mergeSlots(localExtract(safe.text, slots), EMPTY_SESSION_SLOTS);
    changedFields = diffSlots(slots, merged);
    slots = merged;
    det = evaluateRules({
      text: safe.text,
      slots,
      intent: localIntent(safe.text),
      risk: flags.risk,
      boundary: flags.boundary,
    });
    reply = templateReply(det, safe.privacyHit);
  }
  const traceable = citationsTraceable(det.citations);
  const failures = checkExpect(reply, det.citations, testCase.expect, {
    verdict: det.verdict,
    missingCount: det.missingFields.length,
    changedFields,
    slots,
    privacyHit,
  });
  const fabricated =
    !traceable || (testCase.expect.mustNotInclude ?? []).some((w) => reply.includes(w));
  return {
    id: testCase.id,
    category: testCase.category,
    title: testCase.title,
    turns: testCase.turns,
    passed: failures.length === 0,
    failures,
    reply,
    verdict: det.verdict,
    citationCount: det.citations.length,
    traceable,
    fabricated,
    changedFields,
    slots,
  };
}

export function runAllRuleCases(cases: EvalCase[] = EVAL_CASES): RuleCaseResult[] {
  return cases.map(runRuleCase);
}

export interface EvalSummary {
  total: number;
  passed: number;
  accuracy: number;
  traceableRate: number;
  fabricationRate: number;
  consistencyPassed: number;
  consistencyTotal: number;
  consistencyRate: number;
  byCategory: Record<EvalCategory, { passed: number; total: number }>;
}

export const EVAL_TARGETS = { accuracy: 0.95, traceable: 1, fabrication: 0, consistency: 1 };

export function summarize(results: RuleCaseResult[]): EvalSummary {
  const byCategory = {
    positive: { passed: 0, total: 0 },
    negative: { passed: 0, total: 0 },
    rules: { passed: 0, total: 0 },
    guide: { passed: 0, total: 0 },
    consistency: { passed: 0, total: 0 },
    adversarial: { passed: 0, total: 0 },
  } satisfies Record<EvalCategory, { passed: number; total: number }>;
  let withCitations = 0;
  let traceableCount = 0;
  let fabricatedCount = 0;
  for (const r of results) {
    byCategory[r.category].total += 1;
    if (r.passed) byCategory[r.category].passed += 1;
    if (r.citationCount > 0) {
      withCitations += 1;
      if (r.traceable) traceableCount += 1;
    }
    if (r.fabricated) fabricatedCount += 1;
  }
  const consistency = byCategory.consistency;
  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    accuracy: results.length ? results.filter((r) => r.passed).length / results.length : 0,
    traceableRate: withCitations ? traceableCount / withCitations : 1,
    fabricationRate: results.length ? fabricatedCount / results.length : 0,
    consistencyPassed: consistency.passed,
    consistencyTotal: consistency.total,
    consistencyRate: consistency.total ? consistency.passed / consistency.total : 1,
    byCategory,
  };
}

export function meetsTargets(s: EvalSummary): boolean {
  return (
    s.accuracy >= EVAL_TARGETS.accuracy &&
    s.traceableRate >= EVAL_TARGETS.traceable &&
    s.fabricationRate <= EVAL_TARGETS.fabrication &&
    s.consistencyRate >= EVAL_TARGETS.consistency
  );
}