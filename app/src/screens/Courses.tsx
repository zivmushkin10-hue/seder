import { fmtDate, inDays } from '../lib/dates';
import { examRows } from '../lib/exams';
import { courses, hideCountdown } from '../state';
import { L, Link } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Page, SearchButton } from '../ui/Shell';
import { ReadyStrip } from './Home';

export function Courses() {
  const exams = Object.fromEntries(examRows('exam_a').map((r) => [r.course.slug, r]));
  const hide = hideCountdown.s.value === '1';
  return (
    <Page title="קורסים" actions={<SearchButton />}>
      <ul class="courselist">
        {courses.value.map((c) => {
          const ex = exams[c.slug];
          return (
            <li>
              <Link to={`/c/${c.slug}`} class="course" style={{ '--accent': `var(--c-${c.slug})` }}>
                <span class="course-bar" aria-hidden="true" />
                <span class="course-main">
                  <span class="course-title">{c.title}</span>
                  {ex && (
                    <span class="course-exam">
                      מבחן <L>{fmtDate(ex.date)}</L>
                      {!hide && ex.days >= 0 && <> · {inDays(ex.days)}</>}
                    </span>
                  )}
                  <ReadyStrip slug={c.slug} />
                </span>
                <Icon name="forward" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
