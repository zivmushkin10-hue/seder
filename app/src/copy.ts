// All Hebrew labels that are data-like live here so wording can be changed in one place.
// NOTE: the long texts (first-run notice, upload rules) are placeholders written by the
// frontend agent; replace them with the approved wording from the project brief.
import type { CalloutKind, ApiErrorCode, LessonStatus, MaterialCategory, Origin, ProgressStatus, ReportCategory, ReportStatus, SummaryKind, UnitKind, UnitState } from './types';

export const STATUS_ORDER: ProgressStatus[] = ['not_started', 'learned', 'practiced', 'ready'];
export const STATUS_LABEL: Record<ProgressStatus, string> = {
  not_started: 'לא התחלתי',
  learned: 'למדתי',
  practiced: 'תרגלתי',
  ready: 'מוכן למבחן',
};

export const LESSON_STATUS_ORDER: LessonStatus[] = ['draft', 'checked', 'student_checked', 'lecturer_updated'];
export const LESSON_STATUS_LABEL: Record<LessonStatus, string> = {
  draft: 'טיוטה',
  checked: 'נבדק מול המקורות',
  student_checked: 'נבדק ע"י סטודנט',
  lecturer_updated: 'עודכן לפי המרצה',
};
export const LESSON_STATUS_HELP: Record<LessonStatus, string> = {
  draft: 'השיעור נכתב ועוד לא נבדק. ייתכנו טעויות.',
  checked: 'השיעור הושווה למצגות, להקלטות ולטקסטים של הקורס.',
  student_checked: 'סטודנט מהמחזור קרא את השיעור ואישר אותו.',
  lecturer_updated: 'השיעור עודכן לפי תשובה או הבהרה של המרצה.',
};

export const ORIGIN_LABEL: Record<Origin, string> = {
  lecture: 'מההרצאה',
  slides: 'מהמצגת',
  required_text: 'מטקסט החובה',
  past_exam: 'ממבחן עבר',
  last_year_summary: 'מסיכום של שנה קודמת',
  textbook: 'מספר לימוד',
  general_knowledge: 'ידע כללי',
  claude: 'נוסח ע"י Claude',
};
/** Origins that did not come from this year's course get a cautious tone. */
export const ORIGIN_SOFT: Origin[] = ['last_year_summary', 'general_knowledge', 'claude', 'textbook'];

export const CALLOUT_LABEL: Record<CalloutKind, string> = {
  discrepancy: 'סתירה במקורות',
  lecturer_view: 'עמדת המרצה',
  fact_check: 'לבדיקה',
  exam_tip: 'טיפ למבחן',
  unrecorded: 'לא הוקלט',
};

/** Labels of the boxes and panels of a lesson. Every box prints its label next to its icon. */
export const BOX_LABEL = {
  summary: 'בשתי שורות',
  exam_relevance: 'למה זה חשוב למבחן',
  key_point: 'נקודת מפתח',
  definition: 'הגדרה',
  example: 'דוגמה',
  remember: 'לזכור למבחן',
  concepts: 'מושגים',
} as const;

/** Shown wherever a link leads to a recording. */
export const RECORDINGS_HELP = 'ההקלטות נפתחות באתר המכללה, וייתכן שתתבקשו להתחבר שם.';
export const RECORDING_KIND_LABEL = { lecture: 'הרצאה', tutorial: 'תרגול', folder: 'כל הקלטות הקורס' } as const;

/** Past-exam questions: what is known about the answer. */
export const UNOFFICIAL_LABEL = 'תשובה לא רשמית';
export const DISPUTED_LABEL = 'שנוי במחלוקת';
export const HIGH_CONFIDENCE_LABEL = 'ביטחון גבוה בתשובה';
export const OPEN_KEY_LABEL = 'שאלה פתוחה: אין מפתח רשמי, התשובה לא הוכרעה';

export const CATEGORY_ORDER: MaterialCategory[] = ['syllabus', 'slides', 'text', 'exercise', 'solution', 'formula', 'summary_claude', 'past_exam', 'other'];
export const CATEGORY_LABEL: Record<MaterialCategory, string> = {
  slides: 'מצגות',
  exercise: 'דפי תרגול',
  solution: 'פתרונות',
  formula: 'דפי סיכום ונוסחאות',
  text: 'טקסטים',
  past_exam: 'מבחני עבר',
  syllabus: 'סילבוס',
  summary_claude: 'סיכומי האתר',
  other: 'חומר נוסף',
};

