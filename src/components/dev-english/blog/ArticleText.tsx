import React from 'react';
import type { ArticleBlock } from '@/types/dev-english';
import { parseInline, parseMarkdown, type Inline, type MarkdownPart } from '@/lib/dev-english/blog/markdown';

function InlineText({ text }: { text: string }) {
  return <Parts parts={parseInline(text)} />;
}

function Parts({ parts }: { parts: Inline[] }) {
  return parts.map((part, at) => {
    switch (part.type) {
      case 'code':
        return <code key={at} className="break-words rounded bg-slate-800 px-1 py-0.5 font-mono text-[0.88em] text-slate-100">{part.text}</code>;
      case 'bold':
        return <strong key={at} className="font-semibold text-slate-100"><Parts parts={part.children} /></strong>;
      case 'italic':
        return <em key={at}><Parts parts={part.children} /></em>;
      case 'link':
        return (
          <a
            key={at}
            href={part.href}
            target="_blank"
            rel="noreferrer"
            className="text-indigo-400 underline decoration-indigo-400/40 underline-offset-2 hover:decoration-indigo-400 focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            <Parts parts={part.children} />
          </a>
        );
      default:
        return <React.Fragment key={at}>{part.text}</React.Fragment>;
    }
  });
}

function Code({ text }: { text: string }) {
  return (
    <pre tabIndex={0} aria-label="Đoạn code" className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-500">
      <code>{text}</code>
    </pre>
  );
}

function Part({ part }: { part: MarkdownPart }) {
  switch (part.type) {
    case 'heading': {
      const Tag = `h${part.level}` as const;
      const look = { 2: 'pt-5 text-xl font-bold', 3: 'pt-3 text-lg font-semibold', 4: 'pt-1 text-base font-semibold' }[part.level];
      return <Tag className={`${look} leading-snug text-slate-100`}><InlineText text={part.text} /></Tag>;
    }
    case 'code':
      return <Code text={part.text} />;
    case 'quote':
      return <blockquote className="whitespace-pre-line border-l-2 border-slate-700 pl-4 text-slate-300"><InlineText text={part.text} /></blockquote>;
    case 'list':
      return (
        <ul className="space-y-1.5">
          {part.items.map(({ depth, sign, text }, at) => (
            <li key={at} className="flex gap-2.5" style={{ paddingLeft: `${depth * 1.25}rem` }}>
              <span className="min-w-3 shrink-0 tabular-nums text-slate-400">{sign}</span>
              <span className="min-w-0 break-words"><InlineText text={text} /></span>
            </li>
          ))}
        </ul>
      );
    case 'table': {
      const [head, ...rows] = part.rows;
      return (
        <div tabIndex={0} role="region" aria-label="Bảng" className="overflow-x-auto rounded-xl border border-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-500">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900">
              <tr>{head.map((cell, at) => <th key={at} scope="col" className="px-3 py-2 font-semibold text-slate-100"><InlineText text={cell} /></th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((cells, row) => (
                <tr key={row}>{cells.map((cell, at) => <td key={at} className="px-3 py-2 align-top"><InlineText text={cell} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    default:
      return <p className="whitespace-pre-line break-words"><InlineText text={part.text} /></p>;
  }
}

/** Markdown of an article or of the AI. It becomes elements of the page, never HTML, so nothing in it can run. */
export const Markdown = React.memo(function Markdown({ text }: { text: string }) {
  return parseMarkdown(text).map((part, at) => <Part key={at} part={part} />);
});

/** `reading` is the block being read aloud. `data-block` tells where on the page each one is. */
export function ArticleBlocks({ blocks, translation, reading = null }: { blocks: ArticleBlock[]; translation?: Record<string, string>; reading?: number | null }) {
  return blocks.map((block, at) => {
    if (block.type === 'code') return <Code key={at} text={block.code} />;
    if (block.type === 'image') {
      return (
        // The pictures stay on the site of the blog, whose address is not known before.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={at} src={block.src} alt={block.alt} loading="lazy" referrerPolicy="no-referrer" className="mx-auto h-auto max-w-full rounded-xl bg-white" />
      );
    }
    const translated = translation?.[block.md];
    const isWaiting = translation && !translated;
    return (
      <div
        key={at}
        data-block={at}
        lang={isWaiting ? 'en' : undefined}
        className={`space-y-4 ${isWaiting ? 'opacity-50' : ''} ${at === reading ? 'rounded-lg bg-indigo-500/10 shadow-[0_0_0_0.5rem] shadow-indigo-500/10' : ''}`}
      >
        <Markdown text={translated ?? block.md} />
      </div>
    );
  });
}
