// Mock fixtures. Everything here is an invented SAMPLE written for visual checks.
// It is not course material and must never be shown as such.
import type {
  Announcement,
  Block,
  ChangelogRow,
  Course,
  ErrorReport,
  ExamEvent,
  Lesson,
  Material,
  Member,
  PracticeRow,
  ProgressRow,
  ReadingPosition,
  Contact,
  Recording,
  SummaryAdminRow,
  SummaryListItem,
  SummaryReportRow,
  Unit,
} from '../types';

export const courses: Course[] = [
  { slug: 'micro', title: 'מבוא למיקרו כלכלה', lecturer: 'מרצה לדוגמה', mode: 'lessons', exam_a: '2027-01-22', exam_b: '2027-02-24', exam_format: 'שאלות אמריקאיות ושאלה פתוחה', grade_rules: 'מבחן 80%, תרגילים 20%', accent_light: '#b85600', accent_dark: '#ff9a3d', sort: 1 },
  { slug: 'stat', title: 'הסתברות וסטטיסטיקה', lecturer: 'מרצה לדוגמה', mode: 'lessons', exam_a: '2027-01-27', exam_b: '2027-02-28', exam_format: 'שאלות חישוב עם דף נוסחאות', grade_rules: 'מבחן 85%, בחנים 15%', accent_light: '#00796f', accent_dark: '#2cc4b3', sort: 2 },
  { slug: 'math', title: 'מתמטיקה א', lecturer: 'מרצה לדוגמה', mode: 'lessons', exam_a: '2027-02-01', exam_b: '2027-03-03', exam_format: 'שאלות פתוחות, שלוש שעות', grade_rules: 'מבחן 90%, עבודות בית 10%', accent_light: '#1f4fd8', accent_dark: '#8aa6ff', sort: 3 },
  { slug: 'ir', title: 'מבוא ליחסים בינלאומיים', lecturer: 'מרצה לדוגמה', mode: 'lessons', exam_a: '2027-02-05', exam_b: '2027-03-07', exam_format: 'שאלות אמריקאיות', grade_rules: 'מבחן 100%', accent_light: '#c4281f', accent_dark: '#ff7f75', sort: 4 },
  { slug: 'ethics', title: 'אתיקה', lecturer: 'מרצה לדוגמה', mode: 'lessons', exam_a: '2027-02-10', exam_b: '2027-03-10', exam_format: 'שאלות פתוחות', grade_rules: 'מבחן 100%', accent_light: '#8a3a9e', accent_dark: '#dd96ef', sort: 5 },
  { slug: 'phil', title: 'מבוא לפילוסופיה חדשה', lecturer: 'מרצה לדוגמה', mode: 'lessons', exam_a: '2027-02-12', exam_b: '2027-03-12', exam_format: 'שאלות פתוחות על טקסטים', grade_rules: 'מבחן 100%', accent_light: '#5e6470', accent_dark: '#aeb7c7', sort: 6 },
];

const U = (course: string, titles: [string, Unit['kind']?, Unit['state']?][]): Unit[] =>
  titles.map(([title, kind, state], i) => ({
    id: `${course}-${String(i + 1).padStart(2, '0')}`,
    course_slug: course,
    n: i + 1,
    title,
    kind: kind || 'content',
    state: state || 'ready',
    need_to_know: i < 2 ? 'דוגמה: מה צריך לדעת מהיחידה הזאת למבחן, בשתי שורות.' : null,
    sort: i + 1,
  }));

export const units: Unit[] = [
  ...U('micro', [['מבוא: מחסור ועלות אלטרנטיבית', 'overview'], ['ביקוש והיצע'], ['גמישויות'], ['התערבות ממשלתית'], ['תורת הצרכן', 'content', 'planned'], ['תורת היצרן', 'content', 'planned'], ['חזרה כללית', 'review', 'planned'], ['מבחן לדוגמה', 'mock', 'blocked']]),
  ...U('stat', [['סטטיסטיקה תיאורית', 'content'], ['מדדי מרכז ופיזור'], ['הסתברות בסיסית'], ['הסתברות מותנית', 'content', 'planned'], ['משתנה מקרי', 'content', 'planned'], ['מאגר שאלות', 'bank', 'blocked']]),
  ...U('math', [['פונקציה מעריכית ולוגריתמית'], ['פונקציות מפוצלות ובעיות כלכליות'], ['גבולות'], ['רציפות'], ['נגזרת'], ['כלל לופיטל', 'content', 'planned'], ['חקירת פונקציה', 'content', 'planned'], ['נגזרות חלקיות', 'content', 'planned'], ['פתרון שאלות ממבחנים', 'mock', 'planned']]),
  ...U('ir', [['מה זה יחב"ל ומהי תיאוריה', 'overview'], ['שחקנים ורמות ניתוח'], ['ההיסטוריה של המערכת הבינלאומית'], ['ריאליזם וניאו-ריאליזם'], ['ליברליזם', 'content', 'planned'], ['קונסטרוקטיביזם', 'content', 'planned'], ['מאגר שאלות אמריקאיות', 'bank', 'planned'], ['שני מבחנים לדוגמה', 'mock']]),
  ...U('ethics', [['מבוא: מהי אתיקה', 'overview'], ['תועלתנות'], ['דאונטולוגיה'], ['אתיקה של מידות', 'content', 'planned'], ['חזרה לפי הוגים', 'review', 'blocked']]),
  ...U('phil', [['רקע: המהפכה המדעית', 'overview'], ['דקארט'], ['שפינוזה'], ['לייבניץ', 'content', 'planned'], ['האמפיריציסטים', 'content', 'planned'], ['קאנט', 'content', 'blocked']]),
];

