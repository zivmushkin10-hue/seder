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
  /** when members could first read it; null for a draft */
  published_at?: string | null;
  /** reading time, from the lesson's meta */
  est_minutes?: number | null;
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
  | 'site';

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
/** The section that explains the answer, for example "ir-10.s9b". The part before the dot is its unit, which may be another one. */
export interface Explained {
  sec?: string | null;
}
/** A question of a mock exam, and a figure that belongs to it, carry the same two fields. */
export interface InExam {
  /** which mock exam of the lesson (1 or 2) */
  exam?: number | null;
  /** its place in that exam */
  exam_n?: number | null;
}
export interface PastExamBlock extends B<'past_exam'>, Explained {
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
export interface McqBlock extends B<'mcq'>, InExam, Explained {
  qid: string;
  author?: string | null;
  stem: string;
  options: string[];
  answer: number | string;
  explanation?: string | null;
  tags?: string[] | null;
}
export interface WrittenBlock extends B<'written'>, InExam, Explained {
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

// ---- study boxes: content that an author marks as something to notice
/** The one thing to remember from a section. At most one per section. */
export interface KeyPointBlock extends B<'key_point'> {
  /** Markdown */
  text: string;
  /** replaces the label "נקודת מפתח" */
  title?: string | null;
}
/** A formal definition of one term. */
export interface DefinitionBlock extends B<'definition'> {
  term: string;
  /** Markdown */
  text: string;
  /** who defined it this way, e.g. the name of an author, or "הרצאה 10.11" */
  by?: string | null;
  aliases?: string[] | null;
}
/** An example: the lecturer's, or one that clarifies. */
export interface ExampleBlock extends B<'example'> {
  title?: string | null;
  /** Markdown */
  text: string;
  origin?: Origin | null;
}
/** A short checklist of what to remember for the exam. Items take inline Markdown. */
export interface RememberBlock extends B<'remember'> {
  items: string[];
}
/** Two to four things side by side. With `axis`, point i of every item answers axis[i]. */
export interface CompareBlock extends B<'compare'> {
  caption?: string | null;
  items: { title: string; points: string[] }[];
  axis?: string[] | null;
}

// ---- figures: drawn by components from data. Authors never write HTML or SVG.
export interface LevelsFigure {
  kind: 'levels';
  caption: string;
  /** from the widest level down */
  levels: { title: string; desc?: string | null; examples?: string[] | null }[];
}
export interface FlowFigure {
  kind: 'flow';
  caption: string;
  steps: { title: string; desc?: string | null }[];
  /** true: an arrow goes from the last step back to the first */
  loop?: boolean | null;
}
export interface MatrixFigure {
  kind: 'matrix';
  caption: string;
  rows: string[];
  cols: string[];
  /** cells[row][col] */
  cells: string[][];
  row_title?: string | null;
  col_title?: string | null;
  /** [row, col] pairs, 0-based */
  highlight?: [number, number][] | null;
}
export interface SpectrumFigure {
  kind: 'spectrum';
  caption: string;
  /** label of the left end (pos 0) */
  left: string;
  /** label of the right end (pos 100) */
  right: string;
  points: { label: string; pos: number; note?: string | null }[];
}
export interface TimelineFigure {
  kind: 'timeline';
  caption: string;
  events: { date: string; title: string; desc?: string | null }[];
}
export interface BarsFigure {
  kind: 'bars';
  caption: string;
  unit?: string | null;
  bars: { label: string; value: number }[];
}
export interface CurveFigure {
  kind: 'curve';
  caption: string;
  x_label: string;
  y_label: string;
  /** at most 3 */
  series: { label: string; points: [number, number][] }[];
  marks?: { x: number; y: number; label: string }[] | null;
  /** true: a smooth line through the points instead of straight segments */
  smooth?: boolean | null;
}
export type Figure = LevelsFigure | FlowFigure | MatrixFigure | SpectrumFigure | TimelineFigure | BarsFigure | CurveFigure;
export type FigureKind = Figure['kind'];
export type FigureBlock = B<'figure'> & Figure & InExam;

export type Block =
  | KeyPointBlock
  | DefinitionBlock
  | ExampleBlock
  | RememberBlock
  | CompareBlock
  | FigureBlock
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

/** Row of rpc search_site. `snippet` is a raw excerpt: clean it with lib/search before showing it. */
export type SearchKind = 'unit' | 'term' | 'text' | 'question' | 'file';
export interface SearchRow {
  kind: SearchKind;
  course_slug: string | null;
  unit_id: string | null;
  block_id: string | null;
  /** kind 'file': the id of the material */
  ref_id: string | null;
  title: string | null;
  snippet: string | null;
  score: number;
}

/** A recording of a course meeting on the college's site, or the folder that holds all of them. */
export type RecordingKind = 'lecture' | 'tutorial' | 'folder';
export interface Recording {
  id: string | number;
  course_slug: string;
  kind: RecordingKind;
  /** yyyy-mm-dd; null on a folder */
  rec_date: string | null;
  title: string | null;
  url: string;
  minutes: number | null;
  note: string | null;
}

/** A person or an office of the college (table `contacts`). No course: an office. */
export interface Contact {
  id: number;
  course_slug: string | null;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  note: string | null;
}

export type MaterialCategory =
  | 'slides'
  | 'exercise'
  | 'solution'
  | 'formula'
  | 'text'
  | 'past_exam'
  | 'syllabus'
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

export type ExamEventKind = 'exam_a' | 'exam_b' | 'reinforcement' | 'assignment' | 'quiz' | 'other';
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
  | 'old_version'
  | 'unknown';

export class ApiError extends Error {
  code: ApiErrorCode;
  /** the server will never accept this request, so sending it again is useless */
  refused: boolean;
  constructor(code: ApiErrorCode, message?: string, refused = false) {
    super(message || code);
    this.code = code;
    this.refused = refused;
  }
}

export interface JoinInput {
  code: string;
  email: string;
  password: string;
  display_name: string;
  consent: true;
}
