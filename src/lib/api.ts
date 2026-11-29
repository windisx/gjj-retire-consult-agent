import type { ApiErrorBody, ChatResponse, HealthResponse, SessionSlots } from '../../api/shared/types.ts';

const BASE = import.meta.env.DEV ? '/api' : '/functions/v1/app/api';

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${BASE}/health`);
  if (!res.ok) throw new Error(`健康检查失败（HTTP ${res.status}）`);
  return (await res.json()) as HealthResponse;
}

export async function sendChat(
  message: string,
  sessionId?: string,
  currentSlots?: SessionSlots,
): Promise<ChatResponse> {
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sessionId, currentSlots }),
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data ?? {}) as ApiErrorBody;
    throw new Error(`请求失败（HTTP ${res.status}）：${err.error ?? '未知错误'}`);
  }
  const result = data as ChatResponse | null;
  if (
    !result ||
    typeof result.sessionId !== 'string' ||
    typeof result.replyText !== 'string' ||
    typeof result.verdict !== 'string' ||
    typeof result.updatedSlots !== 'object' ||
    !Array.isArray(result.citations)
  ) {
    throw new Error('服务返回了无效结果，请稍后重试。');
  }
  return result;
}