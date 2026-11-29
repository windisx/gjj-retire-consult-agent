import { getEnv } from './env.ts';

export function handleHealth(): Response {
  return Response.json({
    ok: true,
    service: 'gjj-policy-consult-agent',
    model: getEnv('DASHSCOPE_MODEL') ?? 'qwen-plus',
    keyConfigured: Boolean(getEnv('DASHSCOPE_API_KEY')),
    time: new Date().toISOString(),
  });
}