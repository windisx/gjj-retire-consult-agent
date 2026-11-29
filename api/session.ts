import type { ChatMessage, SessionSlots } from '../shared/types.ts';
import { EMPTY_SESSION_SLOTS } from '../shared/types.ts';

export interface Session {
  id: string;
  messages: ChatMessage[];
  slots: SessionSlots;
  updatedAt: number;
}

const MAX_SESSIONS = 500;
const MAX_MESSAGES = 40;

const sessions = new Map<string, Session>();

export function getOrCreateSession(id?: string): Session {
  if (id && sessions.has(id)) return sessions.get(id)!;
  const session: Session = {
    id: id ?? crypto.randomUUID(),
    messages: [],
    slots: { ...EMPTY_SESSION_SLOTS, specialCases: [] },
    updatedAt: Date.now(),
  };
  sessions.set(session.id, session);
  if (sessions.size > MAX_SESSIONS) {
    let oldest: Session | null = null;
    for (const s of sessions.values()) {
      if (!oldest || s.updatedAt < oldest.updatedAt) oldest = s;
    }
    if (oldest) sessions.delete(oldest.id);
  }
  return session;
}

export function appendMessage(session: Session, message: ChatMessage): void {
  session.messages.push(message);
  if (session.messages.length > MAX_MESSAGES) {
    session.messages = session.messages.slice(-MAX_MESSAGES);
  }
  session.updatedAt = Date.now();
}