export const SUMMARY_KIND_ORDER: SummaryKind[] = ['lecture', 'exam', 'solved', 'formula', 'other'];
export const SUMMARY_KIND_LABEL: Record<SummaryKind, string> = {
  lecture: 'סיכום שיעור',
  exam: 'סיכום למבחן',
  solved: 'תרגילים פתורים',
  formula: 'דף נוסחאות',
  other: 'אחר',
};

export const REPORT_CATEGORY_ORDER: ReportCategory[] = ['content', 'contradicts_lecturer', 'unclear', 'typo'];
export const REPORT_CATEGORY_LABEL: Record<ReportCategory, string> = {
  content: 'טעות בתוכן',
  contradicts_lecturer: 'סותר את המרצה',
  unclear: 'לא ברור',
  typo: 'שגיאת כתיב',
};
export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  received: 'התקבל',
  checking: 'בבדיקה',
  fixed: 'תוקן',
  declined: 'נשאר כמו שהוא',
};

export const UNIT_KIND_LABEL: Record<UnitKind, string> = {
  overview: 'מבט כולל',
  content: 'שיעור',
  review: 'חזרה',
  bank: 'מאגר שאלות',
  mock: 'מבחן לדוגמה',
};
export const UNIT_STATE_LABEL: Record<UnitState, string> = {
  ready: 'מוכן',
  planned: 'בהכנה',
  blocked: 'מחכה לחומר',
};

export const ERROR_TEXT: Record<ApiErrorCode, string> = {
  bad_code: 'קוד המחזור לא נכון. בדקו את הקוד שקיבלתם ונסו שוב.',
  full: 'כל המקומות לקוד הזה נוצלו. פנו למנהל האתר כדי לקבל קוד חדש.',
  exists: 'כבר יש חשבון עם כתובת המייל הזאת. עברו ל"כניסה".',
  weak_password: 'הסיסמה קצרה מדי. צריך לפחות 8 תווים.',
  throttled: 'יותר מדי ניסיונות. חכו כמה דקות ונסו שוב.',
  bad_login: 'המייל או הסיסמה לא נכונים. הסיסמה היא זו שבחרתם בהצטרפות, לא הקוד הכיתתי.',
  disabled: 'החשבון הזה הושבת. פנו למנהל האתר.',
  network: 'אין חיבור לשרת. בדקו את החיבור לאינטרנט ונסו שוב.',
  forbidden: 'אין הרשאה לפעולה הזאת.',
  too_large: 'הקובץ גדול מדי.',
  bad_type: 'סוג הקובץ לא נתמך. אפשר להעלות קובץ PDF, קובץ וורד (DOCX) או תמונות.',
  not_configured: 'האתר עוד לא מחובר לשרת. (חסר קובץ ההגדרות app-env.json בזמן הבנייה.)',
  invalid_input: 'אחד השדות לא תקין. בדקו את המייל, את השם (2 עד 40 תווים) ואת הסיסמה (8 תווים לפחות), ונסו שוב.',
  server_error: 'השרת לא זמין כרגע. נסו שוב בעוד כמה דקות.',
  not_found: 'לא נמצא. ייתכן שזה כבר נמחק.',
  duplicate: 'כבר דיווחת על זה. הדיווח הקודם שלך התקבל.',
  unknown: 'משהו השתבש. נסו שוב.',
};

// ---- placeholder long texts (see note at the top of the file)
export const FIRST_RUN_NOTICE: string[] = [
  'האתר פרטי וסגור לחברי המחזור. לא משתפים את קוד המחזור או את החומרים מחוץ למחזור.',
  'השיעורים נכתבו בעזרת Claude לפי חומרי הקורס. הם לא רשמיים ועלולות להיות בהם טעויות. מה שהמרצה אמר הוא הקובע, ואם מצאתם טעות, דווחו עליה מתוך השיעור.',
  'המעקב האישי שלכם גלוי רק לכם. גם מנהל האתר לא רואה אותו.',
  'נשמרים רק כתובת המייל, השם שבחרתם והדברים שאתם מסמנים או מעלים. לא נשלחים מיילים.',
];
export const CONSENT_LABEL = 'קראתי ואני מסכים/ה';
export const UPLOAD_RULES: string[] = [
  'מעלים רק סיכומים שכתבתם בעצמכם.',
  'לא מעלים מבחנים, ספרים סרוקים או חומר של מישהו אחר.',
  'קובץ אחד, עד 20 מגה. אפשר קובץ PDF, קובץ וורד או תמונות. כמה תמונות יאוחדו לקובץ אחד.',
  'הסיכום יהיה גלוי לכל חברי המחזור. אפשר למחוק אותו בכל רגע.',
];