// ---- one full sample lesson that uses every block type
const sampleBlocks: Block[] = [
  { id: 'b-sum', type: 'summary', text: 'שיעור לדוגמה. הטקסט כאן הומצא כדי לבדוק את מראה האתר, והוא אינו חומר הקורס. ביחידה אמיתית יופיע כאן תקציר של שלוש עד חמש שורות.', exam_relevance: 'דוגמה: בשנים קודמות הופיעו מהיחידה הזאת שתיים עד שלוש שאלות אמריקאיות.' },
  { id: 'b-src', type: 'sources', rows: [
    { src: 'מצגת המרצה, שבוע 5-6', gives: 'מבנה הטיעון וההגדרות', marked_as: 'מצגת' },
    { src: 'הקלטת הרצאה 5', gives: 'הדגשים בעל פה ודוגמאות', marked_as: 'הרצאה' },
    { src: 'מבחן מועד א, שנה קודמת', gives: 'שתי שאלות על היחידה', marked_as: 'מבחן עבר' },
  ] },
  { id: 'b-listen', type: 'listen', note: 'דוגמה: הערה קצרה על ההקלטות, למשל איזה חלק חובה לשמוע.', rows: [
    { rec: 'lec-2026-11-17', url: 'https://example.org/recordings/5', topic: 'הנחות היסוד', required: true },
    { rec: 'lec-2026-11-17', url: 'https://example.org/recordings/5', topic: 'דוגמה מהכיתה', required: false },
    { rec: 'lec-2026-11-24', topic: 'ההבדל בין שתי הגישות', required: true },
    { rec: 'lec-2026-12-01', topic: 'דוגמה: הקלטה שעוד אין לה קישור', required: false },
  ] },
  { id: 'b-s1', type: 'section', n: 1, title: 'הנחות היסוד (דוגמה)', rec: 'lec-2026-11-17', origin: 'lecture', refs: [{ rec: 'lec-2026-11-17', url: 'https://example.org/recordings/5' }, { rec: 'lec-2026-11-17' }, { slide: 4 }], body_md:
    'זהו **טקסט לדוגמה**. בפסקה אמיתית יוסבר הרעיון במשפטים קצרים, עם מונחים באנגלית כמו balance of power בתוך המשפט העברי.\n\nנקודות לדוגמה:\n\n- נקודה ראשונה, כתובה בשורה אחת.\n- נקודה שנייה, עם מספר כמו 1648 בתוכה.\n- נקודה שלישית, ארוכה מעט יותר כדי לבדוק איך שורה נשברת במסך צר ואיך נראה הריווח בין השורות.\n\nהפסקה הזאת מראה ==הדגשה במרקר== על הביטוי האחד שחייבים לזכור.\n\n> ציטוט לדוגמה מתוך טקסט החובה, שורה או שתיים.\n>\n> — כותב לדוגמה, עמוד 12' },
  { id: 'b-kp', type: 'key_point', text: 'דוגמה לנקודת מפתח: המשפט האחד שצריך לצאת איתו מהסעיף, עם **מונח מודגש** אחד.' },
  { id: 'b-def', type: 'definition', term: 'אנרכיה', aliases: ['anarchy'], by: 'דוגמה: הרצאה 17.11', text: 'הגדרה לדוגמה: מצב שבו אין סמכות מעל המדינות. הניסוח הומצא לבדיקת התצוגה.' },
  { id: 'b-ex', type: 'example', title: 'שתי שכנות מתחמשות', origin: 'lecture', text: 'טקסט לדוגמה על דילמת הביטחון (security dilemma): שתי מדינות שכנות מגדילות את תקציב הביטחון, וכל אחת מסבירה את הצעד כהגנה מפני השנייה.' },
  { id: 'b-s1a', type: 'section', n: null, title: 'תת-סעיף לדוגמה', rec: null, origin: 'slides', refs: [{ slide: 5 }, { slide: 6 }], body_md:
    'תת-סעיף מקבל כותרת קטנה יותר ומופיע בתוכן העניינים מתחת לסעיף שלפניו.\n\n| | גישה א | גישה ב |\n| --- | --- | --- |\n| שאלה לדוגמה | תשובה **קצרה** | תשובה ארוכה מעט יותר, כדי לבדוק שבירת שורות בטבלה |\n| עוד שאלה | כן | לא |' },
  { id: 'b-cmp', type: 'compare', caption: 'השוואה לדוגמה: שתי גישות לפי שלושה קריטריונים', axis: ['יחידת הניתוח', 'מה מניע את המדינה', 'האם שיתוף פעולה אפשרי'], items: [
    { title: 'גישה א (דוגמה)', points: ['המדינה', 'טבע האדם', 'רק לזמן קצר'] },
    { title: 'גישה ב (דוגמה)', points: ['מבנה המערכת', 'אנרכיה וחלוקת העוצמה', 'כן, כשיש אינטרס משותף **וגם** אמון'] },
  ] },
  { id: 'b-cmp3', type: 'compare', items: [
    { title: 'אפשרות א', points: ['נקודה לדוגמה', 'עוד נקודה לדוגמה'] },
    { title: 'אפשרות ב', points: ['נקודה לדוגמה, ארוכה מעט יותר מהאחרות'] },
    { title: 'אפשרות ג', points: ['נקודה לדוגמה', 'עוד נקודה', 'ונקודה שלישית'] },
  ] },
  { id: 'b-f-levels', type: 'figure', kind: 'levels', caption: 'תרשים לדוגמה: שלוש רמות, מהרחבה לצרה', levels: [
    { title: 'הרמה הרחבה', desc: 'תיאור לדוגמה של הרמה הרחבה ביותר, בשורה או שתיים.', examples: ['דוגמה א', 'דוגמה ב'] },
    { title: 'הרמה האמצעית', desc: 'תיאור לדוגמה של הרמה האמצעית.', examples: ['דוגמה ג'] },
    { title: 'הרמה הצרה', desc: 'תיאור לדוגמה של הרמה הצרה ביותר.' },
  ] },
  { id: 'b-c1', type: 'callout', kind: 'lecturer_view', text: 'דוגמה: כך המרצה ניסח את הרעיון בכיתה, והניסוח הזה הוא הקובע במבחן.' },
  { id: 'b-t1', type: 'table', caption: 'טבלה לדוגמה: השוואה בין שתי גישות', cols: ['קריטריון', 'גישה א', 'גישה ב'], rows: [
    ['יחידת הניתוח', 'המדינה', 'המבנה של המערכת'],
    ['מה מניע את המדינה', 'טבע האדם', 'אנרכיה וחלוקת העוצמה'],
    ['הוגה מרכזי', '**שם לדוגמה**', 'שם לדוגמה, עם מונח כמו `anarchy`'],
  ] },
  { id: 'b-tx', type: 'text', origin: 'slides', refs: [{ slide: 7 }], body_md: 'פסקה לדוגמה שאינה סעיף ממוספר, למשל הסבר קצר אחרי טבלה.' },
  { id: 'b-s2', type: 'section', n: 2, title: 'ההבדל בין שתי הגישות (דוגמה)', rec: 'lec-2026-11-24', origin: 'slides', refs: [{ rec: 'lec-2026-11-24', t: 60 }, { rec: 'lec-2026-11-03' }, { rec: 'lec-2026-12-01' }, { slide: 2 }, { slide: 7 }], body_md:
    'עוד פסקה לדוגמה. היא מראה איך נראה סעיף שמקורו במצגת ולא בהרצאה.\n\n1. צעד ראשון בטיעון.\n2. צעד שני בטיעון.\n3. המסקנה.' },
  { id: 'b-f-flow', type: 'figure', kind: 'flow', loop: true, caption: 'תרשים לדוגמה: מעגל של חשש והתחמשות', steps: [
    { title: 'מדינה א מתחמשת', desc: 'כדי להגן על עצמה' },
    { title: 'מדינה ב חוששת', desc: 'היא לא יודעת מה הכוונה' },
    { title: 'מדינה ב מתחמשת' },
    { title: 'מדינה א חוששת יותר', desc: 'והמעגל מתחיל שוב' },
  ] },
  { id: 'b-f-matrix', type: 'figure', kind: 'matrix', caption: 'מטריצה לדוגמה: בכל תא התוצאה של מדינה א ואחריה של מדינה ב', row_title: 'מדינה א', col_title: 'מדינה ב', rows: ['משתפת פעולה', 'מפרה'], cols: ['משתפת פעולה', 'מפרה'], cells: [['3 , 3', '0 , 5'], ['5 , 0', '1 , 1']], highlight: [[1, 1]] },
  { id: 'b-f-spectrum', type: 'figure', kind: 'spectrum', caption: 'ציר לדוגמה: איפה כל גישה עומדת', left: 'שיתוף פעולה', right: 'עימות', points: [
    { label: 'גישה ג', pos: 12, note: 'דוגמה' },
    { label: 'גישה ב', pos: 58 },
    { label: 'גישה א', pos: 70, note: 'קרובה לגישה ב' },
    { label: 'גישה ד', pos: 96 },
  ] },
  { id: 'b-f-timeline', type: 'figure', kind: 'timeline', caption: 'ציר זמן לדוגמה: ארבעה אירועים', events: [
    { date: '1648', title: 'אירוע לדוגמה א', desc: 'תיאור קצר לדוגמה, בשורה אחת או שתיים.' },
    { date: '1815', title: 'אירוע לדוגמה ב' },
    { date: '1945-1991', title: 'תקופה לדוגמה', desc: 'תיאור קצר לדוגמה.' },
    { date: 'היום', title: 'אירוע לדוגמה ד' },
  ] },
  { id: 'b-f-bars', type: 'figure', kind: 'bars', caption: 'גרף עמודות לדוגמה: נתונים שהומצאו לבדיקת התצוגה', unit: '%', bars: [
    { label: 'מדינה לדוגמה א', value: 42 },
    { label: 'מדינה לדוגמה ב, עם שם ארוך יותר', value: 27.5 },
    { label: 'מדינה לדוגמה ג', value: 12 },
    { label: 'מדינה לדוגמה ד', value: 3 },
  ] },
  { id: 'b-f-curve', type: 'figure', kind: 'curve', caption: 'גרף לדוגמה: ביקוש והיצע, עם נקודת שיווי משקל', x_label: 'כמות', y_label: 'מחיר', series: [
    { label: 'ביקוש', points: [[0, 10], [10, 0]] },
    { label: 'היצע', points: [[0, 2], [10, 8]] },
  ], marks: [{ x: 5, y: 5, label: 'שיווי משקל' }] },
  { id: 'b-c2', type: 'callout', kind: 'discrepancy', text: 'דוגמה: בסיכום משנה שעברה מופיעה הגדרה אחרת. כאן מופיעה ההגדרה מההרצאה של השנה.' },
  { id: 'b-c3', type: 'callout', kind: 'exam_tip', text: 'דוגמה: בשאלות אמריקאיות שימו לב למילה "תמיד" במסיחים.' },
  { id: 'b-c4', type: 'callout', kind: 'fact_check', text: 'דוגמה: המספר שנאמר בכיתה אינו ודאי. כדאי לא להסתמך עליו במבחן.' },
  { id: 'b-c5', type: 'callout', kind: 'unrecorded', text: 'דוגמה: החלק הזה של השיעור לא הוקלט, והוא נכתב לפי המצגת בלבד.' },
  { id: 'b-rem', type: 'remember', items: ['פריט לדוגמה: שתי הגישות מניחות **אנרכיה**.', 'פריט לדוגמה: ההבדל הוא ביחידת הניתוח.', 'פריט לדוגמה, ארוך מעט יותר, כדי לבדוק איך שורה שנייה מתיישרת מתחת לראשונה.'] },
  { id: 'b-con', type: 'concepts', rows: [
    { term: 'אנרכיה', aliases: ['anarchy'], def: 'הגדרה לדוגמה: היעדר סמכות מעל המדינות.', by: 'הרצאה 17.11' },
    { term: 'מאזן כוחות', aliases: ['balance of power'], def: 'הגדרה לדוגמה בשורה אחת.', by: 'מצגת שבוע 5' },
    { term: 'דילמת הביטחון', aliases: ['security dilemma'], def: 'הגדרה לדוגמה, מעט ארוכה יותר, כדי לבדוק שבירת שורות בכרטיס מושג.', rec: 'lec-2026-11-24' },
    { term: 'הסלמה', aliases: ['escalation'], def: 'הגדרה לדוגמה בשורה אחת.' },
    { term: 'תיווך', aliases: ['mediation'], def: 'הגדרה לדוגמה בשורה אחת.', by: 'מצגת שבוע 5' },
    { term: 'אמנה', aliases: ['treaty'], def: 'הגדרה לדוגמה בשורה אחת.' },
    { term: 'מערכת דו-קוטבית', aliases: ['bipolar system'], def: 'הגדרה לדוגמה בשורה אחת.' },
    { term: 'אינטרס לאומי', def: 'הגדרה לדוגמה, המושג השמיני ברשימה.' },
    { term: 'הרתעה', aliases: ['deterrence'], def: 'הגדרה לדוגמה, המושג התשיעי: מכאן הרשימה מתקפלת בטלפון.' },
  ] },
  { id: 'b-th', type: 'thinker_card', thinker: 'הוגה לדוגמה', question: 'מה השאלה שההוגה מנסה לענות עליה?', answer: 'התשובה שלו במשפט אחד.', argument: 'הטיעון: הנחה ראשונה, הנחה שנייה, ולכן המסקנה.', objection: 'ההתנגדות המרכזית שהוצגה בכיתה.' },
  { id: 'b-rg', type: 'reading_guide', text: 'הנחיית קריאה לדוגמה: קראו את עמודים 12-19 בטקסט החובה לפני שממשיכים.', questions: ['מה הטענה המרכזית של הכותב?', 'איזו דוגמה הוא מביא כדי לתמוך בה?'] },
  { id: 'b-qc', type: 'quick_check', items: [
    { q: 'שאלת בדיקה לדוגמה: מהי יחידת הניתוח בגישה א?', a: 'המדינה.' },
    { q: 'שאלת בדיקה לדוגמה: מה ההבדל המרכזי בין שתי הגישות?', a: 'גישה א מסבירה לפי טבע האדם, גישה ב לפי מבנה המערכת.' },
  ] },
  { id: 'b-pe1', type: 'past_exam', qid: 'ir-2026A-7', also_in: ['ir-2025B-11'], kind: 'mcq', stem: 'שאלה לדוגמה בסגנון מבחן: איזה מהמשפטים הבאים מתאר את גישה ב?', options: ['מדינות פועלות לפי טבע האדם', 'מבנה המערכת מכתיב את התנהגות המדינות', 'מוסדות בינלאומיים מבטלים את האנרכיה', 'זהות המדינה קובעת את האינטרס שלה'], answer: 1, official_key: false, confidence: 'high', explanation: 'הסבר לדוגמה: גישה ב מדגישה את המבנה, ולכן התשובה השנייה נכונה.', refs: [{ rec: 'lec-2026-11-24' }] },
  { id: 'b-pe2', type: 'past_exam', qid: 'ir-2025B-3', kind: 'open', stem: 'שאלה פתוחה לדוגמה: הסבירו בקצרה את דילמת הביטחון.', limit: 'עד 30 מילים', model_answer: 'תשובה לדוגמה: כאשר מדינה מתחמשת כדי להגן על עצמה, שכנותיה מרגישות מאוימות ומתחמשות גם הן.', must_include: ['התחמשות לצורכי הגנה', 'התגובה של המדינות השכנות'], official_key: false, confidence: 'disputed', explanation: 'התשובה נכתבה לפי ההרצאה. אין מפתח רשמי.' },
  { id: 'b-pe3', type: 'past_exam', qid: 'ir-2025A-12', also_in: [], kind: 'mcq', stem: 'שאלה לדוגמה שאין לה תשובה מוכרעת: איזו מהטענות הבאות נכונה ביותר?', options: ['טענה לדוגמה א', 'טענה לדוגמה ב', 'טענה לדוגמה ג', 'טענה לדוגמה ד'], answer: null, official_key: false, confidence: 'open', explanation: 'הסבר לדוגמה: כאן יופיע הניתוח של האפשרויות, בלי לקבוע איזו מהן נכונה.', refs: [] },
  { id: 'b-m1', type: 'mcq', qid: 'ir-04-q1', author: 'site', stem: 'שאלת תרגול לדוגמה: מה פירוש המונח אנרכיה בקורס?', options: ['כאוס מוחלט', 'היעדר סמכות מעל המדינות', 'שלטון של מעצמה אחת', 'ברית בין מדינות'], answer: 1, explanation: 'הסבר לדוגמה: אנרכיה היא היעדר סמכות עליונה, ולא בהכרח כאוס.', tags: ['מושגים'] },
  { id: 'b-m2', type: 'mcq', qid: 'ir-04-q2', author: 'site', stem: 'שאלת תרגול לדוגמה: איזו יחידת ניתוח מדגישה גישה א?', options: ['הפרט', 'המדינה', 'המערכת', 'הארגון הבינלאומי'], answer: 1, explanation: 'הסבר לדוגמה: המדינה.', tags: ['גישות'] },
  { id: 'b-w1', type: 'written', qid: 'ir-04-w1', stem: 'שאלה פתוחה לדוגמה: השוו בין שתי הגישות בשלושה קריטריונים.', limit: 'עד 12 שורות', model_answer: 'תשובה לדוגמה: שתי הגישות מניחות אנרכיה. הן נבדלות ביחידת הניתוח, במה שמניע את המדינה ובמסקנה לגבי שיתוף פעולה.', must_include: ['אנרכיה כהנחה משותפת', 'יחידת הניתוח בכל גישה', 'מה מניע את המדינה', 'דוגמה אחת מהכיתה'] },
  { id: 'b-nc', type: 'not_covered', items: [
    { kind: 'לא נלמד השנה', text: 'דוגמה: נושא שהופיע בסילבוס ולא הגיעו אליו.' },
    { kind: 'חסר מקור', text: 'דוגמה: אין הקלטה של החלק האחרון בשיעור.' },
  ] },
];

