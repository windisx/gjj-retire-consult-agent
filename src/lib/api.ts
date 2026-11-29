import type { ApiErrorBody, ChatResponse, HealthResponse } from '../../shared/types.ts';

const BASE = import.meta.env.DEV ? '/api' : '/functions/v1/app/api';

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${BASE}/health`);
  if (!res.ok) throw new Error(`健康检查失败（HTTP ${res.status}）`);
  return (await res.json()) as HealthResponse;
}

export async function sendChat(message: string, sessionId?: string): Promise<ChatResponse> {
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sessionId }),
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data ?? {}) as ApiErrorBody;
    if (err.error === 'service_not_configured') {
      throw new Error('服务尚未配置模型密钥，请联系站点管理员。');
    }
    if (err.error === 'upstream_error') {
      throw new Error(`模型服务返回错误（HTTP ${err.status ?? '?'}）：${err.detail ?? '无详情'}`);
    }
    throw new Error(`请求失败（HTTP ${res.status}）：${err.error ?? '未知错误'}`);
  }
  const result = data as ChatResponse | null;
  if (
    !result ||
    typeof result.sessionId !== 'string' ||
    typeof result.reply !== 'string' ||
    typeof result.slots !== 'object' ||
    !Array.isArray(result.sources)
  ) {
    throw new Error('服务返回了无效结果，请稍后重试。');
  }
  return result;
}