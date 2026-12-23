// Table-driven checks of the pure helpers. Run with `npm test`
// (node --experimental-strip-types loads the TypeScript sources directly).
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitBidi } from '../src/lib/bidi.ts';
import { guessCategory, guessCourse } from '../src/lib/files.ts';
import { examLabel, groupByRec, groupRefs, recLabel } from '../src/lib/labels.ts';

test('guessCategory: Hebrew folder and file names', () => {
  const cases = [
    // slides
    ['סמסטר א/מבוא ליחסים בינלאומיים/נושא לדוגמה/נושא לדוגמה - מצגת.pptx', 'slides'],
    ['סמסטר א/מבוא ליחסים בינלאומיים/ריאליזם/IR 5-6 Realism Expanded.pptx', 'slides'],
    ['סמסטר א/מיקרו/שקפים שבוע 3.pdf', 'slides'],
    ['סמסטר א/מיקרו/מצגות/שבוע 4.pdf', 'slides'],
    // exercises: worksheets with space to write ("מרווח"), homework, booklets
    ['סמסטר א/מתמטיקה א/תרגול - קבצים מרווחים/תרגול 4-5- גבולות- מרווח.pdf', 'exercise'],
    ['סמסטר א/מתמטיקה א/תרגול - קבצים מרווחים/תרגול 10 - קיצון מוחלט ורול.pdf', 'exercise'],
    ['סמסטר א/מתמטיקה א/תרגול - קבצים מרווחים/תרגול 14- פתרון שאלות ממבחנים - מרווח.pdf', 'exercise'],
    ['סמסטר א/מתמטיקה א/קבצים מרווחים תלמידים/קובץ מרווח 3.pdf', 'exercise'],
    ['סמסטר א/מתמטיקה א/עבודות בית/חוברת.pdf', 'exercise'],
    ['סמסטר א/מתמטיקה א/חוברת וחומר עזר/חזרה על חומר תיכוני.pdf', 'exercise'],
    ['סמסטר א/הסתברות וסטטיסטיקה/תרגיל 2.pdf', 'exercise'],
    // solutions: the filled-in ("מלא") versions and anything called a solution
    ['סמסטר א/מתמטיקה א/תרגול - קבצים מלאים/תרגול 6 - רציפות ואי רציפות - מלא.pdf', 'solution'],
    ['סמסטר א/מתמטיקה א/תרגול - קבצים מלאים/תרגול 1.pdf', 'solution'],
    ['סמסטר א/מיקרו/פתרונות/תרגיל 3.pdf', 'solution'],
    ['סמסטר א/מיקרו/פתרון תרגיל 3.pdf', 'solution'],
    // formula sheets win over the folder they sit in
    ['סמסטר א/מתמטיקה א/תרגול - קבצים מלאים/דף סיכום - חוקי חזקות.pdf', 'formula'],
    ['סמסטר א/מתמטיקה א/תרגול - קבצים מלאים/דף סיכום - גבולות.pdf', 'formula'],
    ['סמסטר א/הסתברות וסטטיסטיקה/נוסחאות.pdf', 'formula'],
    ['סמסטר א/מתמטיקה א/חוקי לוגריתמים.pdf', 'formula'],
    // syllabus
    ['סמסטר א/אתיקה/סילבוס - אתיקה.pdf', 'syllabus'],
    ['סמסטר א/מתמטיקה א/תרגול - קבצים מלאים/סילבוס.pdf', 'syllabus'],
    // past exams
    ['סמסטר א/מבוא ליחסים בינלאומיים/מבחנים/2025 מועד א.pdf', 'past_exam'],
    ['סמסטר א/מיקרו/מבחן 2024.pdf', 'past_exam'],
    ['סמסטר א/מיקרו/2024 מועד ב.pdf', 'past_exam'],
    // texts: the folder name, or the name of a thinker
    ['סמסטר א/מבוא לפילוסופיה חדשה/טקסטים, רציונליסטים/אנסלם, הוכחה אונטולוגית לקיום האל.pdf', 'text'],
    ['סמסטר א/מבוא לפילוסופיה חדשה/טקסטים, רציונליסטים/דקארט, הגיונות, פרק א.pdf', 'text'],
    ['סמסטר א/מבוא לפילוסופיה חדשה/עמנואל קאנט/קאנט, ביקורת התבונה הטהורה, מבוא סעיפים 7-1.pdf', 'text'],
    ['סמסטר א/מבוא לפילוסופיה חדשה/שפינוזה, אתיקה, חלק א.pdf', 'text'],
    ['סמסטר א/מבוא לפילוסופיה חדשה/לייבניץ, המונדולוגיה.pdf', 'text'],
    ['סמסטר א/אתיקה/דוד אנוך.pdf', 'text'],
    ['סמסטר א/אתיקה/תועלתיות- מיל.pdf', 'text'],
    ['סמסטר א/אתיקה/אריסטו - אתיקה ניקומאכית.pdf', 'text'],
    ['סמסטר א/מבוא לפילוסופיה חדשה/יום, מסכת טבע האדם.pdf', 'text'],
    // a more specific word in the file name beats the thinker's folder
    ['סמסטר א/מבוא לפילוסופיה חדשה/עמנואל קאנט/קאנט - מצגת.pptx', 'slides'],
    // words that only look like a keyword
    ['סמסטר א/שונות/מילואים - אישור.pdf', 'other'],
    ['סמסטר א/שונות/לוח זמנים יום ראשון.pdf', 'other'],
    ['סמסטר א/שונות/מלאי ציוד.pdf', 'other'],
    ['סמסטר א/שונות/קובץ בלי קורס.pdf', 'other'],
    ['סמסטר א/הקלטות/שיעור ארוך.mp4', 'other'],
  ];
  for (const [path, want] of cases) assert.equal(guessCategory(path), want, path);
});

