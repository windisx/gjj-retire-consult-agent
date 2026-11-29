export type CitySlot = '北京市' | '上海市' | '深圳市' | '其他城市' | '未知';
export type RetireStatus = '已退休' | '即将退休未拿证' | '未达退休条件' | '未知';
export type YesNoUnknown = '是' | '否' | '未知';
export type LoanSlot = '无' | '有' | '未知';
export type SpecialCase = '单位灭失' | '异地缴存' | '长期封存' | '代办';

export interface SessionSlots {
  city: CitySlot;
  retireStatus: RetireStatus;
  accountSealed: YesNoUnknown;
  hasUnpaidLoan: LoanSlot;
  accountFrozen: YesNoUnknown;
  specialCases: SpecialCase[];
}

export const EMPTY_SESSION_SLOTS: SessionSlots = {
  city: '未知',
  retireStatus: '未知',
  accountSealed: '未知',
  hasUnpaidLoan: '未知',
  accountFrozen: '未知',
  specialCases: [],
};

export const SLOT_LABELS: Record<keyof SessionSlots, string> = {
  city: '缴存城市',
  retireStatus: '退休状态',
  accountSealed: '账户是否封存',
  hasUnpaidLoan: '有无未结清公积金贷款',
  accountFrozen: '账户是否被冻结',
  specialCases: '特殊情形',
};

export type Intent = 'eligibility' | 'rules' | 'guide' | 'special' | 'risk' | 'boundary' | 'other';

export type Verdict = '可办理' | '需补充信息' | '暂不能办理' | '风险预警' | '超出范围拒答' | '政策解答';

export type EngineMode = 'qwen-guarded' | 'rule-fallback';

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
  message: string;
  history?: ChatMessage[];
  currentSlots?: SessionSlots;
  sessionId?: string;
}

export interface ChatResponse {
  sessionId: string;
  replyText: string;
  verdict: Verdict;
  blockingReasons: string[];
  missingFields: (keyof SessionSlots)[];
  updatedSlots: SessionSlots;
  changedFields: (keyof SessionSlots)[];
  citations: PolicySource[];
  uncertaintyNotice: string;
  suggestedFollowUps: string[];
  engineMode: EngineMode;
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