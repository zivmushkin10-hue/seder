// Table-driven checks of the pure helpers. Run with `npm test`
// (node --experimental-strip-types loads the TypeScript sources directly).
import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, afterItems, buildPlan, minutesNeeded, parseSettings, weekdayOf } from '../src/lib/plan.ts';
import { BACKUP_TABLES, backupName, backupRows, buildBackup } from '../src/lib/backup.ts';
import { splitBidi } from '../src/lib/bidi.ts';
import { answerCard, capBoxes, cardsFor, cardsOfLesson, countCards, dayNumber, isDue, lastDayOf, nextQueue, parseBoxes } from '../src/lib/cards.ts';
import { addUsed, byQid, clockNotice, drawQuestions, fmtClock, isAnswered, matchAttempt, mistakesOf, newAttempt, parseAttempt, remainingMs, resultRows, saveOver, scoreOf, suggestGrade } from '../src/lib/examRun.ts';
import { classify, isExpiredAnswer, patience } from '../src/lib/net.ts';
import { createQueue, OLD_AFTER, parsePending, settle } from '../src/lib/queue.ts';
import { isNewSince, mergeNews, nextVisit } from '../src/lib/news.ts';
import { mockExams, outsideMocks, questionsOfLesson, quickExamPool } from '../src/lib/questions.ts';
import { courseRound, freshIn, newRound, packRound, unpackRound } from '../src/lib/round.ts';
import { addRecent, cleanSnippet, groupHits, toHits } from '../src/lib/search.ts';
import { letterCount, markParts, norm, queryWords } from '../src/lib/text.ts';
import { guessCategory, guessCourse, mimeFor } from '../src/lib/files.ts';
import { examLabel, findRecording, groupByRec, groupRefs, parseRecId, recLabel, recUrl } from '../src/lib/labels.ts';
import {
  blockHeight,
  cleanPoints,
  estimateWidth,
  figureAlt,
  figureHasData,
  fmtNum,
  isLtrText,
  layoutBars,
  layoutCurve,
  layoutFlow,
  layoutLevels,
  layoutMatrix,
  layoutSpectrum,
  layoutTimeline,
  linePath,
  payoffs,
  switchGain,
  niceTicks,
  smoothPath,
  wrapLines,
  ysWithin,
} from '../src/lib/figures.ts';
import { digestOf, lessonTail, secTarget, shortChecks } from '../src/lib/lessonPlan.ts';
import { estimateMinutes, lessonWords } from '../src/lib/lessonStats.ts';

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
    [recLabel, 'tut-2026-11-03', 'תרגול 3.11.26'],
    [recLabel, 'rec-2026-11-03', 'rec-2026-11-03'],
    [recLabel, 'lec-2026-11-3', 'lec-2026-11-3'],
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

test('recording ids: a lesson id finds the course recording of the same day and kind', () => {
  assert.deepEqual(parseRecId('lec-2026-11-10'), { kind: 'lecture', date: '2026-11-10' });
  assert.deepEqual(parseRecId(' TUT-2026-11-08 '), { kind: 'tutorial', date: '2026-11-08' });
  for (const bad of ['', null, undefined, 'lec-2026-11', 'lecture-2026-11-10', 'lec-2026-11-10-2', 'הרצאה 5']) assert.equal(parseRecId(bad), null, String(bad));

  const rows = [
    { id: 1, kind: 'folder', rec_date: null, url: 'https://example.org/all' },
    { id: 2, kind: 'tutorial', rec_date: '2026-11-10', url: 'https://example.org/t/1110' },
    { id: 3, kind: 'lecture', rec_date: '2026-11-10', url: 'ftp://example.org/no' },
    { id: 4, kind: 'lecture', rec_date: '2026-11-10', url: 'https://example.org/l/1110' },
    { id: 5, kind: 'lecture', rec_date: '2026-11-10', url: 'https://example.org/l/1110-b' },
    { id: 6, kind: 'lecture', rec_date: '2026-11-17T00:00:00+00:00', url: 'https://example.org/l/1117' },
  ];
  // same day and kind; a row without a usable link is passed over; the first of several wins
  assert.equal(findRecording(rows, 'lec-2026-11-10')?.id, 4);
  assert.equal(findRecording(rows, 'tut-2026-11-10')?.id, 2);
  assert.equal(findRecording(rows, 'lec-2026-11-17')?.id, 6);
  assert.equal(findRecording(rows, 'tut-2026-11-17'), null);
  assert.equal(findRecording(rows, 'lec-2026-11-03'), null);
  assert.equal(findRecording(rows, 'הרצאה 5'), null);
  assert.equal(findRecording(null, 'lec-2026-11-10'), null);

  // a link written in the lesson wins over the table; an unusable one does not
  assert.equal(recUrl(rows, 'lec-2026-11-10'), 'https://example.org/l/1110');
  assert.equal(recUrl(rows, 'lec-2026-11-10', 'https://example.org/own'), 'https://example.org/own');
  assert.equal(recUrl(rows, 'lec-2026-11-10', 'javascript:alert(1)'), 'https://example.org/l/1110');
  assert.equal(recUrl(rows, 'lec-2026-12-01'), null);
  assert.equal(recUrl([], 'lec-2026-12-01', 'https://example.org/own'), 'https://example.org/own');
});

test('lesson stats: words are counted in text only, reading time comes in steps of five', () => {
  const blocks = [
    { id: 'lec-2026-11-10 is an id', type: 'section', title: 'שלוש מילים כאן', body_md: 'עוד **ארבע** מילים כאן.', rec: 'lec-2026-11-10', refs: [{ rec: 'not counted', url: 'https://example.org/not counted' }] },
    { id: 'x', type: 'compare', items: [{ title: 'א', points: ['שתי מילים', 'אחת'] }] },
    { id: 'y', type: 'figure', kind: 'curve', series: [{ label: 'קו', points: [[0, 1], [2, 3]] }] },
  ];
  assert.equal(lessonWords(blocks), 3 + 4 + 1 + 2 + 1 + 1);
  assert.equal(estimateMinutes([]), 5);
  assert.equal(estimateMinutes([{ type: 'text', body_md: 'מילה '.repeat(3000) }]), 25);
  assert.equal(estimateMinutes([{ type: 'text', body_md: 'מילה '.repeat(1300) }]), 10);
});

// ---- figure layout. A fixed measure (7px a character) makes the numbers exact.
const mono = (s, size) => [...String(s)].length * (size / 2);

test('figures: text wraps by width, never drops a word, and long words stay whole', () => {
  assert.deepEqual(wrapLines('אחת שתיים שלוש', 60, 14, mono), ['אחת', 'שתיים', 'שלוש']);
  assert.deepEqual(wrapLines('אחת שתיים שלוש', 70, 14, mono), ['אחת שתיים', 'שלוש']);
  assert.deepEqual(wrapLines('  רווחים   מיותרים  ', 500, 14, mono), ['רווחים מיותרים']);
  assert.deepEqual(wrapLines('מילהארוכהמאודמאוד קצר', 40, 14, mono), ['מילהארוכהמאודמאוד', 'קצר']);
  assert.deepEqual(wrapLines('', 100, 14, mono), []);
  assert.deepEqual(wrapLines(null, 100, 14, mono), []);
  const text = 'משפט לדוגמה שמתפרס על כמה וכמה שורות בתוך תיבה צרה';
  for (const w of [40, 80, 120, 300]) assert.equal(wrapLines(text, w, 14, mono).join(' '), text);
  // the built-in estimate: wider text is wider, bold is wider, and it never returns nonsense
  assert.ok(estimateWidth('שלום עולם', 14) > estimateWidth('שלום', 14));
  assert.ok(estimateWidth('שלום', 14, true) > estimateWidth('שלום', 14));
  assert.ok(estimateWidth('ווווו', 14) < estimateWidth('ששששש', 14));
  assert.equal(estimateWidth('', 14), 0);
  assert.equal(isLtrText('3 , 3'), true);
  assert.equal(isLtrText('Q = 5'), true);
  assert.equal(isLtrText('מחיר 5'), false);
});

