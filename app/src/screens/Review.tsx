// The days before an exam: the summary, the "to remember" items and the key points of every lesson of a course.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { flushSync } from 'preact/compat';
import { BOX_LABEL, ERROR_TEXT, REVIEW_TEXT, STATUS_LABEL } from '../copy';
import { fmtDate, inDays } from '../lib/dates';
import { nextExamOf } from '../lib/exams';
import { useLoad } from '../lib/hooks';
import { lineName } from '../lib/labels';
import { digestOf, type Digest } from '../lib/lessonPlan';
import { fetchLessons } from '../lib/lessons';
import { questionsOfLesson } from '../lib/questions';
import { courseBySlug, hideCountdown, statusOf, unitsByCourse } from '../state';
import type { Unit } from '../types';
import { Empty, ErrorBox, L, Link, Loading } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Md, MdInline } from '../ui/Md';
import { Ring } from '../ui/Ring';
import { Page } from '../ui/Shell';

interface Item {
  u: Unit;
  d: Digest;
  practice: boolean;
}

export function Review({ slug }: { slug: string }) {
  const course = courseBySlug.value[slug];
  const list = (unitsByCourse.value[slug] || []).filter((u) => u.kind !== 'mock');
  const { data, error, loading, reload } = useLoad(() => fetchLessons(list.map((u) => u.id)), [slug]);
  const items = useMemo(
    () =>
      list.flatMap((u): Item[] => {
        const l = data?.find((x) => x.unit_id === u.id && x.published);
        const d = l && digestOf(l.blocks);
        return d ? [{ u, d, practice: questionsOfLesson(l).length > 0 }] : [];
      }),
    [data],
  );
  const [open, setOpen] = useState<Set<string>>(new Set());
  const all = items.length > 0 && open.size === items.length;
  const openAll = () => setOpen(new Set(items.map((x) => x.u.id)));
  const flip = (id: string, on: boolean) => {
    if (open.has(id) === on) return;
    const next = new Set(open);
    if (on) next.add(id);
    else next.delete(id);
    setOpen(next);
  };
  // on paper everything is open, however the printing was started
  useEffect(() => {
    const before = () => flushSync(openAll);
    window.addEventListener('beforeprint', before);
    return () => window.removeEventListener('beforeprint', before);
  }, [items]);
  const exam = nextExamOf(slug);

  return (
    <Page title={`${REVIEW_TEXT.title}: ${lineName(course)}`} back={`/c/${slug}`} inner accent={`var(--c-${slug})`}>
      {loading && !data && <Loading label="אוסף את השיעורים…" />}
      {error && !data && <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />}
      {data && !items.length && (
        <Empty icon="checklist" title={REVIEW_TEXT.empty} action={<Link to={`/c/${slug}`} class="btn">לעמוד הקורס</Link>}>
          {REVIEW_TEXT.emptyHelp}
        </Empty>
      )}
      {items.length > 0 && (
        <div class="review">
          {exam && (
            <p class="review-when">
              המבחן ב-<L>{fmtDate(exam.date)}</L>
              {hideCountdown.s.value !== '1' && `, ${inDays(exam.days)}`}
            </p>
          )}
          <p class="muted">{REVIEW_TEXT.intro}</p>
          <div class="form-actions review-tools">
            <button class="btn" onClick={() => (all ? setOpen(new Set()) : openAll())}>
              {all ? 'לסגור הכול' : 'לפתוח הכול'}
            </button>
            <button
              class="btn btn-quiet"
              onClick={() => {
                flushSync(openAll);
                window.print();
              }}
            >
              הדפסה
            </button>
          </div>
          <ul class="ruled">
            {items.map(({ u, d, practice }) => {
              const st = statusOf(u.id);
              return (
                <li key={u.id}>
                  <details class="review-unit" open={open.has(u.id)} onToggle={(e) => flip(u.id, (e.currentTarget as HTMLDetailsElement).open)}>
                    <summary>
                      <span class="unit-n">
                        <L>{u.n}</L>
                      </span>
                      <h2>{u.title}</h2>
                      <span class="review-status" title={STATUS_LABEL[st]}>
                        <Ring status={st} size={22} />
                        <span class="sr-only">{STATUS_LABEL[st]}</span>
                      </span>
                      <Icon name="down" size={18} />
                    </summary>
                    {/* the text is built when a lesson is opened, not all of it at once */}
                    {open.has(u.id) && (
                      <div class="review-body">
                        {d.summary && (
                          <p class="review-sum">
                            <MdInline src={d.summary} />
                          </p>
                        )}
                        {d.remember.length > 0 && (
                          <section>
                            <h3 class="h-cat">{BOX_LABEL.remember}</h3>
                            <ul class="review-list">
                              {d.remember.map((x) => (
                                <li>
                                  <MdInline src={x} />
                                </li>
                              ))}
                            </ul>
                          </section>
                        )}
                        {d.points.length > 0 && (
                          <section>
                            <h3 class="h-cat">{d.points.length === 1 ? BOX_LABEL.key_point : 'נקודות מפתח'}</h3>
                            <ul class="review-list">
                              {d.points.map((x) => (
                                <li>
                                  {x.title && <strong>{x.title}</strong>}
                                  <Md src={x.text} />
                                </li>
                              ))}
                            </ul>
                          </section>
                        )}
                        <p class="review-go">
                          <Link to={`/c/${slug}/u/${u.id}`} class="more">
                            לשיעור
                          </Link>
                          {practice && (
                            <Link to={`/c/${slug}/u/${u.id}/practice`} class="more">
                              לתרגל את היחידה
                            </Link>
                          )}
                        </p>
                      </div>
                    )}
                  </details>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Page>
  );
}
