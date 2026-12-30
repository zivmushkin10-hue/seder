// Small hand-drawn stroke icon set (24px grid). Decorative by default (aria-hidden).
import type { SVGAttributes } from 'preact';

const P: Record<string, string> = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  book: 'M12 6c-2-1.5-4.500-2-8-2v14c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V4c-3.500 0-6 .5-8 2z M12 6v14',
  track: 'M9 6h11 M9 12h11 M9 18h11 M4 6h.01 M4 12h.01 M4 18h.01',
  notes: 'M6 3h9l4 4v14H6z M15 3v4h4 M9 12h7 M9 16h7',
  calendar: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 3.500-7 8-7s8 3 8 7',
  users: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z M2.500 20c0-3.500 3-6 6.500-6s6.500 2.500 6.500 6 M16 4.500a3.500 3.500 0 0 1 0 6.500 M18 14.500c2 .8 3.500 2.700 3.500 5.500',
  back: 'M5 12h14 M13 6l6 6-6 6',
  forward: 'M15 6l-6 6 6 6',
  down: 'M6 9l6 6 6-6',
  flag: 'M5 21V4 M5 4h11l-2 4 2 4H5',
  expand: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5',
  shrink: 'M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5',
  download: 'M12 4v11 M7 11l5 5 5-5 M5 20h14',
  upload: 'M12 16V5 M7 9l5-5 5 5 M5 20h14',
  external: 'M14 4h6v6 M20 4l-9 9 M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  x: 'M6 6l12 12 M18 6L6 18',
  plus: 'M12 5v14 M5 12h14',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  headphones: 'M4 14v-2a8 8 0 0 1 16 0v2 M4 14h3v6H5a1 1 0 0 1-1-1z M20 14h-3v6h2a1 1 0 0 0 1-1z',
  alert: 'M12 4l9 16H3z M12 10v4 M12 17h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5 M12 8h.01',
  trash: 'M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13',
  edit: 'M4 20h4l10-10-4-4L4 16z M13 7l4 4',
  thumb: 'M7 11v9H4v-9z M7 11l4-7a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.300l-1 6a2 2 0 0 1-2 1.700H7',
  offline: 'M3 3l18 18 M5 12.500a10 10 0 0 1 4-2.600 M19 12.500a10 10 0 0 0-5-3 M8.500 16a5 5 0 0 1 7 0 M12 19.500h.01',
  shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z',
  refresh: 'M20 11a8 8 0 0 0-14.500-4 M5 4v4h4 M4 13a8 8 0 0 0 14.500 4 M19 20v-4h-4',
  eye: 'M2.500 12c1-2 4.500-6 9.500-6s8.500 4 9.500 6c-1 2-4.500 6-9.500 6s-8.500-4-9.500-6z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18 M10.500 6.200A9.800 9.800 0 0 1 12 6c5 0 8.500 4 9.500 6a13 13 0 0 1-2.600 3.400 M6.300 7.600A13 13 0 0 0 2.500 12c1 2 4.500 6 9.500 6 1.300 0 2.500-.3 3.600-.7',
  folder: 'M3 6h6l2 2h10v11H3z',
  file: 'M7 3h7l5 5v13H7z M14 3v5h5',
  practice: 'M4 4h16v16H4z M8 12l3 3 5-6',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  megaphone: 'M4 10v4h3l7 4V6l-7 4z M17 9a4 4 0 0 1 0 6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
  phone: 'M7 3h10v18H7z M11 18h2',
  logout: 'M10 4H5v16h5 M14 8l4 4-4 4 M18 12H9',
  filter: 'M4 6h16 M7 12h10 M10 18h4',
  swap: 'M4 8h15 M15 4l4 4-4 4 M20 16H5 M9 12l-4 4 4 4',
  bulb: 'M9 18h6 M10 21h4 M8.500 14.500a6 6 0 1 1 7 0c-.6.5-1 1.200-1 2v1.500h-5V16.500c0-.8-.4-1.500-1-2z',
  micOff: 'M3 3l18 18 M9 9v3a3 3 0 0 0 4.700 2.500 M15 10.500V6a3 3 0 0 0-5.600-1.500 M5.500 11a6.500 6.500 0 0 0 10.600 5 M18.500 11c0 .9-.2 1.800-.5 2.600 M12 17.500V21',
  slides: 'M3 5h18v11H3z M12 16v4 M8 20h8',
  lock: 'M6 11h12v9H6z M8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  key: 'M12 12a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0z M12 12h9.500v4 M17.500 12v3',
  define: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8 10h8 M8 14h8',
  lens: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4',
  checklist: 'M4 6l1.500 1.500L8 5 M4 12l1.500 1.500L8 11 M4 18l1.500 1.500L8 17 M11 6h9 M11 12h9 M11 18h9',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 12h.01',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 .9-1 1.700 M12 17h.01',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4',
  cards: 'M4 8h12v12H4z M8 8V4h12v12h-4',
  grid: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  columns: 'M4 5h7v14H4z M13 5h7v14h-7z',
};
export type IconName = keyof typeof P;

export function Icon({ name, size = 20, class: cls, ...rest }: { name: IconName; size?: number; class?: string } & SVGAttributes<SVGSVGElement>) {
  return (
    <svg class={'icon ' + (cls || '')} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" {...rest}>
      <path d={P[name]} />
    </svg>
  );
}
