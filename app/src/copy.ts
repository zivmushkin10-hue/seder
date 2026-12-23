// All Hebrew labels that are data-like live here so wording can be changed in one place.
// NOTE: the long texts (first-run notice, upload rules) are placeholders written by the
// frontend agent; replace them with the approved wording from the project brief.
import type { GroupId } from './lib/search';
import type { CalloutKind, ApiErrorCode, MaterialCategory, PracticeResult, ProgressStatus, ReportCategory, ReportStatus, SummaryKind, UnitKind, UnitState } from './types';

export const STATUS_ORDER: ProgressStatus[] = ['not_started', 'learned', 'practiced', 'ready'];
export const STATUS_LABEL: Record<ProgressStatus, string> = {
  not_started: 'לא התחלתי',
  learned: 'למדתי',
  practiced: 'תרגלתי',
  ready: 'מוכן למבחן',
};


/** The only origin shown to students: material that was not part of the course. */
export const EXTRA_LABEL = 'הרחבה, לא מחומר הקורס';
export const CALLOUT_LABEL: Record<CalloutKind, string> = {
  discrepancy: 'שתי גרסאות',
  lecturer_view: 'עמדת המרצה',
  fact_check: 'הערה',
  exam_tip: 'טיפ למבחן',
  unrecorded: 'שימו לב',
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

/** The short self-check between two sections of a lesson. */
export const CHECK_LABEL = 'בדיקה קצרה';
export const NEED_LABEL = 'מה צריך לדעת';
/** The parts after the last section, as the contents list calls them. */
export const TAIL_LABEL = { remember: BOX_LABEL.remember, concepts: BOX_LABEL.concepts, questions: 'שאלות' } as const;
/** How the student grades an answer to an open question. */
export const GRADE_LABEL: Record<PracticeResult, string> = { right: 'ידעתי', partial: 'חלקית', wrong: 'לא ידעתי' };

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
  duplicate: 'כבר דיווחתם על זה. הדיווח הקודם שלכם התקבל.',
  old_version: 'יצאה גרסה חדשה של האתר. רעננו את העמוד ונסו שוב.',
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

// ---- search
export const SEARCH_GROUP_LABEL: Record<GroupId, string> = {
  exact: 'המושג שחיפשתם',
  term: 'מושגים',
  unit: 'שיעורים',
  text: 'בתוך השיעורים',
  question: 'שאלות',
  file: 'קבצים',
};
export const SEARCH_TEXT = {
  placeholder: 'מושג, הוגה, נושא או קובץ',
  intro: 'החיפוש עובר על השיעורים, המושגים, השאלות ושמות הקבצים של כל הקורסים. הוא לא מחפש בתוך הקבצים עצמם ולא בסיכומים שחברי המחזור העלו.',
  short: 'כתבו לפחות שתי אותיות.',
  none: 'לא נמצא כלום עבור',
  noneHelp: 'כל המילים צריכות להופיע יחד. נסו מילה אחת, צורה אחרת של המילה או את המונח באנגלית.',
  apart: 'המילים לא מופיעות יחד. אלה התוצאות לכל מילה בנפרד.',
  offline: 'החיפוש צריך חיבור לאינטרנט',
  offlineHelp: 'כשהחיבור יחזור החיפוש ימשיך מעצמו. שיעורים שכבר פתחתם במכשיר הזה נפתחים גם עכשיו.',
} as const;

/** Short names, for lines such as "7 שיעורים חדשים ביחב"ל". A course that is not here uses its own title. */
export const COURSE_NICK: Record<string, string> = { ir: 'יחב"ל' };

// ---- review before an exam
export const REVIEW_TEXT = {
  title: 'חזרה לפני המבחן',
  link: 'העיקר מכל שיעור, בעמוד אחד',
  intro: 'מכל שיעור: התקציר, מה לזכור ונקודות המפתח. מה שלא זוכרים, חוזרים אליו בשיעור.',
  empty: 'עוד אין מה לסכם בקורס הזה',
  emptyHelp: 'העמוד נבנה מהשיעורים, ויתמלא כשיתפרסמו שיעורים עם "לזכור למבחן".',
} as const;

// ---- exams
export const UNOFFICIAL_SCORE = 'לא ציון רשמי';
export const EXAM_RULES = {
  noNotes: 'עונים בלי חומר פתוח ובלי לחפש בשיעורים.',
  noFeedback: 'התשובות וההסברים מוצגים רק אחרי ההגשה. עד אז אפשר לדלג, לחזור ולשנות כל תשובה.',
  clock: 'השעון מתחיל כשלוחצים על "להתחיל" ואין הפסקה: הוא ממשיך גם כשיוצאים מהעמוד או כשהטלפון נעול.',
  resume: 'אפשר לצאת ולהמשיך אחר כך מאותו מקום. התשובות נשמרות במכשיר הזה בלבד, ונמחקות כשיוצאים מהחשבון.',
  timeUp: 'כשהזמן נגמר תופיע הודעה. התשובות יישארו, ואפשר יהיה לסיים ולהגיש.',
  noClock: 'בלי שעון. אפשר לצאת ולהמשיך אחר כך מאותו מקום. התשובות נשמרות במכשיר הזה בלבד, ונמחקות כשיוצאים מהחשבון.',
  source: 'השאלות נכתבו לאתר או נלקחו ממבחני עבר, והתשובות אינן רשמיות. המבחן האמיתי יכול להיראות אחרת.',
} as const;

// ---- help page. Every line here describes something the code does; change them together.
export interface HelpSection {
  id: string;
  title: string;
  items: string[];
  link?: { to: string; label: string };
}
export const HELP_INTRO = 'שתי דקות של קריאה, ואפשר להתחיל ללמוד.';
export const HELP_WARNING = 'השיעורים והתשובות באתר אינם רשמיים. התשובות לשאלות ממבחני עבר נכתבו לאתר ולא הגיעו מהמרצים, ובשיעורים יכולות להיות טעויות. כשיש סתירה, מה שהמרצה אמר הוא הקובע.';
export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'what',
    title: 'מה יש באתר',
    items: [
      'עמוד הבית הוא מפה: כל קורס הוא קו, כל שיעור הוא תחנה, והקו נגמר במבחן. המספר בעיגול הוא כמה ימים נשארו.',
      'נגיעה בקו פותחת את הקורס, ובו ארבע לשוניות: תחנות, חומרים, תרגול ומבחני עבר.',
      'בחומרים נמצאים הקבצים של הקורס וקישורים להקלטות. ההקלטות נפתחות באתר המכללה.',
      'החיפוש (סמל זכוכית המגדלת בעמוד הבית ובעמוד הקורס) מוצא מושגים, שיעורים, שאלות ושמות של קבצים.',
      'בעמוד "מבחנים" נמצאים המועדים והתגבורים, ואפשר להוסיף אותם ליומן.',
    ],
    link: { to: '/', label: 'למפה' },
  },
  {
    id: 'lesson',
    title: 'איך לומדים שיעור',
    items: [
      'מתחילים מהתקציר שבראש השיעור, ואז קוראים לפי הסעיפים. תוכן העניינים מאפשר לקפוץ לסעיף.',
      'מילה מודגשת עם קו מתחתיה היא מושג: נגיעה בה פותחת את ההגדרה. בתחתית השיעור יש כפתורים לחומרים, למושגים, לתרגול ולסטטוס שלכם.',
      'בין הסעיפים מופיעה לפעמים "בדיקה קצרה". אפשר לענות או לדלג. התשובה נרשמת בתרגול שלכם, וכך גם תשובה לשאלות שבסוף השיעור.',
      'הרכבת מסמנת איפה עצרתם. הכפתור "סיימתי, לתחנה הבאה" בסוף השיעור מסמן "למדתי", אם עוד לא קבעתם סטטוס, ומקדם את הרכבת.',
      'שיעור שפתחתם פעם אחת נשמר במכשיר ואפשר לקרוא אותו גם בלי חיבור.',
    ],
  },
  {
    id: 'practice',
    title: 'תרגול, כרטיסיות ומבחן',
    items: [
      'תרגול: שאלה אחת בכל מסך, עם תשובה והסבר מיד. תרגול מכל הקורס הוא סבב של 15 שאלות, וקודם מופיעות אלה שעוד לא תרגלתם. אפשר לצאת באמצע ולהמשיך אחר כך.',
      'כרטיסיות: מושג בצד אחד והגדרה בצד השני. מושג שידעתם חוזר אחרי יום, ואחר כך ברווחים שהולכים וגדלים, אבל לא אחרי המבחן. מושג שלא ידעתם חוזר באותו סבב.',
      'מבחן מהיר: 10 או 25 שאלות אקראיות מהקורס, עם שעון או בלי. בקורס שאין בו מספיק שאלות אמריקאיות מתרגלים שאלות פתוחות.',
      'מבחן לדוגמה: שעתיים, בלי משוב עד ההגשה. הוא מופיע רק בקורסים שכבר נכתב להם מבחן כזה.',
      'חזרה לפני המבחן: עמוד לכל קורס עם העיקר מכל שיעור, לקריאה או להדפסה. נכנסים אליו מעמוד הקורס או מעמוד "מבחנים".',
      'התוצאה במבחנים האלה היא רק בשבילכם. היא לא ציון ולא תחזית.',
    ],
  },
  {
    id: 'track',
    title: 'המעקב שלי',
    items: [
      'לכל יחידה קובעים מצב: לא התחלתי, למדתי, תרגלתי או מוכן למבחן. האתר לא משנה אותו לבד, חוץ מהכפתור "סיימתי" בסוף שיעור.',
      'שינוי שנעשה בלי חיבור נשמר במכשיר ונשלח כשהחיבור חוזר.',
    ],
    link: { to: '/progress', label: 'למעקב שלי' },
  },
  {
    id: 'summaries',
    title: 'סיכומים של חברי המחזור',
    items: [
      'כל אחד יכול להעלות סיכום שכתב בעצמו: PDF, קובץ וורד או תמונות, עד 20 מגה.',
      'לא מעלים מבחנים, ספרים סרוקים או חומר של מישהו אחר.',
      'הסיכום גלוי לכל חברי המחזור. אתם בוחרים אם להציג את השם שלכם, ויכולים לערוך את הפרטים או למחוק.',
      'הסיכומים לא נבדקים. אם משהו לא תקין, דווחו עליו בסמל הדגל.',
    ],
    link: { to: '/summaries', label: 'לעמוד הסיכומים' },
  },
  {
    id: 'mistake',
    title: 'מצאתם טעות?',
    items: [
      'ליד כל חלק בשיעור יש סמל של דגל. לוחצים, בוחרים מה הבעיה וכותבים במשפט אחד מה לא נכון.',
      'גם בתרגול אפשר לדווח על שאלה, אחרי שרואים את התשובה.',
      'בעמוד הפרופיל רואים מה קרה עם כל דיווח. תיקונים בשיעורים מופיעים ב"מה חדש".',
    ],
  },
];
export const HELP_INSTALL = {
  title: 'התקנה במסך הבית',
  why: 'אחרי ההתקנה האתר נפתח כמו אפליקציה, בלי שורת הכתובת.',
  ios: ['פתחו את האתר בספארי.', 'לחצו על כפתור השיתוף (ריבוע עם חץ למעלה).', 'בחרו "הוסף למסך הבית", ואז "הוסף".'],
  android: ['פתחו את האתר בכרום.', 'פתחו את תפריט שלוש הנקודות.', 'בחרו "התקנת האפליקציה" או "הוספה למסך הבית".'],
} as const;
export const HELP_PASSWORD = {
  title: 'שכחתם סיסמה?',
  text: 'האתר לא שולח מיילים, ולכן אין איפוס אוטומטי. כתבו למנהל האתר בקבוצת המחזור, והוא יגדיר לכם סיסמה זמנית. אחרי הכניסה החליפו אותה בעמוד הפרופיל.',
} as const;
export const HELP_PRIVACY = {
  title: 'מה פרטי ומה גלוי',
  private: [
    'המעקב, תוצאות התרגול והמקום שבו עצרתם גלויים רק לכם. גם מנהל האתר לא רואה אותם באתר.',
    'תשובות של מבחן שלא הסתיים, המקום באמצע תרגול, הכרטיסיות והחיפושים האחרונים נשמרים רק במכשיר הזה.',
  ],
  visible: [
    'מנהל האתר רואה את השם שבחרתם ואת הדיווחים ששלחתם על טעויות.',
    'כתובת המייל שמורה בחשבון ולא מוצגת לחברי המחזור האחרים.',
    'סיכומים שהעליתם גלויים לכל חברי המחזור, עם השם שלכם רק אם בחרתם להציג אותו.',
  ],
} as const;
