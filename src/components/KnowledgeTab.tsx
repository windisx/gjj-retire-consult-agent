import { BookOpen, Clock, ShieldCheck } from 'lucide-react';
import { POLICY_DOCS } from '../../api/shared/policies.ts';

const SCOPE_ORDER = ['全国通用', '北京市', '上海市', '深圳市'] as const;

export default function KnowledgeTab() {
  const byScope = SCOPE_ORDER.map(
    (scope) => [scope, POLICY_DOCS.filter((d) => d.scope === scope).length] as const,
  );
  return (
    <div className="space-y-4">
      <p
        className="border px-4 py-3 text-sm font-semibold"
        style={{
          borderColor: '#fcd34d',
          background: '#fffbeb',
          color: '#92400e',
          borderRadius: 'var(--site-radius)',
        }}
      >
        本页面为框架占位：完整来源逐条核对记录与合规验收报告将在 Step 5 完善。
      </p>

      <section
        className="border p-4"
        style={{ background: 'var(--site-surface)', borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
      >
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <BookOpen size={22} style={{ color: 'var(--site-accent)' }} />
          政策库概览（{POLICY_DOCS.length} 条结构化条目）
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {byScope.map(([scope, count]) => (
            <span
              key={scope}
              className="border px-2 py-1 text-sm font-semibold"
              style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
            >
              {scope} {count} 条
            </span>
          ))}
        </div>
        <p className="mt-2 text-sm" style={{ color: 'var(--site-muted)' }}>
          每条均含文件名称、发布机构、适用范围、官方原文链接与时效说明；助手回复中的出处卡片全部来自本库，不引用库外内容。
        </p>
        <details className="mt-3">
          <summary className="cursor-pointer font-semibold" style={{ color: 'var(--site-accent)' }}>
            展开查看全部条目清单
          </summary>
          <ul className="mt-2 space-y-2">
            {POLICY_DOCS.map((d) => (
              <li
                key={d.id}
                className="border p-2 text-sm"
                style={{ borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
              >
                <p className="font-semibold">
                  《{d.docName}》{d.clause ?? ''}（{d.scope}）
                </p>
                <p style={{ color: 'var(--site-muted)' }}>发布机构：{d.issuer}</p>
                <a
                  href={d.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                  style={{ color: 'var(--site-accent)' }}
                >
                  官方原文
                </a>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section
        className="border p-4"
        style={{ background: 'var(--site-surface)', borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
      >
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ShieldCheck size={22} style={{ color: 'var(--site-accent)' }} />
          合规声明
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-base">
          <li>结论仅来自收录的官方条文；未收录城市的细则明确告知「未查到当地规定」，不推测、不编造。</li>
          <li>不采集、不保存身份证号与银行账户信息；对话中出现的证件号、卡号在内存中即时脱敏。</li>
          <li>官方渠道办理全程免费；「收费包过」「内部渠道」「加急费」均为骗局，助手会主动预警。</li>
          <li>超出公积金咨询范围的请求（查余额、代提交、养老金测算、投资建议等）明确拒答并引导官方渠道。</li>
        </ul>
      </section>

      <section
        className="border p-4"
        style={{ background: 'var(--site-surface)', borderColor: 'var(--site-border)', borderRadius: 'var(--site-radius)' }}
      >
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Clock size={22} style={{ color: 'var(--site-accent)' }} />
          时效说明
        </h2>
        <p className="mt-2 text-base">
          国家条例采用 2026 年第三次修订文本（国务院令第844号，2026-09-20 施行），退休提取对应第二十四条第一款第（六）项；
          深圳市采用 2025-12-15 起施行的现行规定。各条目附时效提示，避免引用已废止的旧条款号。
        </p>
      </section>
    </div>
  );
}