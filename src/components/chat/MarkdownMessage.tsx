'use client';

import React from 'react';
import { InlineMarkdownToken, MarkdownBlock, parseMarkdownBlocks } from '@/lib/markdown-parser';
import { countTextSearchMatches, normalizeChatSearchQuery } from '@/lib/chat-search';
import { HighlightedText } from './HighlightedText';

interface MarkdownMessageProps {
  content: string;
  searchQuery?: string;
  matchStartIndex?: number;
  activeMatchIndex?: number;
}

interface AnnotatedLeaf {
  text: string;
  startIndex: number;
  matchCount: number;
}

type AnnotatedInlineToken = {
  type: InlineMarkdownToken['type'];
  leaf: AnnotatedLeaf;
};

type AnnotatedMarkdownBlock =
  | { type: 'codeblock'; language: string; leaf: AnnotatedLeaf }
  | { type: 'heading'; level: 1 | 2 | 3; tokens: AnnotatedInlineToken[] }
  | { type: 'blockquote'; tokens: AnnotatedInlineToken[] }
  | { type: 'list'; ordered: boolean; items: AnnotatedInlineToken[][] }
  | { type: 'paragraph'; tokens: AnnotatedInlineToken[] };

function annotateBlocksWithMatchOffsets(
  blocks: MarkdownBlock[],
  normalizedQuery: string,
  matchStartIndex: number
): AnnotatedMarkdownBlock[] {
  let cursor = matchStartIndex;

  const toLeaf = (text: string): AnnotatedLeaf => {
    if (!normalizedQuery) {
      return { text, startIndex: cursor, matchCount: 0 };
    }
    const startIndex = cursor;
    const matchCount = countTextSearchMatches(text, normalizedQuery);
    cursor += matchCount;
    return { text, startIndex, matchCount };
  };

  const toInlineTokens = (tokens: InlineMarkdownToken[]): AnnotatedInlineToken[] =>
    tokens.map((token) => ({
      type: token.type,
      leaf: toLeaf(token.text),
    }));

  return blocks.map((block) => {
    if (block.type === 'codeblock') {
      return { type: 'codeblock', language: block.language, leaf: toLeaf(block.code) };
    }
    if (block.type === 'list') {
      return {
        type: 'list',
        ordered: block.ordered,
        items: block.items.map(toInlineTokens),
      };
    }
    if (block.type === 'heading') {
      return {
        type: 'heading',
        level: block.level,
        tokens: toInlineTokens(block.tokens),
      };
    }
    if (block.type === 'blockquote') {
      return {
        type: 'blockquote',
        tokens: toInlineTokens(block.tokens),
      };
    }
    return {
      type: 'paragraph',
      tokens: toInlineTokens(block.tokens),
    };
  });
}

export function MarkdownMessage({
  content,
  searchQuery = '',
  matchStartIndex = 0,
  activeMatchIndex = -1,
}: MarkdownMessageProps) {
  if (!content) return null;

  const normalizedQuery = normalizeChatSearchQuery(searchQuery);
  const blocks = annotateBlocksWithMatchOffsets(
    parseMarkdownBlocks(content),
    normalizedQuery,
    matchStartIndex
  );

  const renderLeaf = (leaf: AnnotatedLeaf) => {
    if (!normalizedQuery || leaf.matchCount === 0) return leaf.text;
    return (
      <HighlightedText
        text={leaf.text}
        query={normalizedQuery}
        startMatchIndex={leaf.startIndex}
        activeMatchIndex={activeMatchIndex}
      />
    );
  };

  const renderInlineTokens = (tokens: AnnotatedInlineToken[]): React.ReactNode[] =>
    tokens.map((token, idx) => {
      const rendered = renderLeaf(token.leaf);
      if (token.type === 'bold') {
        return (
          <strong key={idx} className="font-bold text-indigo-300">
            {rendered}
          </strong>
        );
      }
      if (token.type === 'code') {
        return (
          <code
            key={idx}
            className="px-1.5 py-0.5 rounded-md bg-slate-800 text-amber-300 text-xs font-mono font-semibold"
          >
            {rendered}
          </code>
        );
      }
      if (token.type === 'italic') {
        return (
          <em key={idx} className="italic text-slate-300">
            {rendered}
          </em>
        );
      }
      return <React.Fragment key={idx}>{rendered}</React.Fragment>;
    });

  return (
    <div className="space-y-1">
      {blocks.map((block, index) => {
        if (block.type === 'codeblock') {
          return (
            <pre
              key={`code-${index}`}
              className="my-3 p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-xs font-mono overflow-x-auto leading-relaxed"
            >
              <code>{renderLeaf(block.leaf)}</code>
            </pre>
          );
        }

        if (block.type === 'heading') {
          const children = renderInlineTokens(block.tokens);
          if (block.level === 3) {
            return (
              <h4 key={`h3-${index}`} className="text-sm font-bold text-white uppercase tracking-wider mt-3 mb-1.5">
                {children}
              </h4>
            );
          }
          if (block.level === 2) {
            return (
              <h3 key={`h2-${index}`} className="text-base font-bold text-indigo-200 mt-4 mb-2">
                {children}
              </h3>
            );
          }
          return (
            <h2 key={`h1-${index}`} className="text-lg font-extrabold text-white mt-4 mb-2">
              {children}
            </h2>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={`quote-${index}`}
              className="border-l-2 border-indigo-500 bg-indigo-950/20 px-3 py-1.5 my-2 rounded-r-lg text-slate-300 text-xs italic"
            >
              {renderInlineTokens(block.tokens)}
            </blockquote>
          );
        }

        if (block.type === 'list') {
          if (block.ordered) {
            return (
              <ol
                key={`ol-${index}`}
                className="space-y-1.5 my-2 pl-4 list-decimal marker:text-indigo-400 font-medium"
              >
                {block.items.map((item, idx) => (
                  <li key={idx} className="text-slate-200 text-sm leading-relaxed">
                    {renderInlineTokens(item)}
                  </li>
                ))}
              </ol>
            );
          }
          return (
            <ul key={`ul-${index}`} className="space-y-1.5 my-2 pl-4 list-disc marker:text-indigo-400">
              {block.items.map((item, idx) => (
                <li key={idx} className="text-slate-200 text-sm leading-relaxed">
                  {renderInlineTokens(item)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`p-${index}`} className="text-slate-200 text-sm leading-relaxed my-1.5">
            {renderInlineTokens(block.tokens)}
          </p>
        );
      })}
    </div>
  );
}
