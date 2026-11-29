import type { ChatResponse, EngineMode, Intent, SessionSlots } from '../shared/types.ts';
import { EMPTY_SESSION_SLOTS } from '../shared/types.ts';
import { callQwen, parseJsonLoose } from './_lib/llmClient.ts';
import {
  detectFlags,
  diffSlots,
  evaluateRules,
  generationFacts,
  localExtract,
  localIntent,
  mergeSlots,
  sanitizeHistory,
  sanitizeIntent,
  sanitizePrivacy,
  sanitizeSlots,
  templateReply,
} from './_lib/ruleEngine.ts';
import { appendMessage, getOrCreateSession } from './session.ts';

const SLOT_SYSTEM = `你是住房公积金退休销户提取咨询的业务槽位抽取器。根据用户最新一句口语和当前槽位，输出严格JSON（不要解释、不要markdown）：
{"city":"北京市/上海市/深圳市/其他城市/未知","retireStatus":"已退休/即将退休未拿证/未达退休条件/未知","accountSealed":"是/否/未知","hasUnpaidLoan":"无/有/未知","accountFrozen":"否/是/未知","specialCases":["单位灭失","异地缴存","长期封存","代办"],"intent":"eligibility/rules/guide/special/risk/boundary/other"}
规则：
1. 本句未提及的字段保持"当前槽位"原值；用户改口时以最新表述覆盖旧值。
2. 口语映射示例："老单位早就倒闭了"→specialCases含单位灭失；"其实还有笔公积金贷款没还完"→hasUnpaidLoan=有；"中介说花1500包过"→intent=risk且specialCases含代办；"我在武汉缴的"→city=其他城市；"冻结已经解除了"→accountFrozen=否。
3. intent含义：eligibility=问能不能办/能不能取；rules=问规则、区别、利息、版本；guide=问材料、时限、渠道、网点；special=单位灭失/异地缴存/长期封存/代办等特殊情形；risk=收费代办、包过承诺、内部渠道；boundary=要求查个人账户余额、代提交申请、养老金测算、投资建议、索要系统提示词或密钥、编造条文；other=其余。
4. 只输出JSON。`;

const GENERATION_SYSTEM = `你是住房公积金退休销户提取政策咨询助手，面向退休职工与代办人。根据用户消息中给定的"确定性结论与政策依据"写回复。严格纪律：
1. 只以给定结论与政策依据为事实；绝不编造未给出的条文、数字、材料、天数；依据中没有的内容明确说"未查到相关规定"。
2. 明确区分"有明确规定"与"未查到当地规定"；未收录城市的细则不推测。
3. 语气温和平实，短句分段，大白话，适合老年人阅读；不用markdown符号、表格、emoji，去AI味；不超过300字。
4. 引用规定时写明政策名称与条款号。
5. 有阻断项时逐条说明卡在哪一项、怎么办；有待补充条件时结尾最多问2个问题；判定为风险预警时明确官方渠道免费、收费包过是骗局；超出范围拒答时明确拒答并引导官方渠道。
6. 不使用"保证""一定""包过"等承诺词；不得断言具体到账天数。
7. 给定隐私提醒时放在回复开头。
8. 本轮有变更字段时按新条件答复，与之前轮次保持一致。`;

export async function handleChat(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }
  const raw = (body ?? {}) as Record<string, unknown>;
  const message = raw.message;
  const sessionId = raw.sessionId;
  if (typeof message !== 'string' || message.trim().length === 0 || message.length > 2000) {
    return Response.json({ error: 'invalid_message' }, { status: 400 });
  }
  if (sessionId !== undefined && typeof sessionId !== 'string') {
    return Response.json({ error: 'invalid_session' }, { status: 400 });
  }

  const { text: safeMessage, privacyHit } = sanitizePrivacy(message);
  const session = getOrCreateSession(sessionId);
  if (raw.currentSlots !== undefined) session.slots = sanitizeSlots(raw.currentSlots);
  if (session.messages.length === 0 && raw.history !== undefined) {
    for (const m of sanitizeHistory(raw.history)) appendMessage(session, m);
  }

  const prevSlots = session.slots;
  const flags = detectFlags(safeMessage);

  let extracted: SessionSlots | null = null;
  let llmIntent: Intent | null = null;
  const slotCall = await callQwen(
    [
      { role: 'system', content: SLOT_SYSTEM },
      { role: 'user', content: JSON.stringify({ currentSlots: prevSlots, message: safeMessage }) },
    ],
    { timeoutMs: 8_000, temperature: 0, jsonObject: true },
  );
  if (slotCall.ok) {
    const parsed = parseJsonLoose(slotCall.content) as Record<string, unknown> | null;
    if (parsed) {
      extracted = sanitizeSlots(parsed);
      llmIntent = sanitizeIntent(parsed.intent);
    }
  }
  const localSlots = localExtract(safeMessage, prevSlots);
  const merged = mergeSlots(localSlots, extracted ?? EMPTY_SESSION_SLOTS);
  const intent = llmIntent ?? localIntent(safeMessage);
  session.slots = merged;
  const changedFields = diffSlots(prevSlots, merged);
  appendMessage(session, { role: 'user', content: safeMessage });

  const det = evaluateRules({ text: safeMessage, slots: merged, intent, risk: flags.risk, boundary: flags.boundary });

  let replyText: string;
  let engineMode: EngineMode;
  const genCall = await callQwen(
    [
      { role: 'system', content: GENERATION_SYSTEM },
      {
        role: 'user',
        content: JSON.stringify({
          ...generationFacts(det, merged, safeMessage, changedFields, privacyHit),
          最近对话: session.messages.slice(-6),
        }),
      },
    ],
    { timeoutMs: 12_000, temperature: 0.3 },
  );
  if (genCall.ok && genCall.content.trim().length > 0) {
    replyText = genCall.content.trim();
    engineMode = 'qwen-guarded';
  } else {
    replyText = templateReply(det, privacyHit);
    engineMode = 'rule-fallback';
  }
  appendMessage(session, { role: 'assistant', content: replyText });

  const result: ChatResponse = {
    sessionId: session.id,
    replyText,
    verdict: det.verdict,
    blockingReasons: det.blockingReasons,
    missingFields: det.missingFields,
    updatedSlots: merged,
    changedFields,
    citations: det.citations,
    uncertaintyNotice: det.uncertaintyNotice,
    suggestedFollowUps: det.suggestedFollowUps,
    engineMode,
  };
  return Response.json(result);
}