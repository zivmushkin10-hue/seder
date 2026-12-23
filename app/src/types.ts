// Types mirror /home/claude/site/CONTRACT.md exactly. Do not rename fields here
// without changing the contract.

export type CourseSlug = 'eng' | 'micro' | 'stat' | 'math' | 'ir' | 'ethics' | 'phil';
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
  title?: string;
  subtitle?: string;
  est_minutes?: number;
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

interface B<T extends string> {
  id: string;
  type: T;
}
export interface SummaryBlock extends B<'summary'> {
  text: string;
  exam_relevance?: string;
}
export interface SourcesBlock extends B<'sources'> {
  rows: { src: string; gives: string; marked_as?: string }[];
}
export interface ListenBlock extends B<'listen'> {
  rows: { rec: string; from: number; to: number; topic: string; required?: boolean }[];
}
export interface SectionBlock extends B<'section'> {
  n?: number | string;
  title: string;
  rec?: string | null;
  from?: number | null;
  to?: number | null;
  origin?: Origin;
  body_md: string;
  refs?: string[];
}
export type CalloutKind = 'discrepancy' | 'lecturer_view' | 'fact_check' | 'exam_tip' | 'unrecorded';
export interface CalloutBlock extends B<'callout'> {
  kind: CalloutKind;
  text: string;
}
export interface TableBlock extends B<'table'> {
  caption?: string;
  cols: string[];
  rows: string[][];
}
export interface ConceptsBlock extends B<'concepts'> {
  rows: { term: string; aliases?: string[]; def: string; by?: string; t?: number | null }[];
}
export interface ThinkerCardBlock extends B<'thinker_card'> {
  thinker: string;
  question: string;
  answer: string;
  argument: string;
  objection: string;
}
export interface PastExamBlock extends B<'past_exam'> {
  qid: string;
  also_in?: string[];
  kind: 'mcq' | 'open';
  stem: string;
  options?: string[];
  answer: number | string;
  official_key: boolean;
  confidence: 'high' | 'disputed' | 'open';
  explanation?: string;
  refs?: string[];
}
export interface McqBlock extends B<'mcq'> {
  qid: string;
  author?: string;
  stem: string;
  options: string[];
  answer: number | string;
  explanation?: string;
  tags?: string[];
}
export interface WrittenBlock extends B<'written'> {
  qid: string;
  stem: string;
  limit?: string | number;
  model_answer: string;
  must_include?: string[];
}
export interface ReadingGuideBlock extends B<'reading_guide'> {
  text: string;
  questions?: string[];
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
