// Bottom sheet on phones, centred dialog on wide screens. Opening pushes a history entry so
// the Android back button (and browser back) closes the sheet instead of leaving the page.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Icon } from './icons';

let openCount = 0;

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ComponentChildren; footer?: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const id = 'sheet-' + Date.now();
    let closedByPop = false;
    history.pushState({ ...(history.state || {}), sheet: id }, '');
    const onPop = () => {
      closedByPop = true;
      closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        history.back();
      } else if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
        else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
      }
    };
    window.addEventListener('popstate', onPop);
    document.addEventListener('keydown', onKey, true);
    openCount++;
    document.documentElement.classList.add('sheet-open');
    const t = setTimeout(() => (ref.current?.querySelector<HTMLElement>('[data-autofocus]') || ref.current?.querySelector<HTMLElement>('.sheet-body button, .sheet-body textarea, .sheet-body input'))?.focus({ preventScroll: true }), 30);
    return () => {
      clearTimeout(t);
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('keydown', onKey, true);
      if (--openCount === 0) document.documentElement.classList.remove('sheet-open');
      // closed from the UI (not by back): remove our history entry
      if (!closedByPop && (history.state as { sheet?: string } | null)?.sheet === id) history.back();
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return (
    <div class="sheet-wrap">
      <div class="sheet-backdrop" onClick={() => onClose()} />
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div class="sheet-head">
          <h2>{title}</h2>
          <button class="iconbtn" onClick={() => onClose()} aria-label="סגירה">
            <Icon name="x" />
          </button>
        </div>
        <div class="sheet-body">{children}</div>
        {footer && <div class="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}
