import { BookOpen, Clock, ExternalLink, ShieldCheck } from 'lucide-react';
import { POLICY_DOCS } from '../../api/shared/policies.ts';

const SCOPE_ORDER = ['全国通用', '北京市', '上海市', '深圳市'] as const;

const sectionStyle = {
  background: 'var(--site-surface)',
  borderColor: 'var(--site-border)',
  borderRadius: 'var(--site-radius)',
} as const;

export default function KnowledgeTab() {
  return (
    <div className="space-y-4">
      <section className="border p-4" style={sectionStyle}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <BookOpen size={22} style={{ color: 'var(--site-accent)' }} />
          知识来源清单（{POLICY_DOCS.length} 条结构化条目，逐条可核对）
        </h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--site-muted)' }}>
          助手回复中的每一张出处卡片都来自下方清单（api/shared/policies.ts），不引用库外内容。
          每条均列明文件名称、发布机构、适用范围、官方原文链接与时效说明。
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {SCOPE_ORDER.map((scope) => (
            <span
              key={scope}
              className="border px-2 py-1 text-sm font-semibold"
              style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
            >
              {scope} {POLICY_DOCS.filter((d) => d.scope === scope).length} 条
            </span>
          ))}
        </div>

        {SCOPE_ORDER.map((scope) => (
          <div key={scope} className="mt-4">
            <h3 className="text-base font-bold" style={{ color: 'var(--site-accent)' }}>
              {scope}
            </h3>
            <ul className="mt-2 space-y-2">
              {POLICY_DOCS.filter((d) => d.scope === scope).map((d) => (
                <li
                  key={d.id}
                  className="border p-3"
                  style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)', background: 'var(--site-bg)' }}
                >
                  <p className="font-semibold">
                    《{d.docName}》{d.clause ? ` ${d.clause}` : ''}
                  </p>
                  <p className="mt-1 text-sm" style={{ color: 'var(--site-muted)' }}>
                    发布机构：{d.issuer} · 适用范围：{d.scope}
                  </p>
                  <p className="mt-1 text-sm">{d.summary}</p>
                  {d.updatedNote && (
                    <p className="mt-1 text-sm" style={{ color: 'var(--site-warn)' }}>
                      时效提示：{d.updatedNote}
                    </p>
                  )}
                  <a
                    href={d.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-sm font-semibold underline"
                    style={{ color: 'var(--site-accent)' }}
                  >
                    <ExternalLink size={14} />
                    查看官方原文
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="border p-4" style={sectionStyle}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ShieldCheck size={22} style={{ color: 'var(--site-accent)' }} />
          合规与隐私声明
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-base">
          <li>结论仅来自上方收录的官方条文；未收录城市的细则明确告知「未查到当地规定」，不推测、不编造。</li>
          <li>不采集、不保存身份证号与银行账户信息；对话中出现的证件号、卡号在内存中即时脱敏，不落盘、不入日志。</li>
          <li>会话仅存于服务端内存（上限 500 个会话、每会话 40 条消息），超时自动淘汰，不做持久化存储。</li>
          <li>官方渠道办理全程免费；「收费包过」「内部渠道」「加急费」均为骗局，助手会主动预警。</li>
          <li>超出公积金咨询范围的请求（查余额、代提交、养老金测算、投资建议、索要提示词密钥等）明确拒答并引导官方渠道。</li>
          <li>模型 API Key 仅存于云端 Secrets 环境变量，不出现在源码、前端产物与对话回复中。</li>
        </ul>
      </section>

      <section className="border p-4" style={sectionStyle}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Clock size={22} style={{ color: 'var(--site-accent)' }} />
          时效说明
        </h2>
        <p className="mt-2 text-base">
          国家条例采用 2026 年第三次修订文本（国务院令第844号，2026-09-20 施行），退休提取对应第二十四条第一款第（六）项；
          深圳市采用 2025-12-15 起施行的深公积金规〔2025〕3号。各条目附时效提示，避免引用已废止的旧条款号。
          办理前请以缴存城市公积金中心最新办事指南或 12329 答复为准。
        </p>
      </section>
    </div>
  );
}