const mathBlocks: Block[] = [
  { id: 'm-sum', type: 'summary', text: 'שיעור לדוגמה במתמטיקה. הנוסחאות כאן נועדו לבדוק תצוגה בלבד.', exam_relevance: 'דוגמה: שאלת גבולות מופיעה בכל מבחן.' },
  { id: 'm-s1', type: 'section', n: 1, title: 'גבול של מנה (דוגמה)', origin: 'slides', refs: [{ slide: 2 }], body_md:
    'כאשר ההצבה נותנת ביטוי לא מוגדר, מפרקים לגורמים ומצמצמים:\n\n$$\\lim_{x \\to 2} \\frac{x^2-4}{x-2} = \\lim_{x \\to 2} (x+2) = 4$$\n\nכל נוסחה מופיעה בשורה משלה, משמאל לימין.\n\n$$f\'(x) = \\lim_{h \\to 0} \\frac{f(x+h)-f(x)}{h}$$' },
  { id: 'm-t1', type: 'table', caption: 'טבלה לדוגמה: ביטויים מוגדרים ולא מוגדרים', cols: ['ביטוי', 'סוג', 'מה עושים'], rows: [['0/0', 'לא מוגדר', 'פירוק לגורמים או כפל בצמוד'], ['∞/∞', 'לא מוגדר', 'חילוק בחזקה הגבוהה'], ['5/∞', 'מוגדר', 'שואף ל-0']] },
  { id: 'm-fig', type: 'figure', kind: 'curve', smooth: true, caption: 'גרף לדוגמה: עקומת תמורה. הנקודות הומצאו לבדיקת התצוגה.', x_label: 'מוצר א (יחידות)', y_label: 'מוצר ב (יחידות)', series: [{ label: 'עקומת התמורה', points: [[0, 100], [20, 96], [40, 84], [60, 64], [80, 36], [100, 0]] }], marks: [{ x: 60, y: 64, label: 'נקודה יעילה' }, { x: 40, y: 40, label: 'לא יעילה' }] },
  { id: 'm-kp', type: 'key_point', title: 'הכלל', text: 'דוגמה: כשההצבה נותנת 0/0, קודם ==מפרקים ומצמצמים== ורק אחר כך מציבים.' },
  { id: 'm-q1', type: 'mcq', qid: 'math-03-q1', stem: 'שאלה לדוגמה: מה ערך הגבול של (x²-9)/(x-3) כאשר x שואף ל-3?', options: ['0', '3', '6', 'לא קיים'], answer: 2, explanation: 'מפרקים: (x-3)(x+3)/(x-3) = x+3, ומציבים 3.' },
];

