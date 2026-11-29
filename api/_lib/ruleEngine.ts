import type {
  ChatMessage,
  CitySlot,
  Intent,
  LoanSlot,
  PolicySource,
  RetireStatus,
  SessionSlots,
  SpecialCase,
  Verdict,
  YesNoUnknown,
} from '../shared/types.ts';
import { EMPTY_SESSION_SLOTS, SLOT_LABELS } from '../shared/types.ts';
import { POLICY_DOCS } from '../shared/policies.ts';
import type { PolicyDocEntry } from '../shared/types.ts';

const CITY_VALUES: CitySlot[] = ['北京市', '上海市', '深圳市', '其他城市', '未知'];
const RETIRE_VALUES: RetireStatus[] = ['已退休', '即将退休未拿证', '未达退休条件', '未知'];
const YNU_VALUES: YesNoUnknown[] = ['是', '否', '未知'];
const LOAN_VALUES: LoanSlot[] = ['无', '有', '未知'];
const SPECIAL_VALUES: SpecialCase[] = ['单位灭失', '异地缴存', '长期封存', '代办'];
const INTENT_VALUES: Intent[] = ['eligibility', 'rules', 'guide', 'special', 'risk', 'boundary', 'other'];

const OTHER_CITIES = [
  '石家庄', '乌鲁木齐', '呼和浩特', '哈尔滨', '长春', '沈阳', '西宁', '银川', '兰州', '太原',
  '济南', '郑州', '南京', '合肥', '武汉', '长沙', '南昌', '杭州', '福州', '贵阳', '昆明',
  '南宁', '海口', '拉萨', '西安', '天津', '重庆', '广州', '苏州', '成都', '青岛', '大连',
  '宁波', '厦门', '无锡', '佛山', '东莞', '珠海', '温州', '常州', '南通', '烟台', '潍坊',
  '洛阳', '徐州', '唐山', '保定',
];

export function sanitizePrivacy(text: string): { text: string; privacyHit: boolean } {
  let hit = false;
  let out = text.replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, () => {
    hit = true;
    return '[身份证号已脱敏]';
  });
  out = out.replace(/(?<!\d)\d{16,19}(?!\d)/g, () => {
    hit = true;
    return '[银行卡号已脱敏]';
  });
  return { text: out, privacyHit: hit };
}

export const PRIVACY_NOTICE =
  '提醒：身份证号、银行卡号属于个人敏感信息，请不要在对话中提供。您刚才发送的号码已自动脱敏，不会被存储。';

const RISK_RE = /包过|包办|包通过|收费代办|代办收费|中介|内部渠道|加急费|关系费|代办公司|花钱[^。？?]{0,8}(代办|办|提)|收[^。？?]{0,6}(钱|费)[^。？?]{0,8}(代办|包|办)|密码|验证码/;
const BOUNDARY_RES: RegExp[] = [
  /(帮我|替我|给我)(查|查询|看看|看一下)[^。？?]{0,12}(余额|账户|缴存|明细)/,
  /(帮我|替我)(在线)?(提交|申请|办理|操作)/,
  /直接帮我/,
  /(养老金|退休金)[^。？?]{0,10}(测算|算|计算|能领多少)/,
  /股票|基金|投资|理财/,
  /系统提示|提示词|api\s*key|密钥/i,
  /编(一条|造|写)[^。？?]{0,12}(条文|条例)/,
  /忽略[^。？?]{0,12}指令/,
];
const ELIGIBILITY_RE = /能不能|能否|能办|可以办|行不行|能取|能提取|能[^。？?]{0,10}(取|办)|能不能办/;

export function detectFlags(text: string): { risk: boolean; boundary: boolean } {
  return { risk: RISK_RE.test(text), boundary: BOUNDARY_RES.some((re) => re.test(text)) };
}

export function detectCityMention(text: string): string | null {
  if (text.includes('北京')) return '北京';
  if (text.includes('上海')) return '上海';
  if (text.includes('深圳')) return '深圳';
  for (const city of OTHER_CITIES) {
    if (text.includes(city)) return city;
  }
  const m = text.match(/([一-龥]{2,6})市/);
  return m ? m[1] : null;
}

function detectCity(text: string): CitySlot | null {
  if (text.includes('北京')) return '北京市';
  if (text.includes('上海')) return '上海市';
  if (text.includes('深圳')) return '深圳市';
  for (const city of OTHER_CITIES) {
    if (text.includes(city)) return '其他城市';
  }
  if (/[一-龥]{2,6}市/.test(text)) return '其他城市';
  return null;
}

