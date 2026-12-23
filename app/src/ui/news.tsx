// The rows of "מה חדש", on the home page and on /news.
import { useState } from 'preact/hooks';
import { COURSE_NICK } from '../copy';
import { TZ } from '../config';
import { ago } from '../lib/dates';
import { isNewSince, mergeNews, nextVisit, type NewsItem, type Visit } from '../lib/news';
import { announcements, courseBySlug, lessonIndex, readMine, recentFixes, unitById, writeMine } from '../state';
import { shortTitle } from '../lib/labels';
import { Link, T } from './basics';
import { Icon, type IconName } from './icons';

const dayFmt = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ });

export const allNews = (): NewsItem[] =>
  mergeNews({ announcements: announcements.value, lessons: Object.values(lessonIndex.value), changelog: recentFixes.value, units: unitById.value, now: Date.now(), dayOf: (ts) => dayFmt.format(new Date(ts)) });

/** When the visit before this one ended. Asking counts as a visit. */
export function useLastVisit(): number | null {
  const [since] = useState(() => {
    const v = nextVisit(readMine('news.visit') as Visit | null, Date.now());
    writeMine('news.visit', v);
    return v.since;
  });
  return since;
}

const courseName = (slug: string) => COURSE_NICK[slug] || shortTitle(courseBySlug.value[slug]?.title || '');
const ICON: Record<NewsItem['kind'], IconName> = { announcement: 'megaphone', lesson: 'book', lessons: 'book', fix: 'edit' };

export function NewsList({ items, since }: { items: NewsItem[]; since: number | null }) {
  return (
    <ul class="ruled newslist">
      {items.map((i) => {
        const fresh = isNewSince(i.at, since);
        const main = (
          <>
            <Icon name={ICON[i.kind]} />
            <span class="rowlink-main">
              <span class="rowlink-title">
                {fresh && <span class="badge badge-new">חדש</span>} <T>{titleOf(i)}</T>
              </span>
              {(i.kind === 'announcement' ? i.body : i.kind === 'fix' && i.count === 1 && i.note) && (
                <span class="news-body">
                  <T>{i.kind === 'announcement' ? i.body : i.kind === 'fix' ? i.note : ''}</T>
                </span>
              )}
              <span class="rowlink-sub">
                {i.kind !== 'announcement' && i.kind !== 'lessons' && `${courseBySlug.value[i.course]?.title} · `}
                {ago(i.at)}
              </span>
            </span>
          </>
        );
        return (
          <li key={i.key}>
            {i.kind === 'announcement' ? (
              <div class="rowlink is-text">{main}</div>
            ) : (
              <Link to={linkOf(i)} class="rowlink" style={{ '--accent': `var(--c-${i.course})` }}>
                {main}
                <Icon name="forward" />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
function titleOf(i: NewsItem): string {
  switch (i.kind) {
    case 'announcement':
      return i.title;
    case 'lesson':
      return `שיעור חדש: ${unitById.value[i.unitId]?.title}`;
    case 'lessons':
      return `${i.count} שיעורים חדשים ב${courseName(i.course)}`;
    case 'fix':
      return `${i.count === 1 ? 'תיקון' : `${i.count} תיקונים`} בשיעור: ${unitById.value[i.unitId]?.title}`;
  }
}
const linkOf = (i: Exclude<NewsItem, { kind: 'announcement' }>) => (i.kind === 'lessons' ? `/c/${i.course}` : `/c/${i.course}/u/${i.unitId}${i.kind === 'fix' && i.count === 1 && i.blockId ? '#' + i.blockId : ''}`);