// ---- a lesson with two mock exams. Invented questions; the fields `exam` / `exam_n` make them an exam.
const HE = ['הראשונה', 'השנייה', 'השלישית', 'הרביעית'];
const examMcq = (exam: number, exam_n: number, stem: string, answer: number, options = HE.map((x) => `אפשרות לדוגמה: ${x}`)): Block => ({
  id: `x${exam}-q${exam_n}`, type: 'mcq', qid: `ir-08.x${exam}q${exam_n}`, stem, options, answer, explanation: `הסבר לדוגמה לשאלה ${exam_n}: זו התשובה הנכונה, והאפשרויות האחרות הומצאו.`, exam, exam_n,
});
const mockBlocks: Block[] = [
  { id: 'x-sum', type: 'summary', text: 'שני מבחנים לדוגמה עם שאלות שהומצאו לבדיקת האתר. אין כאן חומר של הקורס.' },
  examMcq(1, 1, 'שאלה לדוגמה 1: מה נכון לגבי דילמת הביטחון (security dilemma)?', 1, ['היא מתארת ברית בין שתי מדינות', 'היא מתארת איך צעד הגנתי של מדינה אחת נתפס כאיום אצל שכנתה', 'היא נוגעת רק לסחר', 'היא קיימת רק כשיש סמכות עליונה']),
  examMcq(1, 2, 'שאלה לדוגמה 2: איזו אפשרות היא השלישית?', 2),
  { id: 'x1-f3', type: 'figure', kind: 'matrix', caption: 'מטריצה לדוגמה לשאלה 3: בכל תא התוצאה של א ואחריה של ב', row_title: 'מדינה א', col_title: 'מדינה ב', rows: ['משתפת', 'מפרה'], cols: ['משתפת', 'מפרה'], cells: [['3 , 3', '0 , 5'], ['5 , 0', '1 , 1']], exam: 1, exam_n: 3 },
  examMcq(1, 3, 'שאלה לדוגמה 3: לפי המטריצה, מה התוצאה כששתי המדינות מפרות?', 3, ['3 לכל אחת', '5 למדינה א', '0 למדינה ב', '1 לכל אחת']),
  examMcq(1, 4, 'שאלה לדוגמה 4: איזו אפשרות היא הראשונה?', 0),
  examMcq(1, 5, 'שאלה לדוגמה 5, עם ניסוח ארוך: שתי מדינות שכנות חתמו על הסכם סחר, ושנה אחר כך כל אחת מהן הגדילה את תקציב הביטחון שלה בטענה שהשנייה עשתה זאת קודם. איזו אפשרות היא הרביעית?', 3),
  examMcq(1, 6, 'שאלה לדוגמה 6: איזו אפשרות היא השנייה?', 1),
  { id: 'x1-w7', type: 'written', qid: 'ir-08.x1q7', stem: 'שאלה פתוחה לדוגמה: הסבירו מהי מלחמת שליחים (proxy war) והביאו דוגמה.', limit: 'עד 8 שורות', model_answer: 'תשובה לדוגמה: שתי מעצמות נלחמות **דרך צד שלישי** ולא זו מול זו.', must_include: ['אין לחימה ישירה בין המעצמות', 'צד שלישי שמקבל סיוע', 'דוגמה אחת'], exam: 1, exam_n: 7 },
  { id: 'x1-w8', type: 'written', qid: 'ir-08.x1q8', stem: 'שאלה פתוחה לדוגמה: במה נבדלות שתי הגישות?', model_answer: 'תשובה לדוגמה: ביחידת הניתוח.', must_include: ['יחידת הניתוח'], exam: 1, exam_n: 8 },
  examMcq(2, 1, 'מבחן לדוגמה 2, שאלה 1: איזו אפשרות היא הראשונה?', 0),
  examMcq(2, 2, 'מבחן לדוגמה 2, שאלה 2: איזו אפשרות היא השנייה?', 1),
  examMcq(2, 3, 'מבחן לדוגמה 2, שאלה 3: איזו אפשרות היא השלישית?', 2),
];
/** A lesson with many sections whose questions say which section explains them (`sec`). Invented text. */
const filler = (n: number) => `פסקה לדוגמה של סעיף ${n}. היא הומצאה כדי שיהיה מה לקרוא בין בדיקה לבדיקה, ואינה חומר של הקורס.\n\nעוד פסקה לדוגמה, עם **מונח מודגש** אחד ועם שורה ארוכה מספיק כדי להישבר במסך של טלפון.`;
const longLesson = (id: string, questions: Block[]): Block[] => [
  { id: `${id}.sum`, type: 'summary', text: 'שיעור לדוגמה עם שמונה סעיפים. הטקסט הומצא לבדיקת האתר.', exam_relevance: 'דוגמה: למה היחידה חשובה למבחן.' },
  ...Array.from({ length: 8 }, (_, i): Block[] => [
    { id: `${id}.s${i + 1}`, type: 'section', n: i + 1, title: `סעיף לדוגמה ${i + 1}`, body_md: filler(i + 1) },
    ...(i === 2 ? [{ id: `${id}.s3a`, type: 'section' as const, n: null, title: 'תת-סעיף לדוגמה', body_md: filler(3) }, { id: `${id}.kp`, type: 'key_point' as const, text: 'נקודת מפתח לדוגמה, עם **מונח מודגש**.' }] : []),
  ]).flat(),
  { id: `${id}.rem`, type: 'remember', items: ['פריט לדוגמה ראשון.', 'פריט לדוגמה שני, עם **מונח מודגש**.'] },
  { id: `${id}.con`, type: 'concepts', rows: [{ term: 'מונח לדוגמה', def: 'הגדרה לדוגמה בשורה אחת.' }, { term: 'מונח שני לדוגמה', def: 'עוד הגדרה לדוגמה.' }] },
  { id: `${id}.q-intro`, type: 'text', body_md: 'כמה מילים לדוגמה לפני השאלות.' },
  ...questions,
];
const secMcq = (n: number, sec: string | null): Block => ({ id: `micro-02.q${n}`, type: 'mcq', qid: `micro-02.q${n}`, stem: `שאלה לדוגמה ${n} על סעיף: איזו אפשרות היא השנייה?`, options: ['הראשונה', 'השנייה', 'השלישית', 'הרביעית'], answer: 1, explanation: 'הסבר לדוגמה: השנייה באה אחרי הראשונה.', ...(sec ? { sec } : {}) });
const microBlocks = longLesson('micro-02', [
  { id: 'micro-02.pe1', type: 'past_exam', qid: 'micro-2025A-4', kind: 'mcq', stem: 'שאלה לדוגמה ממבחן: איזו אפשרות היא הראשונה?', options: ['הראשונה', 'השנייה'], answer: 0, official_key: false, confidence: 'high', explanation: 'הסבר לדוגמה.', sec: 'micro-02.s1' },
  secMcq(1, 'micro-02.s3a'),
  secMcq(2, 'micro-02.s2'),
  secMcq(3, 'micro-02.s4'),
  secMcq(4, 'micro-02.s6'),
  secMcq(5, 'micro-01-s1'), // no unit in it
  secMcq(6, 'micro-03.s1'), // explained in another lesson
  secMcq(7, null),
]);
const philBlocks = longLesson(
  'phil-02',
  [1, 5, 8].map((n) => ({ id: `phil-02.w${n}`, type: 'written', qid: `phil-02.w${n}`, stem: `שאלה פתוחה לדוגמה: מה נאמר בסעיף ${n}?`, limit: 'עד 5 שורות', model_answer: `תשובה לדוגמה: בסעיף ${n} יש **פסקה לדוגמה**.`, must_include: ['פסקה', 'מונח מודגש'], sec: `phil-02.s${n}` })),
);
/** Enough choice questions for a quick exam of 25. */
const bankBlocks: Block[] = Array.from({ length: 26 }, (_, i) => ({
  id: `ir-03-b${i + 1}`, type: 'mcq', qid: `ir-03-b${i + 1}`, stem: `שאלת מאגר לדוגמה ${i + 1}: איזו אפשרות היא ${HE[i % 4]}?`, options: HE, answer: i % 4, explanation: 'הסבר לדוגמה.',
}));