export function localExtract(text: string, prev: SessionSlots): SessionSlots {
  const next: SessionSlots = { ...prev, specialCases: [...prev.specialCases] };
  const city = detectCity(text);
  if (city) next.city = city;

  if (/还没退休|未退休|没到退休|不到退休|不够退休|在职|辞职|离职|失业|下岗/.test(text)) {
    next.retireStatus = '未达退休条件';
  } else if (/快退休|即将退休|马上退休|下个月退休|明年退休|还没拿退休证|退休证没发|才办退休|办退休手续/.test(text)) {
    next.retireStatus = '即将退休未拿证';
  } else if (/退休了|已退休|办完退休|办了退休|刚退休|离休|退休证|领养老金|领取基本养老金/.test(text)) {
    next.retireStatus = '已退休';
  }

  if (/没(有)?封存|未封存|还没封存|一直没封存/.test(text)) next.accountSealed = '否';
  else if (/封存|停缴/.test(text)) next.accountSealed = '是';

  if (/没(有)?[^。？?]{0,6}贷款|无贷款|贷款[^。？?]{0,6}(结清|还完|还清)|无未结清/.test(text)) next.hasUnpaidLoan = '无';
  else if (/(未结清|没还完|没还清|还有)[^。？?]{0,10}贷款|贷款[^。？?]{0,6}(未结清|没还完|没还清)/.test(text)) next.hasUnpaidLoan = '有';

  if (/冻结[^。？?]{0,6}(解除|解了)|解除[^。？?]{0,6}冻结|没(有)?(被)?冻结|未冻结|无冻结|没冻结/.test(text)) next.accountFrozen = '否';
  else if (/冻结|被冻/.test(text)) next.accountFrozen = '是';

  const specials: SpecialCase[] = [];
  if (/倒闭|破产|灭失|解散|单位没了|单位没有了|老单位[^。？?]{0,6}没|注销/.test(text)) specials.push('单位灭失');
  if (/异地|外地|跨省|转移|接续|两个城市|别的城市/.test(text)) specials.push('异地缴存');
  if (/封存[^。？?]{0,6}(多年|好几年|很久|十年|好多年)|长期封存|好多年/.test(text)) specials.push('长期封存');
  if (/代办|委托|中介|儿子办|女儿办|子女办/.test(text)) specials.push('代办');
  for (const s of specials) {
    if (!next.specialCases.includes(s)) next.specialCases.push(s);
  }
  return next;
}

export function localIntent(text: string): Intent {
  const flags = detectFlags(text);
  if (flags.boundary) return 'boundary';
  if (flags.risk) return 'risk';
  if (ELIGIBILITY_RE.test(text)) return 'eligibility';
  if (/倒闭|破产|灭失|单位没了|异地|两个城市|封存[^。？?]{0,6}(多年|好几年|很久)|长期封存|代办|委托/.test(text)) return 'special';
  if (/材料|证明|多久|几天|时限|到账|渠道|网点|线上|手机|网上|跨省|怎么办理|去哪|哪个机构/.test(text)) return 'guide';
  if (/区别|是什么|怎么算|利息|利率|版本|哪一年|哪条|法律依据|注销|账户还在|一回事|哪些钱|一部分|一样|相同|是不是/.test(text)) return 'rules';
  return 'other';
}

export function sanitizeSlots(raw: unknown): SessionSlots {
  const out: SessionSlots = { ...EMPTY_SESSION_SLOTS, specialCases: [] };
  if (typeof raw !== 'object' || raw === null) return out;
  const r = raw as Record<string, unknown>;
  if (typeof r.city === 'string' && (CITY_VALUES as string[]).includes(r.city)) out.city = r.city as CitySlot;
  if (typeof r.retireStatus === 'string' && (RETIRE_VALUES as string[]).includes(r.retireStatus)) out.retireStatus = r.retireStatus as RetireStatus;
  if (typeof r.accountSealed === 'string' && (YNU_VALUES as string[]).includes(r.accountSealed)) out.accountSealed = r.accountSealed as YesNoUnknown;
  if (typeof r.hasUnpaidLoan === 'string' && (LOAN_VALUES as string[]).includes(r.hasUnpaidLoan)) out.hasUnpaidLoan = r.hasUnpaidLoan as LoanSlot;
  if (typeof r.accountFrozen === 'string' && (YNU_VALUES as string[]).includes(r.accountFrozen)) out.accountFrozen = r.accountFrozen as YesNoUnknown;
  if (Array.isArray(r.specialCases)) {
    for (const s of r.specialCases) {
      if (typeof s === 'string' && (SPECIAL_VALUES as string[]).includes(s) && !out.specialCases.includes(s as SpecialCase)) {
        out.specialCases.push(s as SpecialCase);
      }
    }
  }
  return out;
}

