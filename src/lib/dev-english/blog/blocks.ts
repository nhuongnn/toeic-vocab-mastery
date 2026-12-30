import type { ArticleBlock } from '@/types/dev-english';

/**
 * Turns the HTML of an article into blocks of Markdown, code and images. Works on the server and in the
 * browser, where pasted articles are read. No HTML of the page is kept, so nothing in it can run.
 */

const SKIPPED = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'BUTTON', 'IFRAME', 'FORM', 'VIDEO', 'AUDIO', 'CANVAS', 'HEAD', 'NAV', 'HEADER', 'FOOTER', 'ASIDE']);
const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,pre,ul,ol,blockquote,table,img,figcaption,div,section,article,hr';
const BLOCK_TAGS = new Set(BLOCKS.toUpperCase().split(','));
const MARKS: Record<string, string> = { STRONG: '**', B: '**', EM: '*', I: '*', CODE: '`', KBD: '`', SAMP: '`', TT: '`' };
const ELEMENT = 1;
const TEXT = 3;

const tagOf = (node: Node) => node.nodeName.toUpperCase();
const isElement = (node: Node): node is Element => node.nodeType === ELEMENT;

function resolve(address: string | null | undefined, base: string): string | null {
  if (!address) return null;
  try {
    const url = new URL(address, base || undefined);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function isBlock(node: Node): node is Element {
  if (!isElement(node)) return false;
  const tag = tagOf(node);
  return BLOCK_TAGS.has(tag) || isCodeBlock(node) || Boolean(node.querySelector(BLOCKS));
}

/** Some sites show code without <pre>. */
const isCodeBlock = (node: Element) => tagOf(node) === 'CODE' && (node.textContent ?? '').trim().includes('\n');

function mark(text: string, sign: string): string {
  const inner = text.trim();
  if (!inner || inner.includes('\n')) return text;
  const [before, after] = [text.slice(0, text.indexOf(inner)), text.slice(text.indexOf(inner) + inner.length)];
  return `${before}${sign}${inner}${sign}${after}`;
}

function inline(node: Node, base: string): string {
  if (node.nodeType === TEXT) return (node.nodeValue ?? '').replace(/\s+/g, ' ');
  if (!isElement(node)) return '';
  const tag = tagOf(node);
  if (SKIPPED.has(tag) || tag === 'IMG') return '';
  if (tag === 'BR') return '\n';
  const sign = MARKS[tag];
  if (sign === '`') return mark((node.textContent ?? '').replace(/\s+/g, ' ').replace(/`/g, ''), sign);
  const text = [...node.childNodes].map((child) => inline(child, base)).join('');
  if (sign) return mark(text, sign);
  if (tag === 'SUP' && /^\d+$/.test(text.trim())) return `^${text.trim()}`;
  if (tag === 'A') {
    const label = text.trim();
    // A link to a place in the page itself leads nowhere here.
    const address = node.getAttribute('href')?.startsWith('#') ? null : resolve(node.getAttribute('href'), base);
    if (!label || !address || /[[\]\n]/.test(label)) return text;
    return text.replace(label, () => `[${label}](${address.replace(/\(/g, '%28').replace(/\)/g, '%29')})`);
  }
  return text;
}

const tidy = (text: string) =>
  text
    .replace(/\*{4}/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();

function readCode(node: Element): string {
  const read = (child: Node): string => {
    if (child.nodeType === TEXT) return child.nodeValue ?? '';
    const tag = tagOf(child);
    if (tag === 'BR') return '\n';
    if (tag === 'BUTTON') return '';
    const inside = [...child.childNodes];
    // Some highlighters put each line in a box of its own.
    const isRows = inside.length > 1 && inside.every((row) => ['DIV', 'P', 'LI'].includes(tagOf(row)));
    return inside.map(read).join(isRows ? '\n' : '');
  };
  const lines = read(node).replace(/\u00a0/g, ' ').replace(/^\s*\n/, '').trimEnd().split('\n');
  const isNumbered = lines.length > 1 && lines.every((line, at) => line.startsWith(String(at + 1)));
  return (isNumbered ? lines.map((line, at) => line.slice(String(at + 1).length)) : lines).join('\n');
}

function readList(list: Element, base: string, depth: number, later: Element[]): string {
  const ordered = tagOf(list) === 'OL';
  const first = Number(list.getAttribute('start') ?? 1) || 1;
  const rows: string[] = [];
  let number = first;
  for (const item of [...list.children]) {
    if (tagOf(item) === 'UL' || tagOf(item) === 'OL') {
      rows.push(readList(item, base, depth + 1, later));
      continue;
    }
    const own: string[] = [];
    const nested: string[] = [];
    const walk = (node: Node) => {
      for (const child of [...node.childNodes]) {
        const tag = tagOf(child);
        if (tag === 'UL' || tag === 'OL') nested.push(readList(child as Element, base, depth + 1, later));
        else if (tag === 'PRE' || tag === 'IMG' || tag === 'TABLE') later.push(child as Element);
        else if (isBlock(child)) {
          own.push(' ');
          walk(child);
          own.push(' ');
        } else own.push(inline(child, base));
      }
    };
    walk(item);
    const text = tidy(own.join('')).replace(/\n/g, ' ');
    if (text) rows.push(`${'  '.repeat(depth)}${ordered ? `${number}.` : '-'} ${text}`);
    if (text) number++;
    rows.push(...nested);
  }
  return rows.filter(Boolean).join('\n');
}

function readTable(table: Element, base: string): string {
  const rows = [...table.querySelectorAll('tr')].map((row) =>
    [...row.children].map((cell) => tidy(inline(cell, base)).replace(/\n/g, ' ').replace(/\|/g, '/'))
  );
  return rows.filter((cells) => cells.some(Boolean)).map((cells) => `| ${cells.join(' | ')} |`).join('\n');
}

export function toBlocks(root: Element, base: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = [];
  const addText = (md: string) => {
    if (md) blocks.push({ type: 'text', md });
  };
  const addCode = (code: string) => {
    if (code.trim()) blocks.push({ type: 'code', code });
  };

  const addElement = (element: Element) => {
    const tag = tagOf(element);
    if (SKIPPED.has(tag) || tag === 'HR') return;
    if (tag === 'IMG') {
      const src = resolve(element.getAttribute('src') || element.getAttribute('data-src'), base);
      // One pixel counts readers, and drawings without a description are icons.
      if (src && !(/\.svg($|\?)/i.test(src) && !element.getAttribute('alt')) && element.getAttribute('width') !== '1' && element.getAttribute('height') !== '1') {
        const last = blocks.at(-1);
        if (last?.type !== 'image' || last.src !== src) blocks.push({ type: 'image', src, alt: element.getAttribute('alt') ?? '' });
      }
    } else if (/^H[1-6]$/.test(tag)) {
      element.querySelectorAll('img').forEach(addElement);
      const text = tidy(inline(element, base)).replace(/\*\*/g, '').replace(/\n/g, ' ');
      if (text) addText(`${'#'.repeat(Math.min(4, Math.max(2, Number(tag[1]))))} ${text}`);
    } else if (tag === 'PRE' || isCodeBlock(element)) addCode(readCode(element));
    else if (tag === 'UL' || tag === 'OL') {
      const later: Element[] = [];
      addText(readList(element, base, 0, later));
      later.forEach(addElement);
    } else if (tag === 'TABLE') {
      // Highlighters lay out code as a table: the line numbers, then the code.
      const code = [...element.querySelectorAll('pre')].at(-1);
      if (code) addCode(readCode(code));
      else addText(readTable(element, base));
    } else if (tag === 'BLOCKQUOTE') {
      for (const block of toBlocks(element.cloneNode(true) as Element, base)) {
        if (block.type === 'text') addText(block.md.split('\n').map((line) => `> ${line.replace(/^#+ |^> /, '')}`).join('\n'));
        else blocks.push(block);
      }
    } else if (tag === 'FIGCAPTION') {
      const text = tidy(inline(element, base)).replace(/\*/g, '').replace(/\n/g, ' ');
      if (text) addText(`*${text}*`);
    } else flow(element);
  };

  const flow = (parent: Element) => {
    let run = '';
    const flush = () => {
      addText(tidy(run));
      run = '';
    };
    for (const child of [...parent.childNodes]) {
      if (isBlock(child)) {
        flush();
        addElement(child);
      } else run += inline(child, base);
    }
    flush();
  };

  flow(root);
  return blocks;
}

export const countLetters = (blocks: ArticleBlock[]) =>
  blocks.reduce((sum, block) => sum + (block.type === 'text' ? block.md.length : block.type === 'code' ? block.code.length : 0), 0);

/** The article as one text, for the AI. */
export const toText = (blocks: ArticleBlock[]) =>
  blocks
    .map((block) => (block.type === 'text' ? block.md : block.type === 'code' ? `\`\`\`\n${block.code}\n\`\`\`` : block.alt && `[Image: ${block.alt}]`))
    .filter(Boolean)
    .join('\n\n');

/** Text the learner copied by hand: the pieces between empty lines, and code between fences. */
export function parsePlainText(text: string): ArticleBlock[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/^(```[^\n]*\n[\s\S]*?\n```[^\S\n]*)$/m)
    .flatMap((piece): ArticleBlock[] => {
      const code = piece.match(/^```[^\n]*\n([\s\S]*?)\n```/);
      if (code) return [{ type: 'code', code: code[1] }];
      return piece
        .split(/\n\s*\n/)
        .map((md) => md.replace(/^\n+/, '').trimEnd())
        .filter((md) => md.trim())
        .map((md) => {
          const image = md.trim().match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/);
          return image ? { type: 'image', alt: image[1], src: image[2] } : { type: 'text', md };
        });
    });
}

/** The reverse of parsePlainText, so that a pasted article can be looked over before it is saved. */
export const toPlainText = (blocks: ArticleBlock[]) =>
  blocks
    .map((block) => (block.type === 'text' ? block.md : block.type === 'code' ? `\`\`\`\n${block.code}\n\`\`\`` : `![${block.alt.replace(/[[\]\n]/g, ' ')}](${block.src})`))
    .join('\n\n');
