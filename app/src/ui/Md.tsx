import { useEffect, useRef } from 'preact/hooks';
import { renderMd } from '../lib/md';

let katexLoad: Promise<typeof import('katex')> | null = null;
function loadKatex() {
  return (katexLoad ||= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([k]) => k));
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
