export type InlineMarkdownToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'code'; text: string }
  | { type: 'italic'; text: string };

export type MarkdownBlock =
  | { type: 'codeblock'; language: string; code: string }
  | { type: 'heading'; level: 1 | 2 | 3; tokens: InlineMarkdownToken[] }
  | { type: 'blockquote'; tokens: InlineMarkdownToken[] }
  | { type: 'list'; ordered: boolean; items: InlineMarkdownToken[][] }
  | { type: 'paragraph'; tokens: InlineMarkdownToken[] };

const INLINE_MARKDOWN_REGEX = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;

/** Parse inline markdown spans (**bold**, `code`, *italic*) into flat tokens. */
export function parseInlineMarkdownTokens(text: string): InlineMarkdownToken[] {
  const tokens: InlineMarkdownToken[] = [];
  const regex = new RegExp(INLINE_MARKDOWN_REGEX.source, 'g');
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }

    const matchedText = match[0];
    if (matchedText.startsWith('**') && matchedText.endsWith('**')) {
      tokens.push({ type: 'bold', text: matchedText.slice(2, -2) });
    } else if (matchedText.startsWith('`') && matchedText.endsWith('`')) {
      tokens.push({ type: 'code', text: matchedText.slice(1, -1) });
    } else if (matchedText.startsWith('*') && matchedText.endsWith('*')) {
      tokens.push({ type: 'italic', text: matchedText.slice(1, -1) });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ type: 'text', text }];
}

/** Parse markdown content into ordered blocks matching MarkdownMessage rendering. */
export function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  if (!content) return [];

  const lines = content.split('\n');
  const blocks: MarkdownBlock[] = [];
  let currentList: { ordered: boolean; items: InlineMarkdownToken[][] } | null = null;
  let codeBlock: { language: string; lines: string[] } | null = null;

  const flushList = () => {
    if (!currentList) return;
    blocks.push({ type: 'list', ordered: currentList.ordered, items: currentList.items });
    currentList = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (line.startsWith('```')) {
      if (codeBlock) {
        blocks.push({
          type: 'codeblock',
          language: codeBlock.language,
          code: codeBlock.lines.join('\n'),
        });
        codeBlock = null;
      } else {
        flushList();
        codeBlock = { language: line.slice(3).trim(), lines: [] };
      }
      continue;
    }

    if (codeBlock) {
      codeBlock.lines.push(rawLine);
      continue;
    }

    if (!line.trim()) {
      flushList();
      continue;
    }

    if (line.startsWith('### ')) {
      flushList();
      blocks.push({ type: 'heading', level: 3, tokens: parseInlineMarkdownTokens(line.slice(4)) });
      continue;
    }
    if (line.startsWith('## ')) {
      flushList();
      blocks.push({ type: 'heading', level: 2, tokens: parseInlineMarkdownTokens(line.slice(3)) });
      continue;
    }
    if (line.startsWith('# ')) {
      flushList();
      blocks.push({ type: 'heading', level: 1, tokens: parseInlineMarkdownTokens(line.slice(2)) });
      continue;
    }

    if (line.startsWith('> ')) {
      flushList();
      blocks.push({ type: 'blockquote', tokens: parseInlineMarkdownTokens(line.slice(2)) });
      continue;
    }

    const bulletMatch = line.match(/^(\s*)([-*])\s+(.+)$/);
    if (bulletMatch) {
      if (!currentList || currentList.ordered) {
        flushList();
        currentList = { ordered: false, items: [] };
      }
      currentList.items.push(parseInlineMarkdownTokens(bulletMatch[3]));
      continue;
    }

    const numberedMatch = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
    if (numberedMatch) {
      if (!currentList || !currentList.ordered) {
        flushList();
        currentList = { ordered: true, items: [] };
      }
      currentList.items.push(parseInlineMarkdownTokens(numberedMatch[3]));
      continue;
    }

    flushList();
    blocks.push({ type: 'paragraph', tokens: parseInlineMarkdownTokens(line) });
  }

  if (codeBlock) {
    blocks.push({
      type: 'codeblock',
      language: codeBlock.language,
      code: codeBlock.lines.join('\n'),
    });
  }
  flushList();

  return blocks;
}

/** Extract all rendered text leaf strings from parsed markdown blocks in document order. */
export function extractMarkdownTextLeaves(content: string): string[] {
  const blocks = parseMarkdownBlocks(content);
  const leaves: string[] = [];

  for (const block of blocks) {
    if (block.type === 'codeblock') {
      leaves.push(block.code);
    } else if (block.type === 'list') {
      for (const item of block.items) {
        for (const token of item) {
          leaves.push(token.text);
        }
      }
    } else {
      for (const token of block.tokens) {
        leaves.push(token.text);
      }
    }
  }

  return leaves;
}
