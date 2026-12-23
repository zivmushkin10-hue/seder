// Markdown for lesson bodies: markdown-it (raw HTML off) -> DOMPurify. Nothing else may
// write HTML strings into the page. Display math ($$ ... $$ on its own lines) becomes a
// placeholder that Math.tsx fills with KaTeX, lazily.
import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';
import { splitBidi } from './bidi';

const md = new MarkdownIt({ html: false, linkify: false, breaks: false, typographer: false });

md.block.ruler.before('fence', 'math_block', (state, startLine, endLine, silent) => {
  const start = state.bMarks[startLine] + state.tShift[startLine];
  const max = state.eMarks[startLine];
  if (state.src.slice(start, start + 2) !== '$$') return false;
  let first = state.src.slice(start + 2, max);
  let next = startLine;
  let content = '';
  let found = false;
  if (first.trim().endsWith('$$')) {
    content = first.trim().slice(0, -2);
    found = true;
  } else {
    const lines = [first];
    for (next = startLine + 1; next < endLine; next++) {
      const s = state.bMarks[next] + state.tShift[next];
      const line = state.src.slice(s, state.eMarks[next]);
      if (line.trim().endsWith('$$')) {
        lines.push(line.trim().slice(0, -2));
        found = true;
        break;
      }
      lines.push(line);
    }
    content = lines.join('\n');
  }
  if (!found) return false;
  if (silent) return true;
  const token = state.push('math_block', 'div', 0);
  token.content = content.trim();
  token.map = [startLine, next + 1];
  state.line = next + 1;
  return true;
});
md.renderer.rules.math_block = (tokens, idx) => {
  const tex = md.utils.escapeHtml(tokens[idx].content);
  return `<div class="math" dir="ltr" data-tex="${tex}"><code>${tex}</code></div>\n`;
};
// ==text== is a highlight (<mark>): the one phrase of a paragraph that must be remembered.
// "==" must touch the text on both sides, so "a == b" and "====" stay as they are.
const isSpace = (c: number) => c === 0x20 || c === 0x09 || c === 0x0a || c === 0xa0;
md.inline.ruler.before('emphasis', 'mark', (state, silent) => {
  const src = state.src;
  const start = state.pos;
  if (src.charCodeAt(start) !== 0x3d || src.charCodeAt(start + 1) !== 0x3d) return false;
  const from = start + 2;
  if (from >= state.posMax || src.charCodeAt(from) === 0x3d || isSpace(src.charCodeAt(from))) return false;
  let end = src.indexOf('==', from + 1);
  while (end >= 0 && end + 2 <= state.posMax && isSpace(src.charCodeAt(end - 1))) end = src.indexOf('==', end + 1);
  if (end < 0 || end + 2 > state.posMax) return false;
  if (!silent) {
    const max = state.posMax;
    state.push('mark_open', 'mark', 1);
    state.pos = from;
    state.posMax = end;
    state.md.inline.tokenize(state);
    state.posMax = max;
    state.push('mark_close', 'mark', -1);
  }
  state.pos = end + 2;
  return true;
});
// A quotation may end with a line that says where it is from: the last paragraph of a blockquote,
// when it starts with a dash ("— שם הכותב, עמוד 12"), is marked as the attribution and loses the dash.
md.core.ruler.push('quote_by', (state) => {
  const open: number[] = [];
  let lastPara = -1;
  for (let i = 0; i < state.tokens.length; i++) {
    const tok = state.tokens[i];
    if (tok.type === 'blockquote_open') {
      open.push(i);
      lastPara = -1;
    } else if (tok.type === 'paragraph_open' && open.length) lastPara = i;
    else if (tok.type === 'blockquote_close') {
      const from = open.pop() ?? -1;
      const inline = lastPara > from ? state.tokens[lastPara + 1] : null;
      const first = inline?.children?.[0];
      const m = first?.type === 'text' ? /^\s*(?:—|–|--)\s*/.exec(first.content) : null;
      if (inline && first && m && inline.content.trim().length > m[0].length) {
        first.content = first.content.slice(m[0].length);
        state.tokens[lastPara].attrJoin('class', 'quote-by');
      }
      lastPara = -1;
    }
  }
});
// isolate inline formulas / Latin phrases inside Hebrew text (see bidi.ts)
md.core.ruler.push('bidi_isolate', (state) => {
  for (const tok of state.tokens) {
    if (tok.type !== 'inline' || !tok.children) continue;
    const out: typeof tok.children = [];
    for (const child of tok.children) {
      if (child.type !== 'text') {
        out.push(child);
        continue;
      }
      const parts = splitBidi(child.content);
      if (parts.length === 1 && !parts[0].ltr) {
        out.push(child);
        continue;
      }
      for (const part of parts) {
        if (part.ltr) {
          const open = new state.Token('bdi_open', 'bdi', 1);
          open.attrSet('dir', 'ltr');
          out.push(open);
        }
        const t = new state.Token('text', '', 0);
        t.content = part.text;
        out.push(t);
        if (part.ltr) out.push(new state.Token('bdi_close', 'bdi', -1));
      }
    }
    tok.children = out;
  }
});
// Tables written in Markdown get the markup of the `table` block (ui DataTable), so they share
// its behaviour: a normal table on wide screens, one card per row under 600px. For the cards,
// every body cell carries its column title in data-label and the first cell of a row is its heading.
md.core.ruler.push('table_labels', (state) => {
  let heads: string[] = [];
  let inHead = false;
  let col = 0;
  for (let i = 0; i < state.tokens.length; i++) {
    const tok = state.tokens[i];
    switch (tok.type) {
      case 'table_open':
        heads = [];
        break;
      case 'thead_open':
        inHead = true;
        break;
      case 'thead_close':
        inHead = false;
        break;
      case 'tr_open':
        col = 0;
        break;
      case 'th_open':
        if (inHead) {
          heads.push(mdText(state.tokens[i + 1]?.content || ''));
          tok.attrSet('scope', 'col');
        }
        break;
      case 'td_open':
      case 'td_close':
        if (col === 0) {
          tok.tag = 'th';
          if (tok.type === 'td_open') tok.attrSet('scope', 'row');
        }
        if (tok.type === 'td_open') {
          if (heads[col]) tok.attrSet('data-label', heads[col]);
        } else col++;
        break;
    }
  }
});
md.renderer.rules.table_open = () => '<div class="tbl-wrap"><table class="tbl">\n';
md.renderer.rules.table_close = () => '</table></div>\n';

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