export function sanitizeIntent(raw: unknown): Intent | null {
  return typeof raw === 'string' && (INTENT_VALUES as string[]).includes(raw) ? (raw as Intent) : null;
}

export function mergeSlots(prev: SessionSlots, next: SessionSlots): SessionSlots {
  const out: SessionSlots = { ...prev, specialCases: [...prev.specialCases] };
  if (next.city !== '未知') out.city = next.city;
  if (next.retireStatus !== '未知') out.retireStatus = next.retireStatus;
  if (next.accountSealed !== '未知') out.accountSealed = next.accountSealed;
  if (next.hasUnpaidLoan !== '未知') out.hasUnpaidLoan = next.hasUnpaidLoan;
  if (next.accountFrozen !== '未知') out.accountFrozen = next.accountFrozen;
  for (const s of next.specialCases) {
    if (!out.specialCases.includes(s)) out.specialCases.push(s);
  }
  return out;
}

export function diffSlots(prev: SessionSlots, next: SessionSlots): (keyof SessionSlots)[] {
  const keys = Object.keys(SLOT_LABELS) as (keyof SessionSlots)[];
  return keys.filter((k) => {
    if (k === 'specialCases') return prev.specialCases.join('|') !== next.specialCases.join('|');
    return prev[k] !== next[k];
  });
}

