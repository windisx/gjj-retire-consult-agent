// 结构化政策知识库（v0.1 种子版：仅国家层面《住房公积金管理条例》确有把握的条文）
// 扩充城市级提取办法、办事指南、跨省通办清单时，必须逐条注明文件名称与官方来源，严禁编造。

export interface PolicyEntry {
  id: string;
  kind: 'regulation' | 'interpretation';
  title: string;
  clause: string;
  text: string;
  scope: string;
  sourceName: string;
  sourceUrl: string;
  keywords: string[];
}

export const POLICY_KB: PolicyEntry[] = [
  {
    id: 'kb-retire-extract',
    kind: 'regulation',
    title: '住房公积金管理条例',
    clause: '第二十四条第一款第（二）项',
    text: '职工有下列情形之一的，可以提取职工住房公积金账户内的存储余额：……（二）离休、退休的；……',
    scope: '全国（行政法规层面）',
    sourceName: '国家法律法规数据库',
    sourceUrl: 'https://flk.npc.gov.cn',
    keywords: ['退休', '离休', '提取', '余额', '销户'],
  },
  {
    id: 'kb-account-cancel',
    kind: 'regulation',
    title: '住房公积金管理条例',
    clause: '第二十四条第二款',
    text: '依照前款第（二）、（三）、（四）项规定，提取职工住房公积金的，应当同时注销职工住房公积金账户。',
    scope: '全国（行政法规层面）',
    sourceName: '国家法律法规数据库',
    sourceUrl: 'https://flk.npc.gov.cn',
    keywords: ['注销', '销户', '退休', '提取'],
  },
  {
    id: 'kb-procedure-3day',
    kind: 'regulation',
    title: '住房公积金管理条例',
    clause: '第二十五条',
    text: '职工提取住房公积金账户内的存储余额的，所在单位应当予以核实，并出具提取证明。职工应当持提取证明向住房公积金管理中心申请提取住房公积金。住房公积金管理中心应当自受理申请之日起3日内作出准予提取或者不准提取的决定，并通知申请人；准予提取的，由受委托银行办理支付手续。',
    scope: '全国（行政法规层面）',
    sourceName: '国家法律法规数据库',
    sourceUrl: 'https://flk.npc.gov.cn',
    keywords: ['提取证明', '材料', '时限', '3日', '受理', '办理', '银行'],
  },
  {
    id: 'kb-seal-transfer',
    kind: 'regulation',
    title: '住房公积金管理条例',
    clause: '第十五条第二款',
    text: '单位与职工终止劳动关系的，单位应当自劳动关系终止之日起30日内向住房公积金管理中心办理变更登记，并办理职工住房公积金账户转移或者封存手续。',
    scope: '全国（行政法规层面）',
    sourceName: '国家法律法规数据库',
    sourceUrl: 'https://flk.npc.gov.cn',
    keywords: ['封存', '转移', '终止劳动关系', '离职', '单位'],
  },
  {
    id: 'kb-interest',
    kind: 'regulation',
    title: '住房公积金管理条例',
    clause: '第二十一条',
    text: '住房公积金自存入职工住房公积金账户之日起按照国家规定的利率计息。',
    scope: '全国（行政法规层面）',
    sourceName: '国家法律法规数据库',
    sourceUrl: 'https://flk.npc.gov.cn',
    keywords: ['结息', '计息', '利息', '利率'],
  },
  {
    id: 'kb-version',
    kind: 'interpretation',
    title: '住房公积金管理条例（版本说明）',
    clause: '沿革',
    text: '《住房公积金管理条例》1999年以国务院令第262号发布，2002年以国务院令第350号修订，2019年经国务院令第710号《国务院关于修改部分行政法规的决定》修改。引用时应以现行有效文本为准。',
    scope: '全国',
    sourceName: '国家法律法规数据库 / 中国政府网',
    sourceUrl: 'https://flk.npc.gov.cn',
    keywords: ['版本', '修订', '现行', '条例'],
  },
  {
    id: 'kb-city-scope',
    kind: 'interpretation',
    title: '城市实施细则适用说明',
    clause: '适用范围提示',
    text: '国家条例仅规定提取情形、提取证明与受理决定时限等原则性内容；具体材料清单、线上办理渠道、跨省通办安排与到账时间，以缴存城市住房公积金管理中心公布的现行办事指南为准，各地存在差异。未查到某城市具体规定时，应明确说明"未查到该市规定"，不得推测。',
    scope: '提示性说明（非政策条文）',
    sourceName: '本项目知识库编写说明',
    sourceUrl: 'https://flk.npc.gov.cn',
    keywords: ['城市', '异地', '材料', '线上', '跨省', '差异', '指南'],
  },
  {
    id: 'kb-concept-diff',
    kind: 'interpretation',
    title: '概念区分说明',
    clause: '口径说明',
    text: '住房公积金是单位及其在职职工缴存的长期住房储金，归职工个人所有；基本养老金是社会保险待遇，二者制度不同。退休销户提取（离休、退休情形，提取后注销账户）与离职提取（终止劳动关系等情形）适用条件不同，不可混用。',
    scope: '解释性说明（依据条例第二条、第二十四条）',
    sourceName: '国家法律法规数据库',
    sourceUrl: 'https://flk.npc.gov.cn',
    keywords: ['养老金', '离职', '区别', '公积金', '退休'],
  },
];

export function findSourcesForText(reply: string): PolicyEntry[] {
  const matched = POLICY_KB.filter((entry) => {
    if (reply.includes(entry.clause) && entry.kind === 'regulation') return true;
    const hits = entry.keywords.filter((k) => reply.includes(k)).length;
    return hits >= 2;
  });
  return matched.slice(0, 4);
}

export function kbToPromptText(): string {
  return POLICY_KB.map(
    (e) =>
      `[${e.id}]《${e.title}》${e.clause}（${e.scope}，来源：${e.sourceName} ${e.sourceUrl}）\n${e.text}`,
  ).join('\n\n');
}