test('guessCourse: six courses, no English course', () => {
  const cases = [
    ['סמסטר א/מתמטיקה א/סילבוס.pdf', 'math'],
    ['סמסטר א/מבוא למיקרו כלכלה/שבוע 1.pdf', 'micro'],
    ['סמסטר א/הסתברות וסטטיסטיקה/תרגיל 2.pdf', 'stat'],
    ['סמסטר א/מבוא לפילוסופיה חדשה/טקסטים/א.pdf', 'phil'],
    ['סמסטר א/אתיקה/דוד אנוך.pdf', 'ethics'],
    ['סמסטר א/מבוא ליחסים בינלאומיים/מצגת.pptx', 'ir'],
    ['סמסטר א/אנגלית מתקדמים א/unit 1.pdf', null],
    ['סמסטר א/שונות/קובץ.pdf', null],
  ];
  for (const [path, want] of cases) assert.equal(guessCourse(path), want, path);
});

test('examLabel and recLabel: ids become labels, unknown patterns stay as they are', () => {
  const cases = [
    [examLabel, 'ir-2025A-9', '2025 מועד א, שאלה 9'],
    [examLabel, 'ir-2025B-12', '2025 מועד ב, שאלה 12'],
    [examLabel, 'ir-2024a-07', '2024 מועד א, שאלה 7'],
    [examLabel, 'micro-2024B', '2024 מועד ב'],
    [examLabel, 'ir-03.q1', 'ir-03.q1'],
    [examLabel, 'מועד ב 2025, שאלה 11', 'מועד ב 2025, שאלה 11'],
    [examLabel, null, ''],
    [recLabel, 'lec-2026-11-03', 'הרצאה 3.11.26'],
    [recLabel, 'lec-2027-01-05', 'הרצאה 5.1.27'],
    [recLabel, 'הרצאה 5', 'הרצאה 5'],
    [recLabel, 'tut-2026-11-03', 'tut-2026-11-03'],
    [recLabel, undefined, ''],
  ];
  for (const [fn, input, want] of cases) assert.equal(fn(input), want, String(input));
});

test('groupRefs: one entry per recording, no minutes, nothing raw', () => {
  const g = groupRefs([
    { rec: 'lec-2026-11-03', t: 100 },
    { rec: 'lec-2026-11-03', t: 200, url: 'https://example.org/r/1' },
    { rec: 'lec-2026-11-17' },
    { slide: 8 },
    { slide: 8 },
    { slide: 4 },
    'מצגת שבוע 5',
    { rec: 'lec-2026-11-24', url: 'javascript:alert(1)' },
    { t: 12 },
    { something: 'else' },
    null,
    7,
  ]);
  assert.deepEqual(g, {
    recs: [
      { rec: 'lec-2026-11-03', url: 'https://example.org/r/1' },
      { rec: 'lec-2026-11-17', url: null },
      { rec: 'lec-2026-11-24', url: null },
    ],
    slides: [8, 4],
    texts: ['מצגת שבוע 5'],
  });
  assert.deepEqual(groupRefs(undefined), { recs: [], slides: [], texts: [] });
  assert.deepEqual(groupRefs('x'), { recs: [], slides: [], texts: [] });
});

test('groupByRec: rows of a listen block, one group per recording', () => {
  const g = groupByRec([
    { rec: 'lec-2026-11-03', topic: 'a', required: true, from: 10, to: 20 },
    { rec: 'lec-2026-11-17', topic: 'b', url: 'https://example.org/r/2' },
    { rec: 'lec-2026-11-03', topic: 'c', url: 'https://example.org/r/1' },
    { topic: 'd' },
  ]);
  assert.deepEqual(
    g.map((x) => [x.rec, x.url, x.rows.map((r) => r.topic).join('')]),
    [
      ['lec-2026-11-03', 'https://example.org/r/1', 'ac'],
      ['lec-2026-11-17', 'https://example.org/r/2', 'b'],
      ['', null, 'd'],
    ],
  );
});

test('splitBidi: formulas and Latin phrases are isolated, brackets of the Hebrew text are not', () => {
  const ltr = (s) => splitBidi(s).filter((p) => p.ltr).map((p) => p.text);
  const cases = [
    ['מה ערך הגבול של (x²-9)/(x-3) כאשר x שואף ל-3?', ['(x²-9)/(x-3)']],
    ['מונחים כמו balance of power בתוך המשפט', ['balance of power']],
    ['בסעיף (1) יש דוגמה אחת', ['(1)']],
    ['תגבור בשעות 16:00–18:00 בחדר 204', ['16:00–18:00']],
    // a bracket that closes or opens a Hebrew phrase stays with the Hebrew text
    ['כך כתוב בחוברת (פרק ב, עמוד 12):', []],
    ['בשתי השנים (2021 סמסטר א, 2022 סמסטר ב) הופיעה שאלה', []],
    ['שעות הקבלה 12:30 (ביום שני), 14:05 (ביום רביעי)', ['12:30', '14:05']],
    ['שנת 1648 בלבד', []],
    ['only Latin text (no Hebrew)', []],
  ];
  for (const [input, want] of cases) assert.deepEqual(ltr(input), want, input);
  // nothing is lost or reordered in the pieces themselves
  for (const [input] of cases) assert.equal(splitBidi(input).map((p) => p.text).join(''), input);
});