test('figures: numbers and ticks', () => {
  assert.equal(fmtNum(1250), '1,250');
  assert.equal(fmtNum(0.5), '0.5');
  assert.equal(fmtNum(12.349), '12.35');
  assert.equal(fmtNum(-3), '-3');
  assert.equal(fmtNum(27.5), '27.5');
  assert.equal(fmtNum(NaN), '');
  assert.deepEqual(niceTicks(0, 10), [0, 2, 4, 6, 8, 10]);
  assert.deepEqual(niceTicks(0, 100), [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(niceTicks(0, 10, 4), [0, 2.5, 5, 7.5, 10]);
  assert.deepEqual(niceTicks(0, 7), [0, 2, 4, 6, 8]);
  assert.deepEqual(niceTicks(-3, 3, 6), [-3, -2, -1, 0, 1, 2, 3]);
  assert.deepEqual(niceTicks(0, 0), [0, 1]);
  assert.deepEqual(niceTicks(5, 5), [0, 1, 2, 3, 4, 5]);
  for (const [lo, hi] of [[0, 0.37], [12, 9800], [-40, 15], [3, 3.2]]) {
    const t = niceTicks(lo, hi);
    assert.ok(t[0] <= lo && t[t.length - 1] >= hi && t.length >= 2 && t.length <= 12, `${lo}..${hi} -> ${t}`);
  }
});

test('figures: levels step in from the widest, and every band holds its text', () => {
  const fig = { levels: [{ title: 'מערכת', desc: 'תיאור ארוך שנשבר לכמה שורות בתוך הרצועה', examples: ['א', 'ב'] }, { title: 'מדינה' }, { title: 'פרט', desc: 'תיאור' }] };
  for (const w of [280, 328, 560]) {
    const L = layoutLevels(fig, w, mono);
    assert.equal(L.bands.length, 3);
    L.bands.forEach((b, i) => {
      assert.equal(b.rect.x + b.rect.w, w, 'bands share the start (right) edge');
      if (i) assert.ok(b.rect.w < L.bands[i - 1].rect.w && b.rect.y >= L.bands[i - 1].rect.y + L.bands[i - 1].rect.h, 'narrower and below');
      for (const t of b.text) {
        if (!t.lines.length) continue;
        assert.ok(t.y >= b.rect.y && t.y + blockHeight(t) <= b.rect.y + b.rect.h, 'text inside its band');
        assert.ok(t.x - t.maxW >= b.rect.x, 'text does not pass the end edge');
      }
    });
    assert.equal(L.height, L.bands[2].rect.y + L.bands[2].rect.h);
  }
  assert.deepEqual(layoutLevels({ levels: null }, 300, mono).bands, []);
});

test('figures: a flow runs right to left when there is room, top to bottom on a phone', () => {
  const steps = [{ title: 'ראשון', desc: 'הסבר' }, { title: 'שני' }, { title: 'שלישי' }];
  const row = layoutFlow({ steps }, 640, mono);
  assert.equal(row.dir, 'row');
  assert.ok(row.boxes[0].rect.x > row.boxes[1].rect.x && row.boxes[1].rect.x > row.boxes[2].rect.x, 'first step on the right');
  assert.equal(row.boxes[0].rect.x + row.boxes[0].rect.w, 640);
  assert.equal(row.boxes[2].rect.x, 0);
  assert.equal(row.arrows.length, 2);
  assert.ok(row.arrows[0].points[0][0] > row.arrows[0].points[1][0], 'arrows point left');
  const col = layoutFlow({ steps }, 320, mono);
  assert.equal(col.dir, 'column');
  assert.ok(col.boxes[1].rect.y > col.boxes[0].rect.y + col.boxes[0].rect.h);
  assert.ok(col.arrows[0].points[1][1] > col.arrows[0].points[0][1], 'arrows point down');
  // more than four steps do not fit side by side
  assert.equal(layoutFlow({ steps: [...steps, ...steps] }, 640, mono).dir, 'column');
  // a loop adds one dashed arrow that ends at the first box, and room for it
  const loop = layoutFlow({ steps, loop: true }, 320, mono);
  assert.equal(loop.arrows.length, 3);
  assert.equal(loop.arrows[2].dashed, true);
  assert.ok(loop.boxes[0].rect.x > 0 && loop.arrows[2].points.every(([x]) => x >= 0 && x <= loop.boxes[0].rect.x));
  const rowLoop = layoutFlow({ steps, loop: true }, 640, mono);
  assert.ok(rowLoop.height > row.height);
  assert.equal(layoutFlow({ steps: [] }, 320, mono).height, 0);
  assert.equal(layoutFlow({ steps: [steps[0]], loop: true }, 320, mono).arrows.length, 0);
});

test('figures: a matrix puts row titles on the right and the first column next to them', () => {
  const fig = { rows: ['שורה א', 'שורה ב'], cols: ['עמודה א', 'עמודה ב'], cells: [['3 , 3', '0 , 5'], ['5 , 0', 'תא עם טקסט ארוך שנשבר']], row_title: 'שחקן א', col_title: 'שחקן ב', highlight: [[1, 1]] };
  for (const w of [288, 328, 520]) {
    const L = layoutMatrix(fig, w, mono);
    assert.equal(L.cells.length, 4);
    const at = (r, c) => L.cells.find((x) => x.r === r && x.c === c);
    assert.ok(L.rowHeads[0].rect.x > at(0, 0).rect.x && at(0, 0).rect.x > at(0, 1).rect.x, 'right to left');
    assert.equal(at(0, 1).rect.x, 0);
    assert.equal(L.rowHeads[0].rect.x + L.rowHeads[0].rect.w, w);
    assert.equal(at(0, 0).rect.y, at(0, 1).rect.y);
    assert.equal(at(1, 0).rect.y, at(0, 0).rect.y + at(0, 0).rect.h);
    assert.deepEqual(L.cells.filter((c) => c.on).map((c) => [c.r, c.c]), [[1, 1]]);
    for (const c of L.cells) assert.ok(blockHeight(c.text) <= c.rect.h && c.text.maxW <= c.rect.w, 'cell text fits');
    assert.equal(L.height, at(1, 0).rect.y + at(1, 0).rect.h);
    assert.ok(L.colTitle && L.rowTitle);
  }
  const bare = layoutMatrix({ rows: ['א'], cols: ['ב'], cells: [] }, 300, mono);
  assert.equal(bare.cells.length, 1);
  assert.deepEqual(bare.cells[0].text.lines, []);
  assert.equal(bare.colTitle, null);
});

test('figures: labels of a spectrum never touch each other and stay inside the figure', () => {
  const fig = { left: 'שמאל', right: 'ימין', points: [{ label: 'קרוב א', pos: 50 }, { label: 'קרוב ב', pos: 52 }, { label: 'קרוב ג', pos: 54, note: 'הערה' }, { label: 'בקצה', pos: 100 }, { label: 'בהתחלה', pos: 0 }, { label: 'מחוץ לטווח', pos: 250 }] };
  for (const w of [288, 328, 640]) {
    const L = layoutSpectrum(fig, w, mono);
    assert.equal(L.points.length, 6);
    const xs = L.points.map((p) => p.x);
    assert.deepEqual(xs, [...xs].sort((a, b) => a - b), 'ordered by position: 0 on the left');
    assert.ok(xs[0] >= L.axis.x1 && xs[xs.length - 1] <= L.axis.x2, 'positions are clamped to the axis');
    for (const p of L.points) {
      assert.ok(p.box.x >= 0 && p.box.x + p.box.w <= w, 'label inside the figure');
      assert.ok(p.box.y >= 0 && p.box.y + p.box.h <= L.axis.y, 'label above the axis');
    }
    for (let i = 0; i < L.points.length; i++)
      for (let j = i + 1; j < L.points.length; j++) {
        const a = L.points[i].box;
        const b = L.points[j].box;
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        assert.ok(apart, `labels ${i} and ${j} overlap at width ${w}`);
      }
    assert.ok(new Set(L.points.map((p) => p.lane)).size > 1, 'close points use more than one lane');
    assert.ok(L.height > L.axis.y);
  }
});

test('figures: timeline, bars', () => {
  const T = layoutTimeline({ events: [{ date: '1648', title: 'ראשון', desc: 'תיאור' }, { date: '1945-1991', title: 'שני' }, { date: 'היום', title: 'שלישי' }] }, 320, mono);
  assert.equal(T.events.length, 3);
  assert.ok(T.events[0].dot.cy < T.events[1].dot.cy && T.events[1].dot.cy < T.events[2].dot.cy, 'in the order given');
  assert.ok(T.events.every((e) => e.date.x === 320 && e.text[0].x < T.line.x && T.line.x < 320 - e.date.maxW + 1), 'date, line, text from right to left');
  assert.equal(T.line.y1, T.events[0].dot.cy);
  assert.equal(T.line.y2, T.events[2].dot.cy);
  assert.equal(layoutTimeline({ events: [] }, 320, mono).height, 0);

  const bars = [{ label: 'גדול', value: 40 }, { label: 'חצי', value: 20 }, { label: 'אפס', value: 0 }, { label: 'שלילי', value: -5 }];
  for (const w of [300, 620]) {
    const B = layoutBars({ bars, unit: '%' }, w, mono);
    assert.equal(B.stacked, w < 480);
    assert.ok(Math.abs(B.bars[1].rect.w * 2 - B.bars[0].rect.w) < 0.01, 'widths follow the values');
    assert.equal(B.bars[2].rect.w, 0);
    assert.equal(B.bars[3].rect.w, 0);
    assert.ok(B.bars.every((b) => b.rect.x + b.rect.w === B.base.x), 'all bars start on the same line and grow to the left');
    assert.ok(B.bars.every((b) => b.value.x - mono(b.value.lines[0], b.value.size) >= 0 && b.value.x < b.rect.x && b.rect.x >= 0), 'the value fits beside the end of its bar');
    assert.deepEqual(B.bars.map((b) => b.value.lines[0]), ['40%', '20%', '0%', '-5%']);
  }
  assert.equal(layoutBars({ bars: [{ label: 'א', value: 3 }], unit: 'מיליון' }, 300, mono).bars[0].value.lines[0], '3 מיליון');
});

test('figures: a curve keeps numeric axes left to right and bottom to top', () => {
  const fig = { x_label: 'כמות', y_label: 'מחיר', series: [{ label: 'ביקוש', points: [[0, 10], [10, 0]] }, { label: 'היצע', points: [[0, 2], [10, 8]] }], marks: [{ x: 5, y: 5, label: 'שיווי משקל' }] };
  for (const w of [288, 328, 540]) {
    const L = layoutCurve(fig, w, mono);
    const p = L.plot;
    assert.ok(p.x > 0 && p.x + p.w <= w && p.h >= 180);
    assert.deepEqual([L.xTicks[0].v, L.xTicks.at(-1).v, L.yTicks[0].v, L.yTicks.at(-1).v], [0, 10, 0, 10]);
    assert.equal(L.xTicks[0].x, p.x);
    assert.equal(L.xTicks.at(-1).x, p.x + p.w);
    assert.equal(L.yTicks[0].y, p.y + p.h, 'zero is at the bottom');
    assert.equal(L.yTicks.at(-1).y, p.y);
    assert.deepEqual(L.series[0].pts, [[p.x, p.y], [p.x + p.w, p.y + p.h]]);
    assert.deepEqual([L.marks[0].x, L.marks[0].y], [p.x + p.w / 2, p.y + p.h / 2]);
    // names of the lines: inside the plot and not on top of each other
    const tags = L.series.map((s) => s.tag);
    assert.ok(tags.every((t) => t && t.x <= p.x + p.w && t.x - t.maxW >= p.x && t.y >= p.y && t.y <= p.y + p.h));
    assert.ok(Math.abs(tags[0].y - tags[1].y) >= 12);
    // a name sits beside its line, and the label of the marked point sits where no line passes
    L.series.forEach((s) => assert.ok(!ysWithin(s.pts, s.tag.x - s.tag.maxW, s.tag.x).some((y) => y > s.tag.y && y < s.tag.y + 16), `the name of ${s.label} is clear of its line at width ${w}`));
    const lab = L.marks[0].label;
    const lw = Math.max(...lab.lines.map((l) => mono(l, lab.size)));
    const lx = lab.align === 'middle' ? lab.x - lw / 2 : lab.align === 'left' ? lab.x : lab.x - lw;
    const lh = blockHeight(lab);
    assert.ok(lx >= p.x && lx + lw <= p.x + p.w && lab.y >= p.y && lab.y + lh <= p.y + p.h, 'mark label inside the plot');
    // two lines that cross leave no empty spot next to the crossing; the label may touch a line at a corner only
    const under = (s) => Array.from({ length: 10 }, (_, k) => ysWithin(s.pts, lx + (k * lw) / 10, lx + ((k + 1) * lw) / 10).some((y) => y > lab.y + 1 && y < lab.y + lh - 1)).filter(Boolean).length;
    L.series.forEach((s) => assert.ok(under(s) <= 3, `${s.label} runs under ${under(s)} tenths of the mark label at width ${w}`));
    assert.ok(L.height > p.y + p.h);
  }
  // at most three lines; points that are not numbers are dropped; negative values move the axis
  const many = layoutCurve({ x_label: '', y_label: '', series: Array.from({ length: 5 }, (_, i) => ({ label: 'קו ' + i, points: [[0, i], [1, i + 1], ['x', 2], [2]] })) }, 400, mono);
  assert.equal(many.series.length, 3);
  assert.equal(many.series[0].pts.length, 2);
  assert.equal(layoutCurve({ x_label: '', y_label: '', series: [{ label: '', points: [[-4, -2], [4, 6]] }] }, 400, mono).xTicks[0].v, -4);
  assert.deepEqual(cleanPoints([[1, 2], ['3', '4'], [NaN, 1], null, [5]]), [[1, 2], [3, 4]]);
});

test('figures: a smooth line passes through its points and never overshoots them', () => {
  const pts = [[0, 100], [20, 96], [40, 84], [60, 64], [80, 36], [100, 0]];
  const d = smoothPath(pts);
  assert.ok(d.startsWith('M0 100 C'));
  assert.equal((d.match(/C/g) || []).length, 5);
  for (const [x, y] of pts.slice(1)) assert.ok(d.includes(` ${x} ${y}`), `passes through ${x},${y}`);
  const ys = [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[2]));
  assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= 100, 'control points stay between the lowest and highest value');
  // a flat stretch stays flat, and data that turns back in x falls back to straight segments
  assert.ok(smoothPath([[0, 5], [1, 5], [2, 5]]).split('C').slice(1).every((seg) => seg.trim().split(' ').filter((_, i) => i % 2).every((y) => Number(y) === 5)));
  assert.equal(smoothPath([[0, 0], [2, 1], [1, 2]]), linePath([[0, 0], [2, 1], [1, 2]]));
  assert.equal(smoothPath([[0, 0], [1, 1]]), 'M0 0 L1 1');
});

