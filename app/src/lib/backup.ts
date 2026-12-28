// The admin's backup file: everything about the content that the admin can read, and nothing about members.
export const BACKUP_TABLES = ['courses', 'units', 'lessons', 'materials', 'recordings', 'contacts', 'exam_events', 'announcements', 'lesson_changelog', 'summaries'] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

/** Summaries carry who uploaded them; only these columns are kept. */
const SUMMARY_COLUMNS = ['id', 'course_slug', 'unit_id', 'kind', 'title', 'storage_path', 'mime', 'size_bytes', 'hidden', 'created_at'];
export function backupRows(table: BackupTable, rows: unknown[]): unknown[] {
  if (table !== 'summaries') return rows;
  return (rows as Record<string, unknown>[]).map((r) => Object.fromEntries(SUMMARY_COLUMNS.filter((c) => c in r).map((c) => [c, r[c]])));
}
export function buildBackup(tables: Record<string, unknown[]>, now: Date): string {
  const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]));
  return JSON.stringify({ format: 'pachmist-backup', version: 1, created_at: now.toISOString(), note: 'Rows only. Uploaded files and member data are not included.', counts, tables }, null, 1);
}
/** `day`: yyyy-mm-dd */
export const backupName = (day: string) => `pachmist-backup-${day}.json`;
