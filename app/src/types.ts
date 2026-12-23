// Types mirror the data contract of the site. Do not rename fields here without changing
// the contract. Lesson blocks: the discriminator is `type`, and every block has a stable `id`.

export type CourseSlug = 'micro' | 'stat' | 'math' | 'ir' | 'ethics' | 'phil';
export type Role = 'student' | 'admin';

export interface Member {
  user_id: string;
  display_name: string;
  role: Role;
  status: 'active' | 'disabled';
  consent_at: string | null;
  created_at: string;
}

export interface Course {
  slug: string;
  title: string;
  lecturer: string | null;
  mode: 'lessons' | 'materials';
  exam_a: string | null; // yyyy-mm-dd
  exam_b: string | null;
  exam_format: string | null;
  grade_rules: string | null;
  accent_light: string | null;
  accent_dark: string | null;
  sort: number;
}

export type UnitKind = 'overview' | 'content' | 'review' | 'bank' | 'mock';
export type UnitState = 'ready' | 'planned' | 'blocked';

export interface Unit {
  id: string;
  course_slug: string;
  n: number;
  title: string;
  kind: UnitKind;
  state: UnitState;
  need_to_know: string | null;
  sort: number;
}

export type LessonStatus = 'draft' | 'checked' | 'student_checked' | 'lecturer_updated';

export interface LessonMeta {
  title?: string | null;
  subtitle?: string | null;
  est_minutes?: number | null;
  /** course slug */
  course?: string | null;
  /** a short note about what the lesson is based on; shown under the lesson header */
  sources_note?: string | null;
  [k: string]: unknown;
}

export interface LessonIndexRow {
  unit_id: string;
  status: LessonStatus;
  published: boolean;
  version: number;
  updated_at: string;
}

export interface Lesson extends LessonIndexRow {
  meta: LessonMeta | null;
  blocks: Block[];
}

export interface ChangelogRow {
  id: string | number;
  unit_id: string;
  block_id: string | null;
  note: string;
  created_at: string;
}

export type Origin =
  | 'lecture'
  | 'slides'
  | 'required_text'
  | 'past_exam'
  | 'last_year_summary'
  | 'textbook'
  | 'general_knowledge'
  | 'claude';

/** A pointer to a recording of the course, or to a slide of the unit's deck.
 *  Students are sent to a recording (its date, and a link when there is one), not to a minute in it:
 *  `t` may be present in the data and is never shown. */
export interface RecRef {
  rec?: string | null;
  url?: string | null;
  t?: number | null;
}
export interface SlideRef {
  slide: number;
}
export type Ref = RecRef | SlideRef;

interface B<T extends string> {
  id: string;
  type: T;
}
export interface SummaryBlock extends B<'summary'> {
  text: string;
  exam_relevance?: string | null;
}
export interface SourcesBlock extends B<'sources'> {
  rows: { src: string; gives: string; marked_as?: string | null }[];
}
/** The recordings that belong to the lesson. `from` / `to` may be present in the data and are not shown. */
export interface ListenBlock extends B<'listen'> {
  /** shown above the list */
  note?: string | null;
  rows: { rec?: string | null; url?: string | null; topic: string; required?: boolean; from?: number | null; to?: number | null }[];
}
export interface SectionBlock extends B<'section'> {
  /** null on a sub-section */
  n?: number | string | null;
  /** 1 = numbered section, 2 = sub-section. When absent, `n === null` means a sub-section. */
  level?: 1 | 2 | null;
  title: string;
  /** shown as "מתוך הרצאה ..." */
  rec?: string | null;
  /** not shown */
  from?: number | null;
  to?: number | null;
  origin?: Origin | null;
  body_md: string;
  refs?: Ref[] | null;
}
/** Prose that is not a numbered section, for example a paragraph after a table. */
export interface TextBlock extends B<'text'> {
  body_md: string;
  origin?: Origin | null;
  refs?: Ref[] | null;
}
export type CalloutKind = 'discrepancy' | 'lecturer_view' | 'fact_check' | 'exam_tip' | 'unrecorded';
export interface CalloutBlock extends B<'callout'> {
  kind: CalloutKind;
  text: string;
}
/** Cells may hold inline Markdown (bold, inline code, links). */
export interface TableBlock extends B<'table'> {
  caption?: string | null;
  cols: string[];
  rows: string[][];
}
export interface ConceptsBlock extends B<'concepts'> {
  /** `t` may be present in the data and is not shown */
  rows: { term: string; aliases?: string[] | null; def: string; by?: string | null; rec?: string | null; t?: number | null }[];
}
export interface ThinkerCardBlock extends B<'thinker_card'> {
  thinker: string;
  question: string;
  answer: string;
  argument: string;
  objection: string;
}
export type Confidence = 'high' | 'disputed' | 'open';
export interface PastExamBlock extends B<'past_exam'> {
  /** e.g. "ir-2025A-9"; shown to students through lib/labels.ts */
  qid: string;
  also_in?: string[] | null;
  kind: 'mcq' | 'open';
  stem: string;
  options?: string[] | null;
  /** kind 'mcq': 0-based index into options, or null when nobody knows the answer.
   *  kind 'open': older data holds the model answer here as a string. */
  answer?: number | string | null;
  official_key: boolean;
  confidence: Confidence;
  explanation?: string | null;
  refs?: Ref[] | null;
  /** kind 'open' */
  model_answer?: string | null;
  must_include?: string[] | null;
  limit?: string | number | null;
}
export interface McqBlock extends B<'mcq'> {
  qid: string;
  author?: string | null;
  stem: string;
  options: string[];
  answer: number | string;
  explanation?: string | null;
  tags?: string[] | null;
}
export interface WrittenBlock extends B<'written'> {
  qid: string;
  stem: string;
  limit?: string | number | null;
  model_answer: string;
  must_include?: string[] | null;
}
export interface ReadingGuideBlock extends B<'reading_guide'> {
  text: string;
  questions?: string[] | null;
}
export interface QuickCheckBlock extends B<'quick_check'> {
  items: { q: string; a: string }[];
}
export interface NotCoveredBlock extends B<'not_covered'> {
  items: { kind: string; text: string }[];
}

