import { signal } from '@preact/signals';
import { TZ } from '../config';

const dFmt = new Intl.DateTimeFormat('he-IL', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: TZ });
const wFmt = new Intl.DateTimeFormat('he-IL', { weekday: 'long', timeZone: TZ });
const isoFmt = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ });

/** 'yyyy-mm-dd' (a calendar date) or a full ISO timestamp -> Date that formats to the right day in Israel. */
function toDate(v: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00Z') : new Date(v);
}
/** dd.mm.yy */
export const fmtDate = (v: string) => dFmt.format(toDate(v)).replace(/[^\d.]/g, '').replace(/(^|\.)0(?=\d\.)/g, '$1'); // 5.2.27, as people write it
/** יום שני */
export const fmtWeekday = (v: string) => wFmt.format(toDate(v));
/** Today's calendar date in Israel, yyyy-mm-dd. */
export const todayIL = () => (day.value, isoFmt.format(new Date()));
// a screen that stays open over midnight is drawn again with the new day
const day = signal(isoFmt.format(new Date()));
const newDay = () => (day.value = isoFmt.format(new Date()));
setInterval(newDay, 30_000);
document.addEventListener('visibilitychange', newDay);
const dayNum = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 864e5;
};
/** Whole calendar days from today (Israel) to the date; negative when past. */
export const daysUntil = (date: string) => dayNum(/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : isoFmt.format(new Date(date))) - dayNum(todayIL());

export function inDays(n: number): string {
  if (n === 0) return 'היום';
  if (n === 1) return 'מחר';
  if (n === 2) return 'בעוד יומיים';
  if (n > 2) return `בעוד ${n} ימים`;
  if (n === -1) return 'אתמול';
  if (n === -2) return 'לפני יומיים';
  return `לפני ${-n} ימים`;
}
export function daysWord(n: number): string {
  return n === 1 ? 'יום אחד' : n === 2 ? 'יומיים' : `${n} ימים`;
}
/** Relative for timestamps (updates, uploads). */
export function ago(ts: string): string {
  const n = -daysUntil(ts);
  return n <= 0 ? 'היום' : inDays(-n);
}