const ALLOWED_ATTR = ['href', 'class', 'dir', 'data-tex', 'data-label', 'scope', 'start', 'target', 'rel'];
const ALLOWED_URI_REGEXP = /^(?:https?:|mailto:|#)/i;
// DOMPurify tests the value of every attribute against ALLOWED_URI_REGEXP unless the attribute is
// listed as URI-safe; without this, dir="ltr", scope="row" and start="3" are silently removed.
const ADD_URI_SAFE_ATTR = ['dir', 'scope', 'start'];
const CONFIG = { ALLOWED_ATTR, ALLOWED_URI_REGEXP, ADD_URI_SAFE_ATTR };
const BLOCK_TAGS = ['p', 'br', 'strong', 'em', 'del', 'mark', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'h3', 'h4', 'h5', 'hr', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'sup', 'sub', 'bdi'];
const INLINE_TAGS = ['br', 'strong', 'em', 'del', 'mark', 'code', 'a', 'sup', 'sub', 'bdi'];

const cache = new Map<string, string>();
function cached(key: string, make: () => string): string {
  let out = cache.get(key);
  if (out == null) {
    out = make();
    if (cache.size > 400) cache.clear();
    cache.set(key, out);
  }
  return out;
}
export function renderMd(src: string | null | undefined): string {
  if (!src) return '';
  return cached('b:' + src, () => DOMPurify.sanitize(md.render(src), { ...CONFIG, ALLOWED_TAGS: BLOCK_TAGS }));
}
/** One line of Markdown (bold, inline code, links) for places such as table cells. Same sanitiser, no block tags. */
export function renderMdInline(src: string | null | undefined): string {
  if (!src) return '';
  return cached('i:' + src, () => DOMPurify.sanitize(md.renderInline(src), { ...CONFIG, ALLOWED_TAGS: INLINE_TAGS }));
}
/** True when a string has something for the inline renderer to do. */
export const hasInlineMd = (src: string) => /[*_`~\[\\]|==/.test(src);
/** Plain text of a markdown string, for previews. */
export function mdText(src: string): string {
  return src.replace(/\$\$[\s\S]*?\$\$/g, ' ').replace(/==(?=\S)|(?<=\S)==/g, '').replace(/[*_>#`~\[\]]/g, '').replace(/\s+/g, ' ').trim();
}
