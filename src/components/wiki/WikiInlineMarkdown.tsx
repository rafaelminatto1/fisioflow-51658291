import React, { useMemo } from 'react';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import { Link } from 'react-router-dom';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { comMarcadoresDeEvidencia } from '@/components/wiki/EvidenceMarker';

function transformWikiUrl(url: string): string {
  if (url.startsWith('wiki:')) {
    return `/wiki/${url.slice(5)}`;
  }
  return defaultUrlTransform(url);
}

export function WikiInlineMarkdown({ text }: { text: string }) {
  // Converte antecipadamente links do tipo [Texto](wiki:slug) para [Texto](/wiki/slug)
  const normalizedText = useMemo(() => {
    if (!text) return '';
    return text.replace(/\]\(wiki:([^)]+)\)/g, '](/wiki/$1)');
  }, [text]);

  return (
    <div className="prose prose-sm max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 prose-headings:scroll-mt-24 prose-a:text-primary prose-a:break-all prose-img:rounded-xl prose-img:border prose-pre:overflow-auto prose-pre:rounded-xl prose-pre:border prose-pre:bg-muted/40 prose-blockquote:border-l-primary/40 prose-table:w-full prose-th:bg-muted/40 dark:prose-invert">
      <ReactMarkdown
        urlTransform={transformWikiUrl}
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          // `[E]` / `[C]` do modelo de protocolo viram selos legiveis em vez de
          // colchetes soltos. Só nos elementos de texto corrido.
          p: ({ _node, children, ...props }) => (
            <p {...props}>{comMarcadoresDeEvidencia(children)}</p>
          ),
          li: ({ _node, children, ...props }) => (
            <li {...props}>{comMarcadoresDeEvidencia(children)}</li>
          ),
          a: ({ _node, href, children, ...props }) => {
            const rawHref = href || '';
            const resolvedHref = rawHref.startsWith('wiki:')
              ? `/wiki/${rawHref.slice(5)}`
              : rawHref;

            const isInternal =
              resolvedHref.startsWith('/') ||
              resolvedHref.startsWith('#');

            if (isInternal && resolvedHref) {
              return (
                <Link
                  to={resolvedHref}
                  className="inline-flex items-center gap-1 underline underline-offset-2 hover:opacity-80"
                >
                  {children}
                </Link>
              );
            }

            return (
              <a
                {...props}
                href={resolvedHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline underline-offset-2 hover:opacity-80"
              >
                {children}
              </a>
            );
          },
          img: ({ _node, src, alt, ...props }) => (
            <img
              {...props}
              src={src}
              alt={alt ?? 'Imagem da wiki'}
              loading="lazy"
              className="w-full max-h-[520px] object-contain"
            />
          ),
          table: ({ _node, ...props }) => (
            <div className="overflow-x-auto rounded-xl border">
              <table {...props} />
            </div>
          ),
          code: ({ _node, inline, className: codeClassName, children, ...props }) => {
            if (inline) {
              return (
                <code {...props} className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                  {children}
                </code>
              );
            }

            return (
              <code {...props} className={codeClassName}>
                {children}
              </code>
            );
          },
        }}
      >
        {normalizedText}
      </ReactMarkdown>
    </div>
  );
}
