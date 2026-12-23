// Ways into the exams of a course: its mock exams, the quick exam and the flashcards.
import { cardsOfLesson } from '../lib/cards';
import { parseAttempt } from '../lib/examRun';
import { mockExams, quickExamPool } from '../lib/questions';
import { questionsWord } from '../lib/labels';
import { readMine, unitById } from '../state';
import type { Lesson } from '../types';
import { Link } from './basics';
import { Icon } from './icons';

/** "נענו 4 מתוך 25" when there is an attempt that was not handed in. */
function running(name: string): string | null {
  const a = parseAttempt(readMine(name));
  if (!a || a.submittedAt != null) return null;
  return `התחלתם ולא הגשתם, ${Object.keys(a.answers).length} מתוך ${a.qids.length} נענו`;
}

export function MockLinks({ lesson, titles }: { lesson: Lesson; titles?: boolean }) {
  return (
    <>
      {mockExams(lesson).map(({ n, questions }) => (
        <Link to={`/exam/${lesson.unit_id}/${n}`} class="cta cta-exam" key={n}>
          <Icon name="clock" />
          <span>
            <strong>
              מבחן לדוגמה {n}
              {titles && unitById.value[lesson.unit_id] ? `, יחידה ${unitById.value[lesson.unit_id].n}` : ''}
            </strong>
            <small>{running(`exam.mock.${lesson.unit_id}.${n}`) || `${questionsWord(questions.length)}, שעתיים, בלי תשובות עד ההגשה`}</small>
          </span>
          <Icon name="forward" />
        </Link>
      ))}
    </>
  );
}

export function ExamLinks({ slug, lessons }: { slug: string; lessons: Lesson[] }) {
  const open = lessons.filter((l) => l.published);
  const pool = quickExamPool(open).length;
  return (
    <>
      {open.map((l) => (
        <MockLinks lesson={l} titles={open.filter((x) => mockExams(x).length).length > 1} />
      ))}
      {pool > 0 && (
        <Link to={`/c/${slug}/exam`} class="cta cta-quiet">
          <Icon name="target" />
          <span>
            <strong>מבחן מהיר</strong>
            <small>{running(`exam.quick.${slug}`) || (pool > 10 ? '10 או 25 שאלות אקראיות, עם שעון או בלי' : 'שאלות אקראיות מהקורס, עם שעון או בלי')}</small>
          </span>
          <Icon name="forward" />
        </Link>
      )}
    </>
  );
}

export function CardsLink({ slug, lessons }: { slug: string; lessons: Lesson[] }) {
  const n = lessons.filter((l) => l.published).reduce((s, l) => s + cardsOfLesson(l).length, 0);
  if (!n) return null;
  return (
    <Link to={`/c/${slug}/cards`} class="cta cta-quiet">
      <Icon name="cards" />
      <span>
        <strong>כרטיסיות</strong>
        <small>{n === 1 ? 'מושג אחד' : `${n} מושגים והגדרות`} מהשיעורים</small>
      </span>
      <Icon name="forward" />
    </Link>
  );
}
