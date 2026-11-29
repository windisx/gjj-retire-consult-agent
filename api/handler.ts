import { handleChat } from './chat.ts';
import { handleHealth } from './health.ts';

export async function handler(request: Request): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  const relativePath =
    pathname.replace(/^\/(?:functions\/v1\/)?app(?:-d[0-9a-f]{32})?(?=\/|$)/, '') || '/';

  if (relativePath === '/api/health') {
    if (request.method !== 'GET') {
      return Response.json({ error: 'method_not_allowed' }, { status: 405 });
    }
    return handleHealth();
  }

  if (relativePath === '/api/chat') {
    if (request.method !== 'POST') {
      return Response.json({ error: 'method_not_allowed' }, { status: 405 });
    }
    return handleChat(request);
  }

  return Response.json({ error: 'not_found' }, { status: 404 });
}