const now = Date.now();
const daysAgo = (d: number) => new Date(now - d * 864e5).toISOString();

export const lessons: Lesson[] = [
  { unit_id: 'ir-04', status: 'checked', published: true, version: 3, updated_at: daysAgo(2), published_at: daysAgo(2), meta: { title: 'ריאליזם וניאו-ריאליזם', subtitle: 'שיעור לדוגמה', est_minutes: 35, course: 'ir', sources_note: 'דוגמה: כאן מופיעה הערה קצרה על המקורות שהשיעור נשען עליהם.' }, blocks: sampleBlocks },
  { unit_id: 'math-03', status: 'draft', published: true, version: 1, updated_at: daysAgo(6), published_at: daysAgo(6), meta: { title: 'גבולות', subtitle: 'שיעור לדוגמה', est_minutes: 25 }, blocks: mathBlocks },
  { unit_id: 'ir-08', status: 'draft', published: true, version: 2, updated_at: daysAgo(0.1), published_at: daysAgo(0.1), meta: { title: 'שני מבחנים לדוגמה', subtitle: 'שאלות לדוגמה', est_minutes: 10, course: 'ir' }, blocks: mockBlocks },
  ...['ir-01', 'ir-02', 'ir-03', 'micro-01', 'micro-02', 'micro-03', 'stat-01', 'stat-02', 'math-01', 'math-02', 'ethics-01', 'ethics-02', 'phil-01', 'phil-02', 'phil-03'].map<Lesson>((id, i) => ({
    unit_id: id,
    status: (['draft', 'checked', 'student_checked', 'lecturer_updated'] as const)[i % 4],
    published: true,
    version: 1 + (i % 3),
    updated_at: daysAgo(3 + i * 2),
    // three lessons of one course on one day, the others spread out
    published_at: daysAgo(i < 3 ? 2 : 3 + i * 2),
    meta: { subtitle: 'שיעור לדוגמה', est_minutes: 20 + (i % 4) * 5 },
    blocks: id === 'micro-02' ? microBlocks : id === 'phil-02' ? philBlocks : [
      { id: `${id}-sum`, type: 'summary', text: 'שיעור לדוגמה קצר. הטקסט הומצא לצורך בדיקת האתר.' },
      { id: `${id}-s1`, type: 'section', n: 1, title: 'סעיף לדוגמה', origin: 'lecture', body_md: 'פסקה לדוגמה אחת.' },
      { id: `${id}-q1`, type: 'mcq', qid: `${id}-q1`, stem: 'שאלה לדוגמה: איזו תשובה היא השנייה?', options: ['הראשונה', 'השנייה', 'השלישית', 'הרביעית'], answer: 1, explanation: 'הסבר לדוגמה.' },
      { id: `${id}-q2`, type: 'mcq', qid: `${id}-q2`, stem: 'שאלה לדוגמה: איזו תשובה היא הראשונה?', options: ['הראשונה', 'השנייה', 'השלישית'], answer: 0, explanation: 'הסבר לדוגמה.' },
      // the same term as in ir-04 with another meaning: two cards, two search results
      ...(id === 'ir-02' ? [{ id: 'ir-02-con', type: 'concepts' as const, rows: [{ term: 'אנרכיה', aliases: ['anarchy'], def: 'הגדרה אחרת לדוגמה: כך המונח שימש ביחידה הזאת.', by: 'הרצאה 3.11' }, { term: 'שחקן', aliases: ['actor'], def: 'הגדרה לדוגמה בשורה אחת.' }] }] : []),
      ...(id === 'ir-03' ? bankBlocks : []),
    ],
  })),
];

export const changelog: ChangelogRow[] = [
  { id: 1, unit_id: 'ir-04', block_id: 'b-s2', note: 'דוגמה: תוקן ניסוח בסעיף 2 בעקבות דיווח.', created_at: daysAgo(2) },
  { id: 2, unit_id: 'ir-04', block_id: 'b-t1', note: 'דוגמה: נוספה שורה לטבלת ההשוואה.', created_at: daysAgo(9) },
  { id: 3, unit_id: 'math-03', block_id: 'm-t1', note: 'דוגמה: תוקנה שורה בטבלה.', created_at: daysAgo(0.3) },
  { id: 4, unit_id: 'phil-01', block_id: null, note: 'דוגמה: תיקון ישן, מחוץ לחלון של 30 יום.', created_at: daysAgo(45) },
];

const M = (id: number, course: string, unit: string | null, category: Material['category'], title: string, file: string | null, size: number, external?: string): Material => ({
  id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
  course_slug: course,
  unit_id: unit,
  category,
  title,
  storage_path: file ? `${course}/sample-${id}-${file}` : null,
  external_url: external || null,
  mime: file?.endsWith('.pdf') ? 'application/pdf' : file?.endsWith('.pptx') ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation' : null,
  size_bytes: file ? size : null,
  orig_path: file ? `סמסטר א/${course}/${title}` : null,
  sort: id,
  created_at: daysAgo(20 - id),
});

