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
// tables scroll inside their own box instead of widening the page
md.renderer.rules.table_open = () => '<div class="md-table"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

const cache = new Map<string, string>();
export function renderMd(src: string | null | undefined): string {
  if (!src) return '';
  let out = cache.get(src);
  if (out == null) {
    out = DOMPurify.sanitize(md.render(src), {
      ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'del', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'h3', 'h4', 'h5', 'hr', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'sup', 'sub', 'bdi'],
      ALLOWED_ATTR: ['href', 'class', 'dir', 'data-tex', 'start', 'target', 'rel'],
      ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|#)/i,
    });
    if (cache.size > 300) cache.clear();
    cache.set(src, out);
  }
  return out;
}
/** Plain text of a markdown string, for previews. */
export const mdText = (src: string) => src.replace(/\$\$[\s\S]*?\$\$/g, ' ').replace(/[*_>#`~\[\]]/g, '').replace(/\s+/g, ' ').trim();