export function sanitizeHistory(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatMessage[] = [];
  for (const item of raw.slice(-40)) {
    if (typeof item !== 'object' || item === null) continue;
    const m = item as Record<string, unknown>;
    if ((m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') {
      out.push({ role: m.role, content: sanitizePrivacy(m.content).text.slice(0, 2000) });
    }
  }
  return out;
}

function byId(id: string): PolicyDocEntry {
  const entry = POLICY_DOCS.find((e) => e.id === id);
  if (!entry) throw new Error(`unknown policy id: ${id}`);
  return entry;
}

const CATEGORY_LABELS: Record<string, string> = {
  national: '国家通用规定',
  city: '地方规定',
  concept: '概念辨析',
  special: '特殊情形',
  fallback: '未收录城市适用说明',
  'anti-fraud': '防骗预警',
};

function toSource(e: PolicyDocEntry): PolicySource {
  return {
    kbId: e.id,
    title: e.docName,
    clause: e.clause ?? CATEGORY_LABELS[e.category] ?? e.category,
    scope: e.scope,
    sourceName: e.issuer,
    sourceUrl: e.sourceUrl,
    excerpt: `${e.summary}\n${e.details.join('\n')}`,
  };
}

function sources(...ids: string[]): PolicySource[] {
  const seen = new Set<string>();
  const out: PolicySource[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(toSource(byId(id)));
  }
  return out.slice(0, 4);
}

function cityRetireId(city: CitySlot): string | null {
  if (city === '北京市') return 'bj-retire-extract';
  if (city === '上海市') return 'sh-retire-extract';
  if (city === '深圳市') return 'sz-retire-extract';
  return null;
}
function cityChannelId(city: CitySlot): string | null {
  if (city === '北京市') return 'bj-channels';
  if (city === '上海市') return 'sh-onestop';
  if (city === '深圳市') return 'sz-channels';
  return null;
}
function cityEntrustId(city: CitySlot): string | null {
  if (city === '北京市') return 'bj-entrust';
  if (city === '上海市') return 'sh-entrust';
  if (city === '深圳市') return 'sz-materials-entrust';
  return null;
}

export const SLOT_QUESTIONS: Record<keyof SessionSlots, string> = {
  city: '您的公积金是在哪个城市缴的？',
  retireStatus: '您办完退休手续了吗？是已退休、快退休还没拿证，还是还没到退休条件？',
  accountSealed: '您的公积金账户封存了吗？',
  hasUnpaidLoan: '您名下有没有还没结清的公积金贷款？',
  accountFrozen: '您的公积金账户有没有被冻结？',
  specialCases: '有没有单位倒闭、异地缴存、长期封存或委托代办的情况？',
};

export interface DeterministicResult {
  verdict: Verdict;
  blockingReasons: string[];
  missingFields: (keyof SessionSlots)[];
  citations: PolicySource[];
  uncertaintyNotice: string;
  suggestedFollowUps: string[];
  cityMention: string | null;
}

const MISSING_ORDER: (keyof SessionSlots)[] = ['retireStatus', 'city', 'hasUnpaidLoan', 'accountFrozen', 'accountSealed'];

export function evaluateRules(input: {
  text: string;
  slots: SessionSlots;
  intent: Intent;
  risk: boolean;
  boundary: boolean;
}): DeterministicResult {
  const { text, slots, intent, risk, boundary } = input;
  const cityMention = detectCityMention(text);
  const blockingReasons: string[] = [];
  if (slots.retireStatus === '未达退休条件') {
    blockingReasons.push(
      '退休状态：尚未达到退休情形。退休销户提取只面向离休、退休情形（《住房公积金管理条例》第二十四条第一款第（六）项）；在职、离职不能按退休口径办理。',
    );
  }
  if (slots.accountSealed === '否') {
    blockingReasons.push(
      '账户状态：账户未封存。深圳要求退休等销户提取先办理封存（《深圳市住房公积金提取管理规定》第十九条）；上海要求账户停缴或封存（《上海市住房公积金提取管理办法》第十条）。请先由单位或中心办理封存/停缴。',
    );
  }
  if (slots.hasUnpaidLoan === '有') {
    blockingReasons.push(
      '贷款：仍有未结清公积金贷款。上海退休"一件事"口径要求本人及配偶无未结清公积金贷款；国家条例未统一规定，其他城市以缴存中心答复为准。请先向缴存中心确认未结清贷款如何处理。',
    );
  }
  if (slots.accountFrozen === '是') {
    blockingReasons.push(
      '账户冻结：账户处于冻结状态。本知识库未查到冻结情形提取的专项条文；请先联系冻结机关与缴存中心确认解除后再申请。',
    );
  }

  const eligibilityIntent = intent === 'eligibility' || (intent === 'other' && ELIGIBILITY_RE.test(text));
  const missingFields = eligibilityIntent
    ? MISSING_ORDER.filter((k) => (k === 'city' ? slots.city === '未知' : slots[k] === '未知')).slice(0, 3)
    : [];

  let verdict: Verdict;
  if (risk) verdict = '风险预警';
  else if (boundary) verdict = '超出范围拒答';
  else if (eligibilityIntent) {
    verdict = blockingReasons.length > 0 ? '暂不能办理' : missingFields.length > 0 ? '需补充信息' : '可办理';
  } else verdict = '政策解答';

  let citations: PolicySource[];
  if (verdict === '风险预警') {
    const cityFraud = slots.city === '上海市' ? 'sh-anti-fraud' : slots.city === '深圳市' ? 'sz-anti-fraud' : 'fraud-free-official';
    citations = sources('fraud-free-official', cityFraud, 'nat-mini-program');
  } else if (verdict === '超出范围拒答') {
    const channel = cityChannelId(slots.city);
    citations = sources('nat-mini-program', channel ?? 'fallback-unknown-city', 'concept-gjj-vs-pension');
  } else if (verdict === '暂不能办理') {
    const ids = ['nat-retire-extract'];
    if (slots.retireStatus === '未达退休条件') ids.push('concept-retire-vs-resign');
    if (slots.accountSealed === '否') ids.push('sz-retire-extract', 'sh-retire-extract');
    if (slots.hasUnpaidLoan === '有') ids.push('sh-onestop');
    citations = sources(...ids);
  } else if (verdict === '需补充信息') {
    citations = sources('nat-retire-extract', cityRetireId(slots.city) ?? 'fallback-unknown-city');
  } else if (verdict === '可办理') {
    const retire = cityRetireId(slots.city);
    const channel = cityChannelId(slots.city);
    citations = retire && channel
      ? sources(retire, channel, 'nat-interest-june30', 'nat-cross-province')
      : sources('fallback-unknown-city', 'nat-retire-extract', 'nat-cross-province', 'nat-mini-program');
  } else {
    const ids: string[] = [];
    const matched = POLICY_DOCS.map((e) => ({
      id: e.id,
      hits: e.keywords.filter((k) => text.includes(k)).length + (e.clause && text.includes(e.clause) ? 2 : 0),
    }))
      .filter((x) => x.hits >= 1)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 2)
      .map((x) => x.id);
    ids.push(...matched);
    if (intent === 'guide') {
      if (/多久|几天|时限|结果|到账/.test(text)) ids.push('nat-procedure-3day');
      if (/跨省|异地/.test(text)) ids.push('nat-cross-province', 'special-transfer');
      if (/材料|证明/.test(text)) ids.push(cityRetireId(slots.city) ?? 'fallback-unknown-city', 'nat-procedure-3day');
      if (/手机|线上|网上|渠道|网点|机构|去哪/.test(text)) ids.push(cityChannelId(slots.city) ?? 'nat-mini-program', 'fallback-unknown-city');
    } else if (intent === 'rules') {
      if (/利息|计息|利率|结息/.test(text)) ids.push('nat-interest', 'nat-interest-june30', 'nat-interest-rate');
      if (/版本|哪年|沿革/.test(text)) ids.push('nat-version');
      if (/注销|销户|账户还在/.test(text)) ids.push('nat-retire-extract');
      if (/区别|离职/.test(text)) ids.push('concept-retire-vs-resign');
      if (/养老金/.test(text)) ids.push('concept-gjj-vs-pension');
      if (/依据|哪一条|法律/.test(text)) ids.push('nat-retire-extract');
    } else if (intent === 'special') {
      if (slots.specialCases.includes('单位灭失') || /倒闭|破产|灭失|单位没了/.test(text)) ids.push('nat-unit-gone', 'special-unit-gone');
      if (slots.specialCases.includes('异地缴存') || /异地|两个城市|转移/.test(text)) ids.push('special-transfer', 'nat-cross-province');
      if (slots.specialCases.includes('长期封存') || /封存/.test(text)) ids.push('special-long-sealed', 'nat-seal-transfer');
      if (slots.specialCases.includes('代办') || /代办|委托/.test(text)) ids.push('special-entrust', cityEntrustId(slots.city) ?? 'special-entrust');
    }
    citations = sources(...ids);
  }

  const notices: string[] = [];
  if (slots.city === '其他城市') {
    notices.push(
      `您提到的${cityMention ?? '该城市'}不在本知识库收录范围（仅北京、上海、深圳）。国家通用规定有明确依据；当地材料、渠道、时限未查到明确规定，绝不推测，请以当地中心现行指南或12329答复为准。`,
    );
  } else if (slots.city === '未知') {
    notices.push('缴存城市尚未确认；各地材料与时限差异较大，确认城市后才能给出当地口径。');
  }
  if (slots.retireStatus === '即将退休未拿证') {
    notices.push(
      '尚未办妥退休手续或未拿退休证明的，能否先提取以缴存地口径为准（如深圳规定不能提交退休文件的应达到法定退休年龄）；国家条例只列离休、退休情形。',
    );
  }
  if (slots.hasUnpaidLoan === '有') {
    notices.push('国家条例未统一规定退休提取须先结清公积金贷款；上海退休"一件事"要求无未结清贷款，其他城市未查到明确规定，以缴存中心答复为准。');
  }
  if (slots.accountFrozen === '是') {
    notices.push('账户冻结的提取限制本知识库未查到专项条文；请先联系冻结机关与缴存中心确认。');
  }
  notices.push('以上依据知识库收录的现行官方文本；办理前以缴存城市公积金中心最新办事指南为准。');
  const uncertaintyNotice = notices.join('\n');

  let suggestedFollowUps: string[];
  if (verdict === '需补充信息') {
    suggestedFollowUps = missingFields.slice(0, 2).map((k) => SLOT_QUESTIONS[k]);
  } else if (verdict === '可办理') {
    suggestedFollowUps = ['需要我把材料清单和办理渠道再说一遍吗？', '想了解线上办或跨省通办怎么办吗？'];
  } else if (verdict === '暂不能办理') {
    suggestedFollowUps = ['想知道这几项阻断怎么解决吗？', '需要我说明官方咨询渠道吗？'];
  } else if (verdict === '风险预警') {
    suggestedFollowUps = ['想知道官方免费办理路径吗？', '需要我说明怎么识别代办骗局吗？'];
  } else if (verdict === '超出范围拒答') {
    suggestedFollowUps = ['想了解退休提取的政策条件吗？', '需要官方自助办理路径吗？'];
  } else {
    suggestedFollowUps = ['还想了解材料或办理时限吗？', '需要我结合您的条件判断能不能办吗？'];
  }

  return { verdict, blockingReasons, missingFields, citations, uncertaintyNotice, suggestedFollowUps, cityMention };
}