export const materials: Material[] = [
  M(1, 'ir', null, 'syllabus', 'סילבוס (דוגמה)', 'syllabus.pdf', 214_000),
  M(2, 'ir', 'ir-01', 'slides', 'הרצאה 1: הקדמה (דוגמה)', 'lecture1.pptx', 3_400_000),
  M(3, 'ir', 'ir-01', 'slides', 'הרצאה 2: מה זה תיאוריה (דוגמה)', 'lecture2.pptx', 2_900_000),
  M(4, 'ir', 'ir-02', 'slides', 'שחקנים ורמות ניתוח (דוגמה)', 'levels.pptx', 5_100_000),
  M(5, 'ir', 'ir-04', 'slides', 'ריאליזם: מצגת מורחבת (דוגמה)', 'realism.pptx', 4_250_000),
  M(6, 'ir', 'ir-04', 'text', 'טקסט חובה לשבוע 5 (דוגמה)', 'reading5.pdf', 1_800_000),
  M(7, 'ir', null, 'past_exam', 'מועד א, שנה קודמת (דוגמה)', 'exam-a.pdf', 420_000),
  M(8, 'ir', null, 'past_exam', 'מועד ב, שנה קודמת (דוגמה)', 'exam-b.pdf', 398_000),
  M(9, 'ir', null, 'other', 'קישור לדוגמה: אתר הקורס', null, 0, 'https://example.org/'),
  M(10, 'math', null, 'syllabus', 'סילבוס (דוגמה)', 'syllabus.pdf', 180_000),
  M(11, 'math', 'math-01', 'exercise', 'תרגול 1: מעריכית ולוגריתמית (דוגמה)', 'ex1.pdf', 640_000),
  M(12, 'math', 'math-01', 'solution', 'תרגול 1: פתרון מלא (דוגמה)', 'ex1-full.pdf', 1_200_000),
  M(13, 'math', 'math-03', 'exercise', 'תרגול 4-5: גבולות (דוגמה)', 'ex45.pdf', 710_000),
  M(14, 'math', 'math-03', 'formula', 'דף סיכום: גבולות (דוגמה)', 'limits-sheet.pdf', 95_000),
  M(15, 'math', null, 'formula', 'דף סיכום: חוקי חזקות (דוגמה)', 'powers.pdf', 88_000),
  M(16, 'math', null, 'past_exam', 'מבחן לדוגמה', 'mock.pdf', 300_000),
  M(17, 'micro', 'micro-02', 'slides', 'ביקוש והיצע (דוגמה)', 'sd.pptx', 2_200_000),
  M(20, 'phil', 'phil-02', 'text', 'טקסט לדוגמה: פרק א', 'text-a.pdf', 2_050_000),
];

// invented people and numbers
export const contacts: Contact[] = [
  { id: 1, course_slug: 'ir', name: 'פרופ\' ישראלה ישראלי', role: 'מרצה', email: 'lecturer.with.a.long.name@sample.test', phone: '050-0000000', note: 'שעת קבלה: יום שלישי, 18:00 עד 19:00' },
  { id: 2, course_slug: 'micro', name: 'פלוני אלמוני', role: 'מתרגל', email: 'tutor@sample.test', phone: null, note: 'שעות קבלה בתיאום מראש' },
  { id: 3, course_slug: null, name: 'מוקד לדוגמה', role: 'אישורים ופניות כלליות', email: null, phone: '1234*', note: 'ימים א\' עד ה\', 8:00 עד 12:30' },
  { id: 4, course_slug: null, name: 'ספרייה לדוגמה', role: null, email: 'library@sample.test', phone: '03-0000000', note: null },
];

// recordings on the college's site (sample links). 'lec-2026-12-01' has no row on purpose.
const R = (id: number, course: string, kind: Recording['kind'], date: string | null, title: string | null, minutes: number | null = null, note: string | null = null): Recording => ({
  id,
  course_slug: course,
  kind,
  rec_date: date,
  title,
  url: `https://example.org/college/${course}/${date || 'all'}${kind === 'tutorial' ? '-t' : ''}`,
  minutes,
  note,
});
export const recordings: Recording[] = [
  R(1, 'ir', 'lecture', '2026-11-03', 'הרצאה לדוגמה 3', 88),
  R(2, 'ir', 'lecture', '2026-11-10', 'הרצאה לדוגמה 4', 91),
  R(3, 'ir', 'lecture', '2026-11-17', 'הרצאה לדוגמה 5', 85, 'דוגמה: ההקלטה מתחילה באיחור של כמה דקות.'),
  R(4, 'ir', 'lecture', '2026-11-24', 'הרצאה לדוגמה 6', 90),
  R(5, 'ir', 'folder', null, 'כל הקלטות הקורס (דוגמה)'),
  R(6, 'math', 'lecture', '2026-11-05', 'הרצאה לדוגמה', 95),
  R(7, 'math', 'tutorial', '2026-11-08', 'תרגול לדוגמה', 50),
  R(8, 'math', 'folder', null, null),
];

export const examEvents: ExamEvent[] = [
  ...courses.map<ExamEvent>((c, i) => ({ id: i + 1, course_slug: c.slug, kind: 'exam_a', date: c.exam_a!, time_text: i % 2 ? '13:00' : '09:00', note: null })),
  ...courses.map<ExamEvent>((c, i) => ({ id: 20 + i, course_slug: c.slug, kind: 'exam_b', date: c.exam_b!, time_text: '09:00', note: null })),
  { id: 40, course_slug: 'micro', kind: 'reinforcement', date: new Date(now + 3 * 864e5).toISOString().slice(0, 10), time_text: '16:00–18:00', note: 'תגבור לדוגמה, חדר 204' },
  { id: 44, course_slug: 'stat', kind: 'assignment', date: new Date(now + 1 * 864e5).toISOString().slice(0, 10), time_text: 'עד 23:59', note: 'מטלה לדוגמה. שאלות 6, 10, 12' },
  { id: 45, course_slug: 'micro', kind: 'quiz', date: new Date(now + 9 * 864e5).toISOString().slice(0, 10), time_text: '09:30', note: 'בוחן לדוגמה' },
  { id: 41, course_slug: 'math', kind: 'reinforcement', date: new Date(now + 5 * 864e5).toISOString().slice(0, 10), time_text: '10:00–12:00', note: 'תגבור לדוגמה בזום' },
  { id: 43, course_slug: 'stat', kind: 'reinforcement', date: '2027-01-24', time_text: '12:00–14:00', note: 'תגבור לדוגמה' },
];

