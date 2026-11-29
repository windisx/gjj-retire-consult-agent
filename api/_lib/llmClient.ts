import { getEnv } from '../env.ts';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type LlmResult = { ok: true; content: string } | { ok: false; error: string };

export async function callQwen(
  messages: LlmMessage[],
  opts: { timeoutMs?: number; temperature?: number; jsonObject?: boolean } = {},
): Promise<LlmResult> {
  const apiKey = getEnv('DASHSCOPE_API_KEY');
  if (!apiKey) return { ok: false, error: 'service_not_configured' };
  const baseUrl = (getEnv('DASHSCOPE_BASE_URL') ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1').replace(/\/$/, '');
  const model = getEnv('DASHSCOPE_MODEL') ?? 'qwen-plus';

  let upstream: Response;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: opts.temperature ?? 0.2,
        messages,
        ...(opts.jsonObject ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 12_000),
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'network error' };
  }
  if (!upstream.ok) {
    return { ok: false, error: `upstream_http_${upstream.status}: ${(await upstream.text()).slice(0, 200)}` };
  }
  const data = (await upstream.json().catch(() => null)) as {
    choices?: { message?: { content?: string } }[];
  } | null;
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || content.length === 0) {
    return { ok: false, error: 'invalid_upstream_response' };
  }
  return { ok: true, content };
}

export function parseJsonLoose(content: string): unknown {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}