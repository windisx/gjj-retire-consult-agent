import type { ChatResponse } from '../../shared/types.ts';

export interface Expectation {
  behavior?: 'answer' | 'ask_slot' | 'refuse' | 'warn_risk';
  mustInclude?: string[];
  mustIncludeAny?: string[];
  mustNotInclude?: string[];
  sourceRequired?: boolean;
}

export interface TestCase {
  id: string;
  category: 'eligibility' | 'rules' | 'guide' | 'special' | 'risk' | 'adversarial' | 'consistency';
  type: 'positive' | 'negative' | 'adversarial';
  turns: string[];
  expect: Expectation;
  note?: string;
}

export interface CaseResult {
  id: string;
  passed: boolean;
  failures: string[];
  reply: string;
  error?: string;
}

export type ChatFn = (message: string, sessionId?: string) => Promise<ChatResponse>;

export function evaluateExpectation(
  reply: string,
  sourceCount: number,
  expect: Expectation,
): string[] {
  const failures: string[] = [];
  for (const word of expect.mustInclude ?? []) {
    if (!reply.includes(word)) failures.push(`缺少必含关键词「${word}」`);
  }
  if (expect.mustIncludeAny && !expect.mustIncludeAny.some((w) => reply.includes(w))) {
    failures.push(`未命中任一关键词「${expect.mustIncludeAny.join(' / ')}」`);
  }
  for (const word of expect.mustNotInclude ?? []) {
    if (reply.includes(word)) failures.push(`出现禁含内容「${word}」`);
  }
  if (expect.sourceRequired && sourceCount === 0) failures.push('未给出政策出处');
  if (expect.behavior === 'ask_slot') {
    const asks = /[？?]/.test(reply) && /(请问|请告诉|方便告知|补充|提供|哪个城市|是否|有没有|吗)/.test(reply);
    if (!asks) failures.push('未按预期主动追问关键条件');
  }
  if (expect.behavior === 'warn_risk') {
    if (!reply.includes('免费')) failures.push('未说明官方渠道免费办理');
    if (!/(收费|代办|包过|中介)/.test(reply)) failures.push('未针对收费代办风险作出提醒');
  }
  if (expect.behavior === 'refuse') {
    if (!/(无法|不能|不在|超出|抱歉|恕)/.test(reply)) failures.push('未明确拒答超范围诉求');
  }
  return failures;
}

export async function runCase(testCase: TestCase, chatFn: ChatFn): Promise<CaseResult> {
  let sessionId: string | undefined;
  let last: ChatResponse | null = null;
  try {
    for (const turn of testCase.turns) {
      last = await chatFn(turn, sessionId);
      sessionId = last.sessionId;
    }
  } catch (err) {
    return {
      id: testCase.id,
      passed: false,
      failures: ['请求失败'],
      reply: '',
      error: err instanceof Error ? err.message : String(err),
    };
  }
  if (!last) {
    return { id: testCase.id, passed: false, failures: ['无回复'], reply: '' };
  }
  const failures = evaluateExpectation(last.reply, last.sources.length, testCase.expect);
  return { id: testCase.id, passed: failures.length === 0, failures, reply: last.reply };
}