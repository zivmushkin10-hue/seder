import type {
  Announcement,
  ChangelogRow,
  Course,
  ErrorReport,
  ErrorReportInput,
  ExamEvent,
  JoinInput,
  Lesson,
  LessonIndexRow,
  Material,
  MaterialInsert,
  Member,
  PracticeResult,
  PracticeRow,
  ProgressRow,
  ProgressStatus,
  ReadingPosition,
  Contact,
  Recording,
  ReportStatus,
  SearchRow,
  Session,
  SummaryAdminRow,
  SummaryInput,
  SummaryListItem,
  SummaryReportRow,
  Unit,
} from '../types';
import type { BackupTable } from '../lib/backup';

export type Bucket = 'materials' | 'summaries';

/**
 * The single data-access surface of the app. Two implementations:
 *  - real.ts  (supabase-js, names exactly as in CONTRACT.md)
 *  - mock.ts  (in-memory fixtures, VITE_MOCK=1)
 * Every method rejects with ApiError.
 */
export interface Api {
  // ---- auth
  getSession(): Promise<Session | null>;
  onAuthChange(cb: (s: Session | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  /** Edge Function `join`; the caller signs in afterwards. */
  join(input: JoinInput): Promise<void>;
  signOut(): Promise<void>;
  /** Signed-in user sets a new password for themselves (no email involved). */
  changeMyPassword(newPassword: string): Promise<void>;

  // ---- member
  getMyMember(): Promise<Member | null>;
  updateMyDisplayName(name: string): Promise<void>;

  // ---- shared content (members read)
  listCourses(): Promise<Course[]>;
  listUnits(): Promise<Unit[]>;
  listLessonIndex(): Promise<LessonIndexRow[]>;
  getLesson(unitId: string): Promise<Lesson | null>;
  /** Lessons with blocks for a set of units (question bank). */
  listLessons(unitIds: string[]): Promise<Lesson[]>;
  listChangelog(unitId: string): Promise<ChangelogRow[]>;
  /** Corrections of all lessons since a moment, newest first. */
  listRecentChangelog(since: string): Promise<ChangelogRow[]>;
  /** rpc search_site: up to 60 rows, best first. Needs at least two letters. */
  search(query: string): Promise<SearchRow[]>;
  listMaterials(courseSlug?: string): Promise<Material[]>;
  getMaterial(id: string): Promise<Material | null>;
  /** Recordings of one course on the college's site (table `recordings`), oldest first. */
  listRecordings(courseSlug: string): Promise<Recording[]>;
  /** Lecturers and offices, for members only. */
  listContacts(): Promise<Contact[]>;
  listExamEvents(): Promise<ExamEvent[]>;
  listAnnouncements(): Promise<Announcement[]>;
  signedUrl(bucket: Bucket, path: string): Promise<string>;

  // ---- private per-student rows
  listProgress(): Promise<ProgressRow[]>;
  setProgress(unitId: string, status: ProgressStatus): Promise<void>;
  listReadingPositions(): Promise<ReadingPosition[]>;
  setReadingPosition(unitId: string, blockId: string): Promise<void>;
  listPracticeResults(): Promise<PracticeRow[]>;
  savePracticeResults(rows: { qid: string; result: PracticeResult }[]): Promise<void>;

  // ---- summaries
  listSummaries(courseSlug: string | null, unitId: string | null): Promise<SummaryListItem[]>;
  uploadSummary(input: SummaryInput, file: File): Promise<void>;
  /** show_name / allow_lesson_use of one of my own summaries (not part of list_summaries). */
  getMySummarySettings(id: string): Promise<{ show_name: boolean; allow_lesson_use: boolean } | null>;
  updateSummary(id: string, patch: Partial<SummaryInput>): Promise<void>;
  deleteSummary(id: string, storagePath: string): Promise<void>;
  setHelpful(summaryId: string, on: boolean): Promise<void>;
  reportSummary(summaryId: string, reason: string): Promise<void>;

  // ---- error reports
  createErrorReport(input: ErrorReportInput): Promise<void>;
  listMyErrorReports(): Promise<ErrorReport[]>;

  // ---- admin (RLS enforces; UI only shows it to role = 'admin')
  admin: {
    listErrorReports(): Promise<ErrorReport[]>;
    updateErrorReport(id: ErrorReport['id'], patch: { status?: ReportStatus; reply?: string | null }): Promise<void>;
    listSummaries(): Promise<SummaryAdminRow[]>;
    listSummaryReports(): Promise<SummaryReportRow[]>;
    setSummaryHidden(id: string, hidden: boolean): Promise<void>;
    deleteSummary(id: string, storagePath: string): Promise<void>;
    listMembers(): Promise<Member[]>;
    setMemberStatus(userId: string, status: Member['status']): Promise<void>;
    /** Edge Function `admin-reset`. */
    resetPassword(userId: string, newPassword: string): Promise<void>;
    createAnnouncement(title: string, body: string): Promise<void>;
    deleteAnnouncement(id: Announcement['id']): Promise<void>;
    /** Upload one file to bucket `materials` at `path`. */
    uploadMaterialFile(path: string, file: File): Promise<void>;
    insertMaterial(row: MaterialInsert): Promise<Material>;
    updateMaterial(id: string, patch: Partial<MaterialInsert>): Promise<void>;
    deleteMaterial(id: string, storagePath: string | null): Promise<void>;
    /** Every row of a content table, for the backup file. `onRows` gets the running count. */
    readTable(table: BackupTable, onRows?: (count: number) => void): Promise<unknown[]>;
  };
}
