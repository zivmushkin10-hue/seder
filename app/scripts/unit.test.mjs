// Table-driven checks of the pure helpers. Run with `npm test`
// (node --experimental-strip-types loads the TypeScript sources directly).
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitBidi } from '../src/lib/bidi.ts';
import { guessCategory, guessCourse } from '../src/lib/files.ts';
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
  niceTicks,
  smoothPath,
  wrapLines,
  ysWithin,
} from '../src/lib/figures.ts';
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
