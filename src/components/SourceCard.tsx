import { BookOpen, ExternalLink } from 'lucide-react';
import type { PolicySource } from '../../api/shared/types.ts';

export default function SourceCard({ source }: { source: PolicySource }) {
  return (
    <div
      className="border p-3 text-base"
      style={{
        borderColor: 'var(--site-border)',
        borderRadius: 'var(--site-radius)',
        background: 'var(--site-bg)',
      }}
    >
      <div className="flex items-start gap-2">
        <BookOpen size={18} className="mt-1 shrink-0" style={{ color: 'var(--site-accent)' }} />
        <div className="min-w-0">
          <p className="font-semibold">
            《{source.title}》{source.clause}
          </p>
          <p className="text-sm" style={{ color: 'var(--site-muted)' }}>
            发布机构：{source.sourceName} · 适用范围：{source.scope}
          </p>
          <p className="mt-1 text-sm leading-relaxed">{source.excerpt}</p>
          <a
            href={source.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-sm font-semibold underline"
            style={{ color: 'var(--site-accent)' }}
          >
            查看官方原文
            <ExternalLink size={14} />
          </a>
        </div>
      </div>
    </div>
  );
}