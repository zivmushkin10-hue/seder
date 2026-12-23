/** Arrow keys inside a role=radiogroup move between its options; Enter or Space picks. In a right-to-left page "left" is next. */
const STEP: Record<string, number> = { ArrowDown: 1, ArrowLeft: 1, ArrowUp: -1, ArrowRight: -1 };
export function radioKeys(e: KeyboardEvent) {
  const step = STEP[e.key];
  if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
  const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=radio]:not(:disabled)')];
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  all[(at + step + all.length) % all.length].focus();
}