export const announcements: Announcement[] = [
  { id: 1, title: 'הודעה לדוגמה: עלו חומרים חדשים', body: 'המצגות של יחב"ל לשבועות 5-6 נמצאות עכשיו בלשונית החומרים.', created_at: daysAgo(1) },
  { id: 2, title: 'הודעה לדוגמה: ברוכים הבאים', body: 'אפשר להתקין את האתר במסך הבית דרך עמוד הפרופיל.', created_at: daysAgo(8) },
];

export const progress: ProgressRow[] = [
  { unit_id: 'ir-01', status: 'ready', updated_at: daysAgo(10) },
  { unit_id: 'ir-02', status: 'practiced', updated_at: daysAgo(7) },
  { unit_id: 'ir-03', status: 'learned', updated_at: daysAgo(4) },
  { unit_id: 'math-01', status: 'ready', updated_at: daysAgo(12) },
  { unit_id: 'math-02', status: 'practiced', updated_at: daysAgo(6) },
  { unit_id: 'micro-01', status: 'learned', updated_at: daysAgo(5) },
  { unit_id: 'phil-01', status: 'learned', updated_at: daysAgo(5) },
];

export const readingPositions: ReadingPosition[] = [{ unit_id: 'ir-04', block_id: 'b-s2', updated_at: daysAgo(1) }];
export const practiceResults: PracticeRow[] = [{ qid: 'ir-01-q1', result: 'right', updated_at: daysAgo(3) }];

export const summaries: (SummaryListItem & { show_name?: boolean; allow_lesson_use?: boolean })[] = [
  { id: 's-1', course_slug: 'ir', unit_id: 'ir-04', kind: 'lecture', title: 'סיכום הרצאות 5-6 (דוגמה)', storage_path: 'u2/s1.pdf', mime: 'application/pdf', size_bytes: 1_250_000, created_at: daysAgo(2), uploader_name: 'נועה ל.', is_mine: false, helpful_count: 7, i_marked: true, hidden: false },
  { id: 's-2', course_slug: 'ir', unit_id: null, kind: 'exam', title: 'סיכום למבחן, כל הקורס (דוגמה)', storage_path: 'u3/s2.pdf', mime: 'application/pdf', size_bytes: 3_800_000, created_at: daysAgo(5), uploader_name: null, is_mine: false, helpful_count: 12, i_marked: false, hidden: false },
  { id: 's-3', course_slug: 'math', unit_id: 'math-03', kind: 'solved', title: 'תרגילי גבולות פתורים (דוגמה)', storage_path: 'me/s3.pdf', mime: 'application/pdf', size_bytes: 2_100_000, created_at: daysAgo(6), uploader_name: 'אני (דוגמה)', is_mine: true, helpful_count: 3, i_marked: false, hidden: false, show_name: true, allow_lesson_use: false },
  { id: 's-4', course_slug: 'math', unit_id: null, kind: 'formula', title: 'דף נוסחאות בכתב יד (דוגמה)', storage_path: 'u4/s4.jpg', mime: 'image/jpeg', size_bytes: 640_000, created_at: daysAgo(9), uploader_name: 'יואב ש.', is_mine: false, helpful_count: 0, i_marked: false, hidden: false },
  { id: 's-5', course_slug: 'phil', unit_id: 'phil-02', kind: 'lecture', title: 'דקארט: סיכום שיעור (דוגמה)', storage_path: 'u5/s5.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size_bytes: 88_000, created_at: daysAgo(11), uploader_name: 'מאיה ר.', is_mine: false, helpful_count: 4, i_marked: false, hidden: false },
];
export const summaryReports: SummaryReportRow[] = [{ id: 1, summary_id: 's-4', reason: 'דיווח לדוגמה: הקובץ לא קריא.', created_at: daysAgo(1) }];
export const adminSummaries = (): SummaryAdminRow[] =>
  summaries.map(({ id, course_slug, unit_id, kind, title, storage_path, mime, size_bytes, hidden, created_at }) => ({ id, course_slug, unit_id, kind, title, storage_path, mime, size_bytes, hidden, created_at }));

export const members: Member[] = [
  { user_id: 'me', display_name: 'משתמש לדוגמה', role: 'admin', status: 'active', consent_at: daysAgo(5), created_at: daysAgo(5) },
  { user_id: 'u2', display_name: 'נועה ל.', role: 'student', status: 'active', consent_at: daysAgo(20), created_at: daysAgo(20) },
  { user_id: 'u3', display_name: 'דניאל כ.', role: 'student', status: 'active', consent_at: daysAgo(19), created_at: daysAgo(19) },
  { user_id: 'u4', display_name: 'יואב ש.', role: 'student', status: 'disabled', consent_at: daysAgo(18), created_at: daysAgo(18) },
  { user_id: 'u5', display_name: 'מאיה ר.', role: 'student', status: 'active', consent_at: daysAgo(12), created_at: daysAgo(12) },
];

export const errorReports: ErrorReport[] = [
  { id: 1, unit_id: 'ir-04', block_id: 'b-s2', lesson_version: 2, reporter: 'u2', category: 'contradicts_lecturer', selected_text: 'צעד שני בטיעון', message: 'דיווח לדוגמה: המרצה אמרה את זה אחרת בשיעור.', status: 'fixed', reply: 'תוקן בגרסה 3, תודה.', created_at: daysAgo(4) },
  { id: 2, unit_id: 'ir-04', block_id: 'b-t1', lesson_version: 3, reporter: 'me', category: 'typo', selected_text: null, message: 'דיווח לדוגמה: שגיאת כתיב בטבלה.', status: 'received', reply: null, created_at: daysAgo(1) },
  { id: 3, unit_id: 'math-03', block_id: 'm-s1', lesson_version: 1, reporter: 'u5', category: 'unclear', selected_text: 'מפרקים לגורמים', message: 'דיווח לדוגמה: לא הבנתי את המעבר.', status: 'checking', reply: null, created_at: daysAgo(0.2) },
];