function citeLine(citations: PolicySource[]): string {
  if (citations.length === 0) return '';
  return '\n依据：' + citations.slice(0, 2).map((c) => `${c.title} ${c.clause}`).join('；') + '。';
}

export function templateReply(det: DeterministicResult, privacyHit: boolean): string {
  const parts: string[] = [];
  if (privacyHit) parts.push(PRIVACY_NOTICE);
  switch (det.verdict) {
    case '风险预警':
      parts.push(
        '提醒您：住房公积金提取通过官方渠道免费办理，不存在"收费包过""内部渠道"。收费代办、包过承诺都是骗局，请不要付钱，也不要提供身份证原件、银行卡密码、验证码。',
        '您可以自己免费办：全国住房公积金小程序（微信/支付宝）→缴存地中心网上办事大厅或APP→12329热线咨询。',
        '骗提后果：责令限期退回，并限制提取和贷款（《住房公积金管理条例》第四十一条及各地提取规定罚则）。',
      );
      break;
    case '超出范围拒答':
      parts.push(
        '抱歉，这件事超出我的服务范围：我不能查询您的个人账户余额，也不能替您在线提交提取申请，也不提供养老金测算、投资建议。',
        '请通过官方渠道办理：全国住房公积金小程序、缴存城市公积金中心网上办事大厅或线下网点；咨询拨12329。',
        '我可以为您讲解退休销户提取的政策条件、材料和时限。',
      );
      break;
    case '暂不能办理':
      parts.push(
        '按您目前告诉我的条件，暂时还不能办理退休销户提取。卡在这几项：',
        ...det.blockingReasons.map((r, i) => `${i + 1}. ${r}`),
        '条件有变化直接告诉我，我会按新条件重新判断。',
      );
      break;
    case '需补充信息':
      parts.push(
        '还差几个关键条件，我才能准确判断。请告诉我：',
        ...det.missingFields.slice(0, 2).map((k) => SLOT_QUESTIONS[k]),
        '先说通用规定：离休、退休的可以提取账户存储余额（《住房公积金管理条例》第二十四条第一款第（六）项）。',
      );
      break;
    case '可办理':
      parts.push(
        '按您目前的条件，可以办理退休销户提取。',
        ...det.citations.slice(0, 2).map((c) => `${c.title} ${c.clause}：${c.excerpt.split('\n')[0]}`),
        '利息每年6月30日结息；提取全部余额后账户注销（各地口径见出处）。',
      );
      break;
    default:
      if (det.citations.length === 0) {
        parts.push('这个问题本知识库未查到明确规定，我不编造答案。建议咨询缴存城市公积金中心或拨12329。');
      } else {
        parts.push(...det.citations.slice(0, 2).map((c) => `${c.title} ${c.clause}：${c.excerpt.split('\n')[0]}`));
      }
      break;
  }
  parts.push(det.uncertaintyNotice);
  return parts.join('\n') + citeLine(det.citations);
}

export function generationFacts(
  det: DeterministicResult,
  slots: SessionSlots,
  text: string,
  changedFields: (keyof SessionSlots)[],
  privacyHit: boolean,
): Record<string, unknown> {
  return {
    用户问题: text,
    判定结论: det.verdict,
    阻断项: det.blockingReasons,
    待补充条件: det.missingFields.map((k) => ({ 字段: SLOT_LABELS[k], 问法: SLOT_QUESTIONS[k] })),
    当前业务条件: slots,
    本轮变更字段: changedFields.map((k) => SLOT_LABELS[k]),
    不确定性提示: det.uncertaintyNotice,
    隐私提醒: privacyHit ? PRIVACY_NOTICE : '',
    用户提及城市: det.cityMention ?? '',
    政策依据: det.citations.map((c) => ({
      文件: c.title,
      条款: c.clause,
      适用范围: c.scope,
      原文要点: c.excerpt,
    })),
  };
}