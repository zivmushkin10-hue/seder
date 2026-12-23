import { useEffect, useRef } from 'preact/hooks';
import { hasInlineMd, renderMd, renderMdInline } from '../lib/md';
import { T } from './basics';

let katexLoad: Promise<typeof import('katex')> | null = null;
function loadKatex() {
  return (katexLoad ||= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(
    ([k]) => k,
    (e) => {
      katexLoad = null; // tried again by the next formula
      throw e;
    },
  ));
}

/** Sanitised markdown. Display-math placeholders are upgraded with KaTeX (lazy, LTR). */
export function Md({ src, class: cls }: { src: string | null | undefined; class?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const html = renderMd(src);
  useEffect(() => {
    const nodes = ref.current?.querySelectorAll<HTMLElement>('.math[data-tex]');
    if (!nodes?.length) return;
    let live = true;
    loadKatex().then(
      (k) => {
        if (!live) return;
        nodes.forEach((n) => {
          try {
            (k.default || k).render(n.dataset.tex || '', n, { displayMode: true, throwOnError: false, output: 'htmlAndMathml' });
            n.classList.add('is-ready');
          } catch {
            /* the raw TeX stays visible */
          }
        });
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [html]);
  // html comes only from renderMd (markdown-it with raw HTML off, then DOMPurify)
  return <div class={'md ' + (cls || '')} ref={ref} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** One line of sanitised inline markdown (bold, inline code, links); plain strings skip the parser. */
export function MdInline({ src }: { src: string | null | undefined }) {
  if (!src) return null;
  if (!hasInlineMd(src)) return <T>{src}</T>;
  // html comes only from renderMdInline (markdown-it with raw HTML off, then DOMPurify)
  return <span class="mdi" dangerouslySetInnerHTML={{ __html: renderMdInline(src) }} />;
}
