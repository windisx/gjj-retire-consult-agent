import type { ChatResponse, PolicySource } from '../shared/types.ts';
import { SLOT_LABELS } from '../shared/types.ts';
import { findSourcesForText, kbToPromptText } from '../shared/policies.ts';
import { getEnv } from './env.ts';
import { extractSlots, missingSlots } from './slots.ts';
import { appendMessage, getOrCreateSession } from './session.ts';

const SYSTEM_PROMPT = `你是"住房公积金退休销户提取政策咨询助手"，面向即将退休或已退休的缴存职工及代办人，提供准确、可溯源的政策咨询。

【回答纪律（必须严格遵守）】
1. 所有政策事实（条件、材料、时限、金额口径）只能来自下方"政策知识库"。知识库没有的内容，明确说"未查到相关规定"，并建议咨询缴存城市住房公积金管理中心官方渠道；严禁编造条文、时限、金额。知识库未记载的具体到账时间不得断言（如"X个工作日到账"），只可引用受理决定时限。
2. 引用规定时，在回答中写明政策名称与条款号，例如"依据《住房公积金管理条例》（2026年修订）第二十四条第一款第（六）项"。国家条例一律使用2026年第三次修订文本（国务院令第844号）的条款号，不得引用旧条款号。
3. 区分"有明确规定"与"未查到规定"，不确定就如实说不确定，表达平和、实事求是。
4. 涉及具体城市的材料清单、线上渠道、到账时间等，说明以该市公积金中心现行办事指南为准；用户未提供城市时主动追问。
5. 资格判断需要五项条件：缴存城市、退休状态、账户是否封存、有无未结清公积金贷款、账户是否被冻结。信息不足时主动追问，一次最多追问2项，用通俗的话解释为什么需要这项信息。用户修改条件后，必须按新条件重新判断，保持前后一致。
6. 识别"收费代办、包过承诺"类诉求：明确提醒住房公积金提取通过官方渠道免费办理，不存在收费包过，给出自助路径，不评价具体机构。
7. 面向老年用户：用短句、大白话，避免术语堆砌；必要时分点说明。不采集身份证号、银行账号等个人敏感信息，用户主动提供时提醒其注意保护隐私。
8. 超出公积金退休销户提取范围的问题（如养老金测算、投资建议），说明不在本助手范围内，并指引官方渠道。
9. 回答紧扣用户问题，简洁不冗余，一般不超过300字。

【政策知识库（唯一事实来源）】
${kbToPromptText()}`;

function buildSlotContext(slotsText: string, missing: string[]): string {
  return `【当前会话已确认的业务条件】\n${slotsText}\n【尚缺的条件】${missing.length ? missing.join('、') : '无'}\n请结合以上条件回答；条件变化时以最新表述为准。`;
}

export async function handleChat(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }
  const message = (body as { message?: unknown })?.message;
  const sessionId = (body as { sessionId?: unknown })?.sessionId;
  if (typeof message !== 'string' || message.trim().length === 0 || message.length > 2000) {
    return Response.json({ error: 'invalid_message' }, { status: 400 });
  }
  if (sessionId !== undefined && typeof sessionId !== 'string') {
    return Response.json({ error: 'invalid_session' }, { status: 400 });
  }

  const apiKey = getEnv('DASHSCOPE_API_KEY');
  const baseUrl = getEnv('DASHSCOPE_BASE_URL') ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1';
  const model = getEnv('DASHSCOPE_MODEL') ?? 'qwen-plus';
  if (!apiKey) {
    return Response.json({ error: 'service_not_configured' }, { status: 503 });
  }

  const session = getOrCreateSession(sessionId);
  session.slots = extractSlots(message, session.slots);
  appendMessage(session, { role: 'user', content: message });

  const missing = missingSlots(session.slots);
  const slotsText = (Object.keys(SLOT_LABELS) as (keyof typeof SLOT_LABELS)[])
    .map((k) => {
      const v = session.slots[k];
      const shown = v === null || v === 'unknown' ? '待确认' : v === 'yes' ? '是' : v === 'no' ? '否' : v;
      return `${SLOT_LABELS[k]}：${shown}`;
    })
    .join('\n');

  let upstream: Response;
  try {
    upstream = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'system', content: buildSlotContext(slotsText, missing.map((k) => SLOT_LABELS[k])) },
          ...session.messages,
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    return Response.json(
      { error: 'upstream_unreachable', detail: err instanceof Error ? err.message : 'network error' },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    const detail = (await upstream.text()).slice(0, 300);
    return Response.json({ error: 'upstream_error', status: upstream.status, detail }, { status: 502 });
  }

  const data = (await upstream.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const reply = data.choices?.[0]?.message?.content;
  if (typeof reply !== 'string' || reply.length === 0) {
    return Response.json({ error: 'invalid_upstream_response' }, { status: 502 });
  }

  appendMessage(session, { role: 'assistant', content: reply });

  const sources: PolicySource[] = findSourcesForText(reply).map((e) => ({
    kbId: e.id,
    title: e.docName,
    clause: e.clause ?? e.category,
    scope: e.scope,
    sourceName: e.issuer,
    sourceUrl: e.sourceUrl,
    excerpt: `${e.summary}\n${e.details.join('\n')}`,
  }));

  const result: ChatResponse = {
    sessionId: session.id,
    reply,
    slots: session.slots,
    sources,
    missingSlots: missing,
  };
  return Response.json(result);
}