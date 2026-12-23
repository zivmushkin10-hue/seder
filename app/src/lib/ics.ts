// "הוספה ליומן": a one-event .ics file. All-day unless time_text starts with HH:MM.
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const fold = (line: string) => {
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (bytes + n > 73) {
      out.push(cur);
      cur = ' ';
      bytes = 1;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join('\r\n');
};

export function buildIcs(ev: { uid: string; title: string; date: string; timeText?: string | null; note?: string | null }): string {
  const ymd = ev.date.replace(/-/g, '');
  const m = ev.timeText?.match(/^\s*(\d{1,2}):(\d{2})/);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//seder//he', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${ev.uid}@seder`, `DTSTAMP:${stamp}`];
  if (m) {
    const hh = m[1].padStart(2, '0');
    const end = String(Math.min(23, Number(hh) + 3)).padStart(2, '0');
    lines.push(`DTSTART;TZID=Asia/Jerusalem:${ymd}T${hh}${m[2]}00`, `DTEND;TZID=Asia/Jerusalem:${ymd}T${end}${m[2]}00`);
  } else {
    const d = new Date(ev.date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${d.toISOString().slice(0, 10).replace(/-/g, '')}`);
  }
  lines.push(`SUMMARY:${esc(ev.title)}`);
  const desc = [ev.timeText, ev.note].filter(Boolean).join(' · ');
  if (desc) lines.push(`DESCRIPTION:${esc(desc)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
