export type SlotValue = 'yes' | 'no' | 'unknown';

export interface Slots {
  city: string | null;
  retired: SlotValue;
  sealed: SlotValue;
  outstandingLoan: SlotValue;
  frozen: SlotValue;
}

export const EMPTY_SLOTS: Slots = {
  city: null,
  retired: 'unknown',
  sealed: 'unknown',
  outstandingLoan: 'unknown',
  frozen: 'unknown',
};

export const SLOT_LABELS: Record<keyof Slots, string> = {
  city: '缴存城市',
  retired: '退休状态',
  sealed: '账户是否封存',
  outstandingLoan: '有无未结清公积金贷款',
  frozen: '账户是否被冻结',
};

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface PolicySource {
  kbId: string;
  title: string;
  clause: string;
  scope: string;
  sourceName: string;
  sourceUrl: string;
  excerpt: string;
}

export interface ChatRequest {
  sessionId?: string;
  message: string;
}

export interface ChatResponse {
  sessionId: string;
  reply: string;
  slots: Slots;
  sources: PolicySource[];
  missingSlots: (keyof Slots)[];
}

export type PolicyScope = '全国通用' | '北京市' | '上海市' | '深圳市';

export type PolicyCategory = 'national' | 'city' | 'concept' | 'special' | 'anti-fraud' | 'fallback';

export interface PolicyDocEntry {
  id: string;
  category: PolicyCategory;
  scope: PolicyScope;
  docName: string;
  issuer: string;
  sourceUrl: string;
  summary: string;
  details: string[];
  updatedNote: string;
  clause?: string;
  keywords: string[];
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  model: string;
  keyConfigured: boolean;
  time: string;
}

export interface ApiErrorBody {
  error: string;
  status?: number;
  detail?: string;
}