import type { ComponentChildren, CSSProperties } from 'preact';
import { splitBidi } from '../lib/bidi';
import { href, onLinkClick } from '../lib/router';
import { Icon, type IconName } from './icons';

/** In-app link. Renders a real <a href> so long-press / open-in-new-tab work. */
interface LinkProps {
  to: string;
  replace?: boolean;
  children?: ComponentChildren;
  class?: string;
  style?: CSSProperties | Record<string, string>;
  'aria-label'?: string;
  'aria-current'?: 'page' | undefined;
}
export function Link({ to, replace, children, ...rest }: LinkProps) {
  return (
    <a href={href(to)} onClick={(e) => onLinkClick(e, to, replace)} {...rest}>
      {children}
    </a>
  );
}

/** Plain text with formulas / Latin phrases isolated so they are not reordered inside Hebrew. */
export function T({ children }: { children: string | null | undefined }) {
  if (!children) return null;
  const parts = splitBidi(String(children));
  if (parts.length === 1 && !parts[0].ltr) return <>{children}</>;
  return <>{parts.map((p) => (p.ltr ? <bdi dir="ltr">{p.text}</bdi> : p.text))}</>;
}

/** Left-to-right island for Latin terms, times, numbers with punctuation. */
export const L = ({ children }: { children: ComponentChildren }) => <bdi dir="ltr">{children}</bdi>;

export function Skeleton({ lines = 3, block = false }: { lines?: number; block?: boolean }) {
  return (
    <div class="skel" aria-hidden="true">
      {block && <div class="skel-block" />}
      {Array.from({ length: lines }, (_, i) => (
        <div class="skel-line" style={{ inlineSize: `${[92, 78, 85, 60, 88, 70][i % 6]}%` }} />
      ))}
    </div>
  );
}
export const Loading = ({ label = 'טוען…' }: { label?: string }) => (
  <div role="status" aria-live="polite">
    <span class="sr-only">{label}</span>
    <Skeleton block lines={4} />
  </div>
);

export function Empty({ icon = 'info', title, children, action }: { icon?: IconName; title: string; children?: ComponentChildren; action?: ComponentChildren }) {
  return (
    <div class="empty">
      <Icon name={icon} size={28} />
      <p class="empty-title">{title}</p>
      {children && <p class="empty-text">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorBox({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div class="errbox" role="alert">
      <Icon name="alert" />
      <p>{text}</p>
      {onRetry && (
        <button class="btn btn-quiet" onClick={onRetry}>
          <Icon name="refresh" size={18} /> לנסות שוב
        </button>
      )}
    </div>
  );
}

export function Chips<T extends string>({ value, options, onChange, label, allowNone }: { value: T | null; options: { value: T; label: string; count?: number; icon?: ComponentChildren }[]; onChange: (v: T | null) => void; label: string; allowNone?: boolean }) {
  return (
    <div class="chips" role="group" aria-label={label}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button type="button" class={'chip' + (on ? ' is-on' : '')} aria-pressed={on} onClick={() => onChange(on && allowNone ? null : o.value)}>
            {o.icon}
            {o.label}
            {o.count != null && <span class="chip-count">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
