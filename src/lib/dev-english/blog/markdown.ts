/** Reads the small part of Markdown that articles, translations and AI answers use. */

export type Inline =
  | { type: 'text' | 'code'; text: string }
  | { type: 'bold' | 'italic'; children: Inline[] }
  | { type: 'link'; href: string; children: Inline[] };

export interface ListItem {
  depth: number;
  /** "•" or the number as written. */
  sign: string;
  text: string;
}

export type MarkdownPart =
  | { type: 'heading'; level: 2 | 3 | 4; text: string }
  | { type: 'paragraph' | 'quote' | 'code'; text: string }
  | { type: 'list'; items: ListItem[] }
  | { type: 'table'; rows: string[][] };

const INLINE = /`([^`\n]+)`|\[((?:[^[\]]|`[^`]*`)+)\]\((https?:\/\/[^\s)]+)\)|\*\*(?!\s)([\s\S]+?)(?<!\s)\*\*|(?<![\w*])\*(?![\s*])([^*]+?)(?<!\s)\*(?![\w*])/;

export function parseInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let rest = text;
  for (let match = rest.match(INLINE); match; match = rest.match(INLINE)) {
    const at = match.index ?? 0;
    if (at > 0) parts.push({ type: 'text', text: rest.slice(0, at) });
    const [whole, code, label, href, bold, italic] = match;
    if (code !== undefined) parts.push({ type: 'code', text: code });
    else if (href !== undefined) parts.push({ type: 'link', href, children: parseInline(label) });
    else if (bold !== undefined) parts.push({ type: 'bold', children: parseInline(bold) });
    else parts.push({ type: 'italic', children: parseInline(italic) });
    rest = rest.slice(at + whole.length);
  }
  if (rest) parts.push({ type: 'text', text: rest });
  return parts;
}

const LIST = /^(\s*)(?:([-*•])|(\d+)[.)])\s+(.*)$/;
const isTableRow = (line: string) => /^\|.*\|$/.test(line.trim());

export function parseMarkdown(markdown: string): MarkdownPart[] {
  const parts: MarkdownPart[] = [];
  let fence: string[] | null = null;
  /** An empty line starts a new paragraph, a single line break does not. */
  let isFresh = true;
  for (const line of markdown.split('\n')) {
    if (/^\s*```/.test(line)) {
      if (fence) parts.push({ type: 'code', text: fence.join('\n') });
      fence = fence ? null : [];
      isFresh = true;
      continue;
    }
    if (fence) {
      fence.push(line);
      continue;
    }
    const last = isFresh ? undefined : parts.at(-1);
    if (!line.trim()) {
      isFresh = true;
      continue;
    }
    isFresh = false;
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const item = line.match(LIST);
    if (heading) parts.push({ type: 'heading', level: Math.min(4, Math.max(2, heading[1].length)) as 2 | 3 | 4, text: heading[2] });
    else if (item) {
      const row = { depth: Math.min(4, Math.floor(item[1].length / 2)), sign: item[3] ? `${item[3]}.` : '•', text: item[4] };
      // AI answers put an empty line between the entries of one list.
      const list = parts.at(-1);
      if (list?.type === 'list') list.items.push(row);
      else parts.push({ type: 'list', items: [row] });
    } else if (isTableRow(line)) {
      const cells = line.trim().slice(1, -1).split('|').map((cell) => cell.trim());
      if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) continue;
      if (last?.type === 'table') last.rows.push(cells);
      else parts.push({ type: 'table', rows: [cells] });
    } else if (/^>/.test(line)) {
      const text = line.replace(/^>\s?/, '');
      if (last?.type === 'quote') last.text += `\n${text}`;
      else parts.push({ type: 'quote', text });
    } else if (last?.type === 'paragraph') last.text += `\n${line}`;
    else if (last?.type === 'list' && /^\s{2,}/.test(line)) last.items[last.items.length - 1].text += ` ${line.trim()}`;
    else parts.push({ type: 'paragraph', text: line });
  }
  // An answer that is still being written can end inside a code block.
  if (fence?.length) parts.push({ type: 'code', text: fence.join('\n') });
  return parts;
}