test('figures: every kind has a text alternative, and empty figures are skipped', () => {
  const figs = [
    { kind: 'levels', caption: 'c', levels: [{ title: 'מערכת', desc: 'רחב', examples: ['א', 'ב'] }] },
    { kind: 'flow', caption: 'c', steps: [{ title: 'א' }, { title: 'ב', desc: 'הסבר' }], loop: true },
    { kind: 'matrix', caption: 'c', rows: ['ר1'], cols: ['ע1', 'ע2'], cells: [['3 , 3', '0 , 5']], row_title: 'שחקן א', col_title: 'שחקן ב', highlight: [[0, 1]] },
    { kind: 'spectrum', caption: 'c', left: 'שמאל', right: 'ימין', points: [{ label: 'ב', pos: 80 }, { label: 'א', pos: 10, note: 'הערה' }] },
    { kind: 'timeline', caption: 'c', events: [{ date: '1648', title: 'אירוע', desc: 'תיאור' }] },
    { kind: 'bars', caption: 'c', unit: '%', bars: [{ label: 'א', value: 42 }] },
    { kind: 'curve', caption: 'c', x_label: 'כמות', y_label: 'מחיר', series: [{ label: 'ביקוש', points: [[0, 10], [10, 0]] }], marks: [{ x: 5, y: 5, label: 'מפגש' }] },
  ];
  for (const f of figs) {
    assert.equal(figureHasData(f), true, f.kind);
    assert.ok(figureAlt(f).length > 0 && figureAlt(f).every((line) => typeof line === 'string' && line.trim() && !/undefined|null|NaN|\[object/.test(line)), f.kind);
  }
  assert.deepEqual(figureAlt(figs[0]), ['רמה 1: מערכת: רחב (לדוגמה: א, ב)']);
  assert.deepEqual(figureAlt(figs[1]), ['שלב 1: א', 'שלב 2: ב: הסבר', 'אחרי השלב האחרון חוזרים לשלב הראשון.']);
  assert.deepEqual(figureAlt(figs[2]), ['שחקן א: ר1; שחקן ב: ע1: 3 , 3', 'שחקן א: ר1; שחקן ב: ע2: 0 , 5 (מודגש)']);
  assert.equal(figureAlt(figs[3])[1], 'א: הערה, במקום 10 מתוך 100');
  assert.deepEqual(figureAlt(figs[5]), ['א: 42%']);
  assert.equal(figureAlt(figs[6])[1], 'ביקוש: (0, 10), (10, 0)');
  for (const f of [{ kind: 'levels', levels: [] }, { kind: 'flow' }, { kind: 'matrix', rows: ['א'], cols: [] }, { kind: 'spectrum', points: null }, { kind: 'timeline', events: [] }, { kind: 'bars', bars: [] }, { kind: 'curve', series: [{ label: 'x', points: [[1, 1]] }] }, { kind: 'pie' }, null])
    assert.equal(figureHasData(f), false, JSON.stringify(f));
});

test('figures: where a polyline passes between two x positions', () => {
  const line = [[0, 0], [10, 10], [20, 0]];
  assert.deepEqual(ysWithin(line, 4, 6), [4, 6]);
  assert.deepEqual(ysWithin(line, 8, 12).sort((a, b) => a - b), [8, 8, 10]);
  assert.deepEqual(ysWithin(line, 30, 40), []);
  assert.deepEqual(ysWithin([[5, 1], [5, 9]], 0, 10), [1, 9]);
});

test('splitBidi: a Latin phrase in brackets leaves its brackets to the Hebrew sentence', () => {
  const pieces = (s) => splitBidi(s).map((p) => (p.ltr ? `<${p.text}>` : p.text)).join('');
  const cases = [
    ['מלחמת שליחים (proxy war) היא', 'מלחמת שליחים (<proxy war>) היא'],
    ['דילמת הביטחון (security dilemma).', 'דילמת הביטחון (<security dilemma>).'],
    ['(balance of power) הוא מאזן כוחות', '(<balance of power>) הוא מאזן כוחות'],
    ['היעדר סמכות (anarchy) הוא', 'היעדר סמכות (<anarchy>) הוא'],
    // two phrases, each in its own brackets, and a phrase with brackets inside
    ['ריבונות (sovereignty) ואנרכיה (anarchy)', 'ריבונות (<sovereignty>) ואנרכיה (<anarchy>)'],
    ['לפי (Waltz (1979) and others) המבנה', 'לפי (<Waltz (1979) and others>) המבנה'],
    // brackets that do not wrap the whole phrase stay inside it
    ['הספר של Waltz (neorealism) משנת 1979', 'הספר של <Waltz (neorealism)> משנת 1979'],
    ['הפונקציה f(x) עולה', 'הפונקציה <f(x)> עולה'],
    // numbers, years, formulas and slide numbers are as they were
    ['בשנים (1945-1991) היה', 'בשנים <(1945-1991)> היה'],
    ['בסעיף (1) וגם (שקף 12)', 'בסעיף <(1)> וגם (שקף 12)'],
    ['הגבול של (x²-9)/(x-3) הוא 6', 'הגבול של <(x²-9)/(x-3)> הוא 6'],
    ['המרחק (x-3) קטן', 'המרחק <(x-3)> קטן'],
  ];
  for (const [input, want] of cases) assert.equal(pieces(input), want);
});

const row = (r) => ({ kind: 'text', course_slug: 'ir', unit_id: 'ir-01', block_id: 'b1', ref_id: null, title: 't', snippet: '', score: 1, ...r });

test('search: excerpts are cleaned of leftovers, cut words and markup', () => {
  const w = queryWords('אנרכיה');
  assert.equal(cleanSnippet('["anarchy"] היעדר סמכות', w), '(anarchy) היעדר סמכות');
  assert.equal(cleanSnippet('["anarchy", "chaos"] היעדר', w), '(anarchy, chaos) היעדר');
  assert.equal(cleanSnippet('[] היעדר סמכות', w), 'היעדר סמכות');
  assert.equal(cleanSnippet('chy"] היעדר **סמכות** ו==חשוב==', w), 'היעדר סמכות וחשוב');
  assert.equal(cleanSnippet('היעדר סמכות ["sec', w), 'היעדר סמכות');
  assert.equal(cleanSnippet('chy"] דבר', queryWords('chy')), 'chy דבר');
  assert.equal(cleanSnippet('| שאלה | תשובה |\\n| --- | --- |', w), 'שאלה תשובה');
  assert.equal(cleanSnippet('ראו [כאן](https://example.org/x)', w), 'ראו כאן');
  assert.equal(cleanSnippet(null, w), '');
  // long excerpts: the half words at both ends go, the match stays
  const long = 'צירה של המערכת הבינלאומית מניחים שיש בה אנרכיה ולכן כל מדינה דואגת לביטחונה בעצמה ובלי תל';
  const out = cleanSnippet(long, w);
  assert.ok(out.startsWith('…של המערכת') && out.endsWith('ובלי…'), out);
  assert.ok(cleanSnippet('["security dilemma"] מצב שבו צעד הגנתי של מדינה אחת נתפס כאיום אצל שכנתה, והיא מתחמשת', w).startsWith('(security dilemma) מצב'));
  const far = cleanSnippet('מילה '.repeat(60) + 'אנרכיה ' + 'סוף '.repeat(60), w, 100);
  assert.ok(far.includes('אנרכיה') && far.length <= 104 && far.startsWith('…') && far.endsWith('…'), far);
});

test('search: groups in order, exact term first, no repeats, nothing without a destination', () => {
  const rows = [
    row({ kind: 'question', block_id: 'q1', title: null, snippet: 'מהי אנרכיה' }),
    row({ kind: 'term', block_id: 'c1', title: 'אנרכיה', snippet: '["anarchy"] א' }),
    row({ kind: 'term', block_id: 'd1', title: 'אנרכיה', snippet: 'אותו מושג, אותו שיעור' }),
    row({ kind: 'term', unit_id: 'ir-02', title: 'אנרכיה', snippet: 'בשיעור אחר' }),
    row({ kind: 'term', title: 'אנרכיה בינלאומית' }),
    row({ kind: 'unit', block_id: null, title: 'אנרכיה' }),
    row({ block_id: 's1' }),
    row({ block_id: 's1', snippet: 'עוד קטע מאותו מקום' }),
    row({ kind: 'file', unit_id: null, course_slug: 'math', ref_id: 'm1', title: 'קובץ' }),
    row({ kind: 'file', ref_id: null }),
    row({ kind: 'text', unit_id: null }),
    row({ kind: 'other' }),
  ];
  const hits = toHits(rows, ' אנרכיה ');
  assert.deepEqual(groupHits(hits).map((g) => [g.id, g.hits.length]), [['exact', 2], ['term', 1], ['unit', 1], ['text', 1], ['question', 1], ['file', 1]]);
  assert.deepEqual(groupHits(hits, 'math').map((g) => g.id), ['file']);
  // an alias counts as the exact term too
  assert.deepEqual(groupHits(toHits(rows, 'Anarchy')).map((g) => g.id)[0], 'exact');
});

test('search: marking the match, recent searches', () => {
  const marks = (t, q) => markParts(t, queryWords(q)).map((m) => (m.hit ? `[${m.text}]` : m.text)).join('');
  assert.equal(marks('יחב״ל ו-Anarchy', 'יחב"ל anarchy'), '[יחב״ל] ו-[Anarchy]');
  assert.equal(marks('אבג', 'ד'), 'אבג');
  assert.equal(marks('ababa', 'aba bab'), '[ababa]');
  assert.deepEqual(addRecent(['b', 'A'], ' a '), ['a', 'b']);
  assert.equal(addRecent(['1', '2', '3', '4', '5', '6', '7', '8'], '9').length, 8);
  assert.deepEqual(addRecent(['b'], '  '), ['b']);
  assert.equal(letterCount(' א"ב '), 2);
});

const mcq = (id, extra = {}) => ({ id, type: 'mcq', qid: id, stem: `שאלה ${id}`, options: ['א', 'ב', 'ג'], answer: 1, ...extra });
const lessonOf = (blocks, extra = {}) => ({ unit_id: 'ir-16', version: 1, published: true, status: 'draft', updated_at: '', meta: null, blocks, ...extra });

test('exam: mock exams are put together from the two fields, with their figures', () => {
  const l = lessonOf([
    mcq('b2', { exam: 1, exam_n: 2 }),
    { id: 'f', type: 'figure', kind: 'bars', caption: 'c', bars: [], exam: 1, exam_n: 2 },
    { id: 'f0', type: 'figure', kind: 'bars', caption: 'no exam', bars: [] },
    { id: 'w', type: 'written', qid: 'w', stem: 's', model_answer: 'm', exam: 2, exam_n: 1 },
    mcq('b1', { exam: 1, exam_n: 1 }),
    mcq('free'),
  ]);
  const ex = mockExams(l);
  assert.deepEqual(ex.map((e) => [e.n, e.questions.map((q) => q.qid)]), [[1, ['b1', 'b2']], [2, ['w']]]);
  assert.equal(ex[0].questions[1].figure.id, 'f');
  assert.equal(ex[0].questions[0].figure, undefined);
  assert.deepEqual(outsideMocks(questionsOfLesson(l)).map((q) => q.qid), ['free']);
});

test('exam: a quick exam draws only decided choice questions, each once, and prefers unused ones', () => {
  const past = (id, extra) => ({ id, type: 'past_exam', qid: id, kind: 'mcq', stem: `עבר ${id}`, options: ['א', 'ב'], answer: 0, official_key: false, confidence: 'high', ...extra });
  const pool = quickExamPool([
    lessonOf([mcq('a'), mcq('a2', { stem: 'שאלה  a' }), mcq('mock', { exam: 1, exam_n: 1 }), mcq('noanswer', { answer: 9 }), past('p1'), past('p2', { confidence: 'open' }), past('p3', { answer: null }), past('p4', { kind: 'open' })]),
    lessonOf([past('p1')]),
  ]);
  assert.deepEqual(pool.map((q) => q.qid), ['a', 'p1']);
  const many = Array.from({ length: 12 }, (_, i) => ({ qid: `q${i}` }));
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const used = ['q0', 'q1', 'q2', 'q3', 'q4'];
  const got = drawQuestions(many, 9, used, rand).map((q) => q.qid);
  assert.equal(new Set(got).size, 9);
  assert.ok(['q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'q11', 'q0', 'q1'].every((id) => got.includes(id)), got.join());
  assert.equal(drawQuestions(many, 25, [], rand).length, 12);
  assert.deepEqual(addUsed(['a', 'b', 'c'], ['a', 'd'], 3), ['c', 'a', 'd']);
});

test('exam: the clock is read from the stored start', () => {
  const a = { startedAt: 1_000_000, minutes: 120 };
  assert.equal(remainingMs(a, 1_000_000), 7_200_000);
  assert.equal(remainingMs(a, 1_000_000 + 90 * 60_000), 1_800_000);
  assert.equal(remainingMs(a, 1_000_000 + 500 * 60_000), 0);
  assert.equal(remainingMs(a, 0), 7_200_000); // the device clock was turned back
  assert.equal(remainingMs({ ...a, minutes: null }, 5), null);
  assert.deepEqual([7_200_000, 3_599_000, 65_000, 1, 0].map(fmtClock), ['2:00:00', '59:59', '1:05', '0:01', '0:00']);
  assert.equal(clockNotice(601_000, 600_000), 10);
  assert.equal(clockNotice(600_000, 599_000), null);
  assert.equal(clockNotice(7_000_000, 200_000), 5); // the phone was locked: only the latest notice
  assert.equal(clockNotice(1_000, 0), 0);
});

test('exam: scoring, mistakes, what is reported, and an attempt that survives a corrected lesson', () => {
  const l = lessonOf([mcq('a', { exam: 1, exam_n: 1 }), mcq('b', { exam: 1, exam_n: 2 }), mcq('c', { exam: 1, exam_n: 3 }), { id: 'w', type: 'written', qid: 'w', stem: 's', model_answer: 'm', must_include: ['1', '2'], exam: 1, exam_n: 4 }]);
  const qs = mockExams(l)[0].questions;
  let a = { ...newAttempt(qs, 120, 1, 5), answers: { a: 1, b: 0, w: '  ' } };
  assert.deepEqual(qs.map((q) => isAnswered(a, q)), [true, true, false, false]);
  assert.deepEqual(scoreOf(a, qs), { choices: 3, right: 1, wrong: 1, blank: 1, percent: 33, open: 1, openChecked: 0 });
  assert.deepEqual(mistakesOf(a, qs).map((q) => q.qid), ['b', 'c']);
  assert.deepEqual(resultRows(a, qs), [{ qid: 'a', result: 'right' }, { qid: 'b', result: 'wrong' }]);
  a = { ...a, paper: { w: true }, grades: { w: 'partial' } };
  assert.equal(isAnswered(a, qs[3]), true);
  assert.deepEqual(mistakesOf(a, qs).map((q) => q.qid), ['b', 'c', 'w']);
  assert.deepEqual([suggestGrade([], 2), suggestGrade([true], 2), suggestGrade([true, true], 2), suggestGrade([], 0)], ['wrong', 'partial', 'right', null]);

  assert.equal(matchAttempt(a, qs, 1, true).attempt, a);
  // version 2: the options of "a" changed, "b" was removed, "d" was added
  const l2 = lessonOf([mcq('a', { options: ['ב', 'א', 'ג'], exam: 1, exam_n: 1 }), mcq('c', { stem: 'ניסוח אחר', exam: 1, exam_n: 2 }), mcq('d', { exam: 1, exam_n: 3 }), l.blocks[3]]);
  const m = matchAttempt({ ...a, answers: { ...a.answers, c: 2 }, at: 3 }, mockExams(l2)[0].questions, 2, true);
  assert.equal(m.changed, 3);
  assert.deepEqual(m.attempt.qids, ['a', 'c', 'w', 'd']);
  assert.deepEqual(m.attempt.answers, { b: 0, c: 2, w: '  ' });
  assert.equal(m.attempt.startedAt, a.startedAt);
  // stored text that is not an attempt
  for (const bad of [null, 'x', {}, { ...a, v: 2 }, { ...a, qids: [] }, { ...a, answers: null }]) assert.equal(parseAttempt(bad), null);
  assert.deepEqual(parseAttempt(JSON.parse(JSON.stringify(a))), a);
});

test('flashcards: one card per term of a lesson, the same term in two lessons stays', () => {
  const l = (id) => lessonOf([
    { id: 'con', type: 'concepts', rows: [{ term: 'אנרכיה', aliases: ['anarchy'], def: 'שורה' }, { term: ' שחקן ', def: 'מי שפועל' }, { term: 'ריק', def: ' ' }, null] },
    { id: 'def', type: 'definition', term: 'אנרכיה', aliases: ['Anarchy', 'no ruler'], text: 'הגדרה מלאה' },
  ], { unit_id: id });
  const cards = [l('ir-01'), l('ir-02')].flatMap(cardsOfLesson);
  assert.deepEqual(cards.map((c) => c.id), ['ir-01|אנרכיה', 'ir-01|שחקן', 'ir-02|אנרכיה', 'ir-02|שחקן']);
  assert.deepEqual([cards[0].def, cards[0].blockId, cards[0].aliases], ['הגדרה מלאה', 'def', ['Anarchy', 'no ruler']]);
});

test('flashcards: Leitner boxes', () => {
  let s = answerCard(undefined, true, 100);
  assert.deepEqual(s, { box: 2, due: 101, seen: 100 });
  assert.deepEqual(answerCard(s, true, 100), s); // known again before its day: nothing changes
  s = answerCard(s, true, 101);
  assert.deepEqual(s, { box: 3, due: 104, seen: 101 });
  s = answerCard(answerCard(s, true, 104), true, 111);
  assert.deepEqual(s, { box: 5, due: 125, seen: 111 });
  assert.deepEqual(answerCard(s, true, 125), { box: 5, due: 139, seen: 125 });
  assert.deepEqual(answerCard(s, false, 112), { box: 1, due: 112 });
  const cards = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const boxes = { a: { box: 3, due: 100 }, b: { box: 4, due: 120 }, c: { box: 1, due: 90 } };
  assert.deepEqual(countCards(cards, boxes, 100), { total: 4, fresh: 1, due: 2, strong: 1 });
  assert.deepEqual(['due', 'new', 'all'].map((m) => cardsFor(m, cards, boxes, 100).map((c) => c.id).join('')), ['ca', 'd', 'cdab']);
  assert.deepEqual(cardsFor('all', cards, boxes, 100, new Set(['c', 'a'])).map((c) => c.id), ['d', 'b']);
  assert.deepEqual([nextQueue(['a', 'b'], true), nextQueue(['a', 'b'], false), nextQueue(['a'], false)], [['b'], ['b', 'a'], ['a']]);
  assert.deepEqual(parseBoxes({ a: { box: 9, due: 1 }, b: 'x', c: null }), { a: { box: 5, due: 1 } });
  assert.equal(dayNumber(new Date("2026-01-01T22:01:00Z")) - dayNumber(new Date("2026-01-01T21:59:00Z")), 1);
});

test('flashcards: nothing is put off until after the next exam', () => {
  const day = (iso) => dayNumber(new Date(iso + 'T12:00:00Z'));
  const last = lastDayOf(['2027-02-05', '2027-03-07', null], day('2027-02-02'));
  assert.equal(last, day('2027-02-04'));
  assert.equal(lastDayOf(['2027-02-05', '2027-03-07'], day('2027-02-05')), day('2027-03-06')); // on the day of the first exam
  assert.equal(lastDayOf(['2027-02-05'], day('2027-02-06')), null);
  assert.equal(answerCard({ box: 4, due: 0 }, true, day('2027-02-02'), last).due, last);
  // the last day itself: known once, and not asked for again that day
  const s = answerCard({ box: 2, due: 0 }, true, last, last);
  assert.deepEqual([s.due, isDue(s, last), isDue(s, last + 1)], [last, false, true]);
  assert.deepEqual(capBoxes({ a: { box: 5, due: last + 9 }, b: { box: 1, due: 3 } }, last), { a: { box: 5, due: last }, b: { box: 1, due: 3 } });
  assert.equal(capBoxes({ a: { box: 5, due: 9 } }, null).a.due, 9);
});

test('news: merged newest first, lessons of one day and course collapse, corrections age out', () => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  const units = Object.fromEntries([['ir-01', 'ir'], ['ir-02', 'ir'], ['ir-03', 'ir'], ['math-01', 'math']].map(([id, c]) => [id, { id, course_slug: c, title: id }]));
  const les = (unit_id, published_at, extra = {}) => ({ unit_id, published: true, version: 7, updated_at: '2026-12-23T11:00:00Z', published_at, ...extra });
  const items = mergeNews({
    now,
    units,
    dayOf: (ts) => ts.slice(0, 10),
    announcements: [{ id: 1, title: 'A', body: '', created_at: '2026-12-21T10:00:00Z' }],
    lessons: [les('ir-01', '2026-12-22T08:00:00Z'), les('ir-02', '2026-12-22T09:00:00Z'), les('math-01', '2026-12-22T07:00:00Z'), les('ir-03', '2026-12-20T07:00:00Z'), les('ir-09', '2026-12-22T07:00:00Z'), les('ir-03', null, { published: false })],
    changelog: [
      { id: 1, unit_id: 'ir-01', block_id: 'x', note: 'first', created_at: '2026-12-23T08:00:00Z' },
      { id: 2, unit_id: 'ir-01', block_id: 'y', note: 'last', created_at: '2026-12-23T09:00:00Z' },
      { id: 3, unit_id: 'ir-02', block_id: null, note: 'old', created_at: '2026-11-01T09:00:00Z' },
    ],
  });
  assert.deepEqual(items.map((i) => [i.kind, i.course, i.count, i.unitId]), [['fix', 'ir', 2, 'ir-01'], ['lessons', 'ir', 2, undefined], ['lesson', 'math', undefined, 'math-01'], ['announcement', undefined, undefined, undefined], ['lesson', 'ir', undefined, 'ir-03']]);
  assert.deepEqual([items[0].note, items[0].blockId], ['last', 'y']);
  // visits
  const v1 = nextVisit(null, 1000);
  assert.deepEqual(v1, { since: null, last: 1000 });
  const v2 = nextVisit(v1, 1000 + 60_000);
  assert.equal(v2.since, null);
  const v3 = nextVisit(v2, v2.last + 31 * 60_000);
  assert.equal(v3.since, v2.last);
  assert.equal(nextVisit(v3, v3.last + 5).since, v2.last); // still the same visit
  assert.equal(isNewSince('2026-12-23T09:00:00Z', null), false);
  assert.equal(isNewSince('2026-12-23T09:00:00Z', Date.parse('2026-12-23T08:00:00Z')), true);
});

test('backup: rows as they are, summaries without anything about the uploader', () => {
  assert.deepEqual(backupRows('units', [{ id: 1, x: 2 }]), [{ id: 1, x: 2 }]);
  assert.deepEqual(backupRows('summaries', [{ id: 's', title: 't', uploader_name: 'n', is_mine: true, i_marked: true, uploader: 'u' }]), [{ id: 's', title: 't' }]);
  const b = JSON.parse(buildBackup({ units: [1, 2] }, new Date(0)));
  assert.deepEqual([b.counts, b.created_at], [{ units: 2 }, '1970-01-01T00:00:00.000Z']);
  assert.equal(backupName('2026-12-23'), 'pachmist-backup-2026-12-23.json');
  assert.ok(!BACKUP_TABLES.some((t) => /member|progress|practice|position|report/.test(t)));
});

test('payoffs of a 2x2 game: only when the figure says how to read them, and never for an exam question', () => {
  const g = (cells, caption, more = {}) => ({ rows: ['a', 'b'], cols: ['c', 'd'], cells, caption, ...more });
  const arms = [['3, 3', '1, 4'], ['4, 1', '2, 2']];
  assert.equal(payoffs(g(arms, 'בלי הסבר')), null);
  assert.equal(payoffs(g(arms, 'מספר גבוה טוב יותר', { exam: 1 })), null);
  const p = payoffs(g(arms, 'מספר גבוה טוב יותר'));
  assert.deepEqual([0, 1].map((w) => switchGain(p, 1, 1, w)), [-1, -1]); // stable
  assert.deepEqual([0, 1].map((w) => switchGain(p, 0, 0, w)), [1, 1]);
  const years = payoffs(g([['א: 1, ב: 1', 'א: 3, ב: 0*'], ['א: 0*, ב: 3', 'א: 2*, ב: 2*']], 'קטן יותר טוב יותר'));
  assert.equal(years.low, true);
  assert.equal(payoffs(g([['3*, 3', '1, 4'], ['4, 1', '2, 2']], 'מספר גבוה טוב יותר')), null); // stars that contradict the numbers
  assert.equal(payoffs(g([['5, 5', '1, X'], ['X, 1', '3, 3']], 'מספר גבוה טוב יותר')), null);
});

// ---- writes that wait for the server (lib/queue)

/** One device: its storage, its clock (`skew` ms off) and its queue, against a server that several devices share. */
function device(server, clock, { skew = 0, disk = new Map() } = {}) {
  const d = { net: 'on', shown: {}, sent: [], disk };
  const q = createQueue({
    read: () => JSON.parse(disk.get('q') || 'null'),
    write: (v) => (d.full ? false : (disk.set('q', JSON.stringify(v)), true)),
    changed: () => {},
    overtaken: (k, v) => (d.shown[k] = v),
    fetchServer: async () => {
      if (d.net === 'off') throw 'wait';
      return structuredClone(server);
    },
    send: async (rows) => {
      if (d.net === 'off') throw 'wait';
      if (rows.some((r) => r.key.startsWith('gone'))) throw 'refused';
      for (const r of rows) server[r.key] = { v: r.v, at: clock.now };
      d.sent.push(...rows.map((r) => `${r.key}=${r.v}`));
      if (d.net === 'lost') throw 'wait'; // it arrived, but the answer did not
    },
    failure: (e) => e,
    now: () => clock.now + skew,
  });
  q.open({});
  return Object.assign(d, { q });
}

test('queue: a change made without a connection survives a reload and is sent once', async () => {
  const server = {};
  const clock = { now: 1e9 };
  const a = device(server, clock);
  a.net = 'off';
  a.q.put([{ key: 'u1', v: 'learned' }]);
  a.q.put([{ key: 'u1', v: 'ready' }]);
  await a.q.flush();
  assert.deepEqual(server, {});
  const b = device(server, clock, { disk: a.disk }); // the page was opened again
  assert.equal(b.q.pending().u1.v, 'ready');
  await b.q.flush();
  await b.q.flush();
  assert.deepEqual(b.sent, ['u1=ready']);
  assert.deepEqual(b.q.pending(), {});
});

test('queue: an answer that was lost on the way does not send an old value again later', async () => {
  const server = {};
  const clock = { now: 1e9 };
  const a = device(server, clock);
  a.net = 'lost';
  a.q.put([{ key: 'u1', v: 'learned' }]);
  await a.q.flush();
  clock.now += OLD_AFTER + 1;
  a.net = 'on';
  await a.q.flush();
  assert.deepEqual(a.sent, ['u1=learned']);
  assert.deepEqual(a.q.pending(), {});
});

test('queue: two devices, the later change wins whichever reaches the server last', async () => {
  const server = { u1: { v: 'learned', at: 1 }, u2: { v: 'learned', at: 1 } };
  const clock = { now: 1e9 };
  const phone = device(server, clock);
  const laptop = device(server, clock);
  phone.q.merge(structuredClone(server), 0);
  laptop.q.merge(structuredClone(server), 0);
  phone.net = 'off';
  phone.q.put([{ key: 'u1', v: 'practiced' }, { key: 'u2', v: 'practiced' }]);
  clock.now += 3_600_000;
  laptop.q.put([{ key: 'u1', v: 'ready' }]);
  await laptop.q.flush();
  clock.now += 3_600_000;
  phone.net = 'on';
  await phone.q.flush();
  assert.equal(server.u1.v, 'ready'); // changed later on the laptop
  assert.equal(phone.shown.u1, 'ready');
  assert.equal(server.u2.v, 'practiced'); // nobody else touched it
});

test('queue: a slow clock does not lose the changes of its own device', async () => {
  const server = {};
  const clock = { now: 1e9 };
  const a = device(server, clock, { skew: -600_000 });
  a.q.put([{ key: 'u1', v: 'learned' }]);
  await a.q.flush();
  a.net = 'off';
  clock.now += 1000;
  a.q.put([{ key: 'u1', v: 'ready' }]);
  clock.now += OLD_AFTER + 1;
  a.net = 'on';
  await a.q.flush();
  assert.equal(server.u1.v, 'ready');
});

test('queue: one refused row does not hold back the others, two tabs share the list, a full storage still sends', async () => {
  const server = {};
  const clock = { now: 1e9 };
  const a = device(server, clock);
  a.q.put([{ key: 'gone-1', v: 'x' }, { key: 'u1', v: 'ready' }]);
  await a.q.flush();
  assert.deepEqual([server.u1.v, a.q.pending()], ['ready', {}]);
  // two tabs without a connection
  const t1 = device(server, clock);
  const t2 = device(server, clock, { disk: t1.disk });
  t1.net = t2.net = 'off';
  t1.q.put([{ key: 'u2', v: 'learned' }]);
  t2.q.put([{ key: 'u3', v: 'learned' }]);
  t1.net = 'on';
  await t1.q.flush();
  assert.deepEqual([server.u2.v, server.u3.v], ['learned', 'learned']);
  // no room in the storage
  const f = device(server, clock);
  f.full = true;
  f.net = 'off';
  f.q.put([{ key: 'u4', v: 'learned' }]);
  assert.equal(f.q.pending().u4.v, 'learned');
  f.net = 'on';
  await f.q.flush();
  assert.equal(server.u4.v, 'learned');
});

test('queue: a change made while the data is loading is not covered by the older answer', async () => {
  const server = { u1: { v: 'learned', at: 1 } };
  const clock = { now: 1e9 };
  const a = device(server, clock);
  const since = clock.now;
  const answer = structuredClone(server); // read before the change
  clock.now += 50;
  a.q.put([{ key: 'u1', v: 'ready' }]);
  await a.q.flush(); // already sent, nothing pending
  assert.equal(a.q.merge(answer, since).u1.v, 'ready');
  clock.now += 1000;
  assert.equal(a.q.merge({ u1: { v: 'practiced', at: clock.now } }, clock.now).u1.v, 'practiced'); // a later reading counts
});

test('queue: stored lists of the first version, and broken ones', () => {
  assert.deepEqual(parsePending({ u1: 'ready' }, 5), { u1: { v: 'ready', at: 5, base: null } });
  for (const bad of [null, 3, 'x', [], { u: 1 }, { u: { v: 1 } }]) assert.deepEqual(parsePending(bad, 5), {});
  assert.deepEqual(settle({ u: { v: 'a', at: 5, base: 'b' } }, { u: { v: 'b', at: 9 } }), { u: { v: 'a', at: 5, base: 'b' } });
});

test('errors: what waits, what is refused, and what an expired token looks like', async () => {
  const code = (e, status) => classify(e, status).code;
  assert.equal(code({ message: 'TypeError: Failed to fetch' }), 'network');
  assert.equal(code({ message: 'TypeError: Load failed' }), 'network');
  assert.equal(code({ message: 'AbortError: signal is aborted without reason' }), 'network');
  assert.equal(code({ message: 'JWT expired', code: 'PGRST303' }, 401), 'forbidden');
  assert.equal(code({ message: 'permission denied for table progress', code: '42501' }, 403), 'forbidden');
  assert.equal(code({ message: '<html>Bad gateway</html>' }, 502), 'server_error');
  assert.equal(code({ message: 'too many' }, 429), 'throttled');
  assert.deepEqual(classify({ code: '23503', message: 'violates foreign key' }, 409), { code: 'unknown', refused: true });
  assert.deepEqual(classify({ message: '?' }, 500), { code: 'server_error', refused: false });
  assert.equal(code({ message: 'mime type image/x is not supported', statusCode: '415' }), 'bad_type');
  assert.equal(code({ message: 'The object exceeded the maximum allowed size', statusCode: '413' }), 'too_large');
  const res = (status, body) => new Response(JSON.stringify(body), { status });
  assert.equal(await isExpiredAnswer(res(401, { code: 'PGRST303', message: 'JWT expired' }), 'https://x/rest/v1/units'), true);
  assert.equal(await isExpiredAnswer(res(401, { code: '42501', message: 'permission denied' }), 'https://x/rest/v1/units'), false);
  assert.equal(await isExpiredAnswer(res(400, { message: '"exp" claim timestamp check failed' }), 'https://x/storage/v1/object/sign/a/b'), true);
  assert.equal(patience('https://x/storage/v1/object/summaries/ir/a.pdf', 'POST'), 0);
  assert.ok(patience('https://x/storage/v1/object/sign/summaries/ir/a.pdf', 'POST') > 0);
});

test('exam: handed in once, the result does not change afterwards, a repeated id keeps its first question', () => {
  const l = lessonOf([mcq('a'), mcq('b')]);
  const qs = questionsOfLesson(l);
  const a = { ...newAttempt(qs, 10, 1, 1000), answers: { a: 0, b: 1 } };
  const done = { ...a, submittedAt: 5000 };
  assert.equal(saveOver(null, a), a);
  assert.equal(saveOver(a, done), done);
  assert.equal(saveOver(done, { ...a, answers: {} }), done); // the other tab still shows the exam
  assert.equal(saveOver(done, { ...a, submittedAt: 6000 }), done); // and hands it in again
  const graded = { ...done, grades: { a: 'right' } };
  assert.equal(saveOver(done, graded), graded);
  const again = newAttempt(qs, 10, 1, 9000);
  assert.equal(saveOver(done, again), again);
  assert.equal(saveOver(again, graded), again);
  // the wording of an option was corrected after the exam
  const l2 = questionsOfLesson(lessonOf([mcq('a', { options: ['אחרת', 'ב', 'ג'] })]));
  assert.equal(matchAttempt(done, l2, 2, true).attempt, done);
  assert.equal(byQid([{ qid: 'a', n: 1 }, { qid: 'a', n: 2 }]).get('a').n, 1);
});

test('days are counted in Israel, whatever the clock of the device says', () => {
  const d = (iso) => dayNumber(new Date(iso));
  assert.equal(d('2026-12-23T22:30:00Z') - d('2026-12-23T21:30:00Z'), 1); // 00:30 and 23:30 in Israel
  assert.equal(d('2026-07-01T21:05:00Z') - d('2026-07-01T20:55:00Z'), 1); // summer time
  assert.equal(d('2026-12-24T10:00:00Z'), Date.UTC(2026, 11, 24) / 864e5);
});

test('file types come from the extension, and invisible characters do not disturb a search', () => {
  assert.equal(mimeFor({ name: 'a.JPG', type: 'image/jpg' }), 'image/jpeg');
  assert.equal(mimeFor({ name: 'a.pdf', type: 'application/x-pdf' }), 'application/pdf');
  assert.equal(mimeFor({ name: 'a.docx', type: '' }), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  assert.equal(norm('\u200fקאנט\u200e \u202bתבונה\u202c'), 'קאנט תבונה');
});

// ---- what is put into a lesson
const sec = (id, n = null) => ({ id, type: 'section', n, title: id, body_md: '' });
const ask = (id, at, more = {}) => ({ id, type: 'mcq', qid: id, stem: id, options: ['א', 'ב'], answer: 0, sec: at, ...more });
const placed = (blocks, unit = 'ir-05') => [...shortChecks(blocks, unit)].map(([after, q]) => `${after}>${q.id}`);
test('short checks: after the sub-sections, at least two sections apart, none after the last section', () => {
  const body = [sec('s1', 1), sec('s1a'), sec('s2', 2), sec('s3', 3), { id: 'k3', type: 'key_point', text: 'x' }, sec('s4', 4), sec('s5', 5), sec('s6', 6)];
  assert.deepEqual(placed([...body, ask('q1', 's1a'), ask('q2', 's2'), ask('q3', 's3'), ask('q3b', 's3'), ask('q5', 's5'), ask('q6', 's6')]), ['s1a>q1', 'k3>q3', 's5>q5']);
  // a question that is explained in another lesson, that belongs to an exam or has no section is not a check
  assert.deepEqual(placed([...body, ask('a', 'ir-01.s1'), ask('b', 's2', { exam: 1, exam_n: 1 }), ask('c', null), ask('d', 's4', { answer: null })]), []);
  assert.deepEqual(placed([...body, { ...ask('p', 's1'), type: 'past_exam', kind: 'mcq' }]), []);
});
test('short checks: written questions only where a lesson has no choice questions, and never in revision units', () => {
  const body = [sec('s1', 1), sec('s2', 2), sec('s3', 3), sec('s4', 4)];
  const w = { id: 'w1', type: 'written', qid: 'w1', stem: 'w1', model_answer: 'x', sec: 's1' };
  assert.deepEqual(placed([...body, w]), ['s1>w1']);
  assert.deepEqual(placed([...body, w, ask('q3', 's3')]), ['s3>q3']);
  for (const u of ['ir-14', 'ir-15', 'ir-16', 'phil-12', 'phil-13']) assert.deepEqual(placed([...body, w], u), []);
});
test('contents: the parts after the last section, and where a question is explained', () => {
  const t = lessonTail([{ id: 'c0', type: 'concepts', rows: [] }, sec('s1', 1), sec('s1a'), { id: 'r', type: 'remember', items: ['x'] }, { id: 'c', type: 'concepts', rows: [] }, { id: 'i', type: 'text', body_md: '' }, ask('q', 's1'), ask('q2', 's1')]);
  assert.deepEqual(t.map((x) => [x.id, x.kind]), [['r', 'remember'], ['c', 'concepts'], ['i', 'questions']]);
  assert.deepEqual(lessonTail([ask('q', null), sec('s1', 1)]), []);
  assert.deepEqual([secTarget('ir-10.s9b', 'ir-01').unitId, secTarget('b-s1', 'ir-04').unitId], ['ir-10', 'ir-04']);
});

test('a round of a course: new questions, then mistakes, then the rest; each once', () => {
  const q = (qid, more = {}) => ({ qid, kind: 'choice', options: ['א', 'ב'], ...more });
  const qs = [q('r1'), q('w1'), q('n1'), q('u1', { ungraded: true }), q('n2'), q('n1'), q('p1')];
  const res = { r1: 'right', w1: 'wrong', p1: 'partial' };
  const ids = courseRound(qs, res).map((x) => x.qid);
  assert.deepEqual([ids.slice(0, 2).sort(), ids.slice(2, 4).sort(), ids.slice(4).sort()], [['n1', 'n2'], ['p1', 'w1'], ['r1', 'u1']]);
  assert.equal(courseRound(Array.from({ length: 40 }, (_, i) => q('x' + i)), {}).length, 15);
  assert.equal(freshIn(qs, res), 2);
});
test('the place in a round survives leaving, and questions that are gone', () => {
  const qs = ['a', 'b', 'c'].map((qid) => ({ qid, options: ['א', 'ב'] }));
  const r = { ...newRound(qs), at: 1, results: { a: 'right' }, shown: { pick: 1 } };
  const saved = JSON.parse(JSON.stringify(packRound(r, '')));
  assert.deepEqual(unpackRound(saved, '', qs), r);
  assert.equal(unpackRound(saved, 'other', qs), null);
  const less = unpackRound(saved, '', [qs[1], qs[2]]);
  assert.deepEqual([less.at, less.qs.length, less.shown], [0, 2, { pick: 1 }]);
  assert.equal(unpackRound(saved, '', [qs[0], qs[2]]).shown, null);
  assert.equal(unpackRound(saved, '', [qs[0]]), null);
  assert.equal(packRound(newRound(qs), ''), null);
  assert.equal(packRound({ ...r, at: 3 }, ''), null);
  for (const x of [null, 'x', {}, { v: 1, tag: '', qids: 'a' }]) assert.equal(unpackRound(x, '', qs), null);
});

test('review: what a lesson leaves for the days before the exam', () => {
  const d = digestOf([{ id: 'a', type: 'summary', text: 'תקציר' }, { id: 'k', type: 'key_point', text: 'נקודה', title: ' הכלל ' }, { id: 'r', type: 'remember', items: ['אחד', ' ', null, 'שניים'] }, { id: 'k2', type: 'key_point', text: '' }]);
  assert.deepEqual(d, { summary: 'תקציר', remember: ['אחד', 'שניים'], points: [{ title: 'הכלל', text: 'נקודה' }] });
  assert.equal(digestOf([{ id: 'a', type: 'summary', text: 'תקציר' }]), null);
  assert.equal(digestOf(null), null);
});

test('a mock exam without question numbers stays on its page and out of every practice', () => {
  const l = lessonOf([{ id: 'w1', type: 'written', qid: 'w1', stem: 's', model_answer: 'm', exam: 1 }, mcq('free')]);
  assert.deepEqual(questionsOfLesson(l).map((q) => q.qid), ['free']);
  assert.equal(mockExams(l).length, 0);
});

// ---- what to study today
const PC = (slug, examIn, ...left) => ({ slug, examIn, tasks: left.map((m, i) => ({ id: `${slug}-${i + 1}`, left: m })) });
const studied = (days) => days.flatMap((d) => d.items.filter((i) => i.k === 'study').map((i) => ({ ...i, n: d.n })));

test('plan: nothing is lost, units stay in order, new material ends before the day of review', () => {
  const cs = [PC('a', 10, 30, 45, 30), PC('b', 14, 60, 60, 25), PC('c', 16, 40, 120)];
  const { days, late } = buildPlan(cs, () => 60);
  assert.deepEqual(late, []);
  for (const c of cs) {
    const mine = studied(days).filter((i) => i.slug === c.slug);
    for (const t of c.tasks) assert.equal(mine.filter((i) => i.id === t.id).reduce((n, i) => n + i.m, 0), t.left);
    assert.deepEqual([...new Set(mine.map((i) => i.id))], c.tasks.map((t) => t.id));
    assert.ok(mine.every((i) => i.n < c.examIn - 1));
    assert.deepEqual(days.find((d) => d.n === c.examIn).items, [{ k: 'exam', slug: c.slug }]);
    assert.equal(days.find((d) => d.n === c.examIn - 1).items[0].k, 'review');
  }
  // the last piece may run over by less than ten minutes
  assert.ok(days.every((d) => d.items.reduce((n, i) => n + (i.m || 0), 0) < 70));
});

test('plan: a day opens with the nearest exam, and another course gets a part of it', () => {
  const { days } = buildPlan([PC('far', 30, 40, 40, 40), PC('near', 20, 30, 30, 30)], () => 90);
  assert.equal(days[0].items[0].slug, 'near');
  assert.ok(days[0].items.some((i) => i.slug === 'far'));
});

test('plan: days off stay empty, and too little time is reported with the time that is needed', () => {
  const cs = [PC('a', 6, 100, 100)];
  const off = (n) => n % 2 === 1;
  assert.ok(buildPlan(cs, (n) => (off(n) ? 0 : 60)).days.filter((d) => off(d.n) && d.n < 5).every((d) => !d.items.length));
  assert.deepEqual(buildPlan(cs, () => 20).late, ['a']);
  const need = minutesNeeded(cs, (_, m) => m);
  assert.equal(need, 40);
  assert.deepEqual(buildPlan(cs, () => need).late, []);
  assert.equal(minutesNeeded([PC('a', 1, 30)], (_, m) => m), null);
});

test('plan: a finished item leaves the plan, a part shortens it', () => {
  const cs = [PC('a', 9, 30, 90)];
  const [day] = buildPlan(cs, () => 60).days;
  const rest = afterItems(cs, day.items);
  assert.deepEqual(rest[0].tasks, [{ id: 'a-2', left: 60, begun: true }]);
  assert.equal(day.items[1].part, true);
  assert.equal(day.items[1].fin, false);
});

test('plan: settings of an unknown shape are not used', () => {
  assert.equal(parseSettings(null), null);
  assert.equal(parseSettings({ min: 'x' }), null);
  assert.deepEqual(parseSettings({ min: 45, off: [6, 9], skip: ['ir'] }), { min: 45, off: [6], skip: ['ir'], unit: 60 });
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(weekdayOf('2026-12-27'), 0);
});