export type Block =
  | SummaryBlock
  | SourcesBlock
  | ListenBlock
  | SectionBlock
  | TextBlock
  | CalloutBlock
  | TableBlock
  | ConceptsBlock
  | ThinkerCardBlock
  | PastExamBlock
  | McqBlock
  | WrittenBlock
  | ReadingGuideBlock
  | QuickCheckBlock
  | NotCoveredBlock;

export type MaterialCategory =
  | 'slides'
  | 'exercise'
  | 'solution'
  | 'formula'
  | 'text'
  | 'past_exam'
  | 'syllabus'
  | 'summary_claude'
  | 'other';

export interface Material {
  id: string;
  course_slug: string;
  unit_id: string | null;
  category: MaterialCategory;
  title: string;
  storage_path: string | null;
  external_url: string | null;
  mime: string | null;
  size_bytes: number | null;
  orig_path: string | null;
  sort: number;
  created_at: string;
}
export type MaterialInsert = Omit<Material, 'id' | 'created_at'>;

export type ExamEventKind = 'exam_a' | 'exam_b' | 'reinforcement' | 'other';
export interface ExamEvent {
  id: string | number;
  course_slug: string | null;
  kind: ExamEventKind;
  date: string;
  time_text: string | null;
  note: string | null;
}

export interface Announcement {
  id: string | number;
  title: string;
  body: string;
  created_at: string;
}

export type ProgressStatus = 'not_started' | 'learned' | 'practiced' | 'ready';
export interface ProgressRow {
  unit_id: string;
  status: ProgressStatus;
  updated_at: string;
}
export interface ReadingPosition {
  unit_id: string;
  block_id: string;
  updated_at: string;
}
export type PracticeResult = 'right' | 'wrong' | 'partial';
export interface PracticeRow {
  qid: string;
  result: PracticeResult;
  updated_at: string;
}

export type SummaryKind = 'lecture' | 'exam' | 'solved' | 'formula' | 'other';
/** Row shape returned by rpc list_summaries. */
export interface SummaryListItem {
  id: string;
  course_slug: string;
  unit_id: string | null;
  kind: SummaryKind;
  title: string;
  storage_path: string;
  mime: string | null;
  size_bytes: number | null;
  created_at: string;
  uploader_name: string | null; // only when show_name
  is_mine: boolean;
  helpful_count: number;
  i_marked: boolean;
  /** true rows are returned only to their uploader and to the admin */
  hidden: boolean;
}
export interface SummaryInput {
  course_slug: string;
  unit_id: string | null;
  kind: SummaryKind;
  title: string;
  show_name: boolean;
  allow_lesson_use: boolean;
}
/** Admin view: direct table row. */
export interface SummaryAdminRow {
  id: string;
  course_slug: string;
  unit_id: string | null;
  kind: SummaryKind;
  title: string;
  storage_path: string;
  mime: string | null;
  size_bytes: number | null;
  hidden: boolean;
  created_at: string;
}
export interface SummaryReportRow {
  id: string | number;
  summary_id: string;
  reason: string;
  created_at: string;
}

export type ReportCategory = 'content' | 'typo' | 'unclear' | 'contradicts_lecturer';
export type ReportStatus = 'received' | 'checking' | 'fixed' | 'declined';
export interface ErrorReportInput {
  unit_id: string;
  block_id: string | null;
  lesson_version: number;
  category: ReportCategory;
  selected_text: string | null;
  message: string;
}
export interface ErrorReport extends ErrorReportInput {
  id: string | number;
  reporter?: string;
  status: ReportStatus;
  reply: string | null;
  created_at: string;
}

export interface Session {
  userId: string;
  email: string;
}

export type JoinErrorCode = 'bad_code' | 'full' | 'exists' | 'weak_password' | 'throttled' | 'invalid_input' | 'server_error';
export type ApiErrorCode =
  | JoinErrorCode
  | 'bad_login'
  | 'disabled'
  | 'network'
  | 'forbidden'
  | 'too_large'
  | 'bad_type'
  | 'not_configured'
  | 'not_found'
  | 'duplicate'
  | 'unknown';

export class ApiError extends Error {
  code: ApiErrorCode;
  constructor(code: ApiErrorCode, message?: string) {
    super(message || code);
    this.code = code;
  }
}

export interface JoinInput {
  code: string;
  email: string;
  password: string;
  display_name: string;
  consent: true;
}
