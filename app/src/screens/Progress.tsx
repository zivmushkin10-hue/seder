import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { tallyOf, useBank, type Tally } from '../lib/bank';
import { STATUS_LABEL, STATUS_ORDER } from '../copy';
import { courseCounts, courses, lessonIndex, pendingProgress, practice, setStatus, statusOf, units, unitsByCourse } from '../state';
import type { ProgressStatus } from '../types';
import { Chips, Empty, L, Link } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Page } from '../ui/Shell';
import { radioKeys } from '../ui/radio';

const tallyText = (t: Tally) => `תרגול: ${t.right} מתוך ${t.total} נכונות`;

/** The courses that are open. Kept while the site is open, so that coming back from a lesson finds the list as it was. */
const opened = signal<string[]>([]);

export function Progress() {
  const [filter, setFilter] = useState<ProgressStatus | null>(null);
  const totals = STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s], count: units.value.filter((u) => statusOf(u.id) === s).length, icon: <Ring status={s} size={18} /> }));
  const waiting = Object.keys(pendingProgress.value).length;
  // nothing is read for someone who did not practise yet
  const bank = useBank(Object.keys(practice.value).length ? courses.value.map((c) => c.slug) : []);
  // choosing a status opens what it finds; a course can still be closed by hand
  const [shut, setShut] = useState<string[]>([]);
  const pick = (v: ProgressStatus | null) => (setFilter(v), setShut([]));
  const isOpen = (slug: string) => (filter ? !shut.includes(slug) : opened.value.includes(slug));
  const flip = (list: string[], slug: string) => (list.includes(slug) ? list.filter((x) => x !== slug) : [...list, slug]);
  const toggle = (slug: string) => (filter ? setShut(flip(shut, slug)) : (opened.value = flip(opened.value, slug)));
  const anyShown = units.value.some((u) => !filter || statusOf(u.id) === filter);

  return (
    <Page title="המעקב שלי">
      <p class="muted">המעקב גלוי רק לכם. לחיצה על קורס פותחת את הנושאים שלו, ונגיעה בעיגול קובעת את הסטטוס.</p>
      <Chips label="סינון לפי סטטוס" value={filter} onChange={pick} options={totals} allowNone />
      {waiting > 0 && (
        <p class="note" role="status">
          {waiting === 1 ? 'שינוי אחד נשמר' : `${waiting} שינויים נשמרו`} במכשיר ויסונכרנו כשיהיה חיבור.
        </p>
      )}
      {!anyShown && <Empty icon="track" title={`אין יחידות בסטטוס "${filter ? STATUS_LABEL[filter] : ''}"`} />}
      {courses.value.map((c) => {
        const list = (unitsByCourse.value[c.slug] || []).filter((u) => !filter || statusOf(u.id) === filter);
        if (!list.length) return null;
        const n = courseCounts(c.slug);
        const open = isOpen(c.slug);
        const started = n.total - n.not_started;
        return (
          <section class={'prog-course' + (open ? ' is-open' : '')} style={{ '--accent': `var(--c-${c.slug})` }} aria-labelledby={'pc-' + c.slug} key={c.slug}>
            <h2 class="prog-h">
              <button type="button" class="prog-head" aria-expanded={open} aria-controls={'pl-' + c.slug} onClick={() => toggle(c.slug)}>
                <span class="prog-dot" aria-hidden="true" />
                <span class="prog-main">
                  <span class="prog-course-name" id={'pc-' + c.slug}>
                    {c.title}
                  </span>
                  <span class="prog-counts">{filter ? `${STATUS_LABEL[filter]}: ${list.length}` : started ? `${started} מתוך ${n.total} נושאים נלמדו` : `${n.total} נושאים, עוד לא התחלתם`}</span>
                  <span class="prog-bar" aria-hidden="true">
                    <span style={{ inlineSize: `${(started / n.total) * 100}%` }} />
                  </span>
                </span>
                <Icon name="down" />
              </button>
            </h2>
            {open && (
              <div class="prog-panel" id={'pl-' + c.slug}>
            <ul class="prog-list">
              {list.map((u) => {
                const st = statusOf(u.id);
                const t = tallyOf(bank, u.id);
                return (
                  <li class="prog-row">
                    <span class="prog-title">
                      <span class="unit-n">
                        <L>{u.n}</L>
                      </span>
                      <span class="prog-name">
                        {lessonIndex.value[u.id] ? <Link to={`/c/${c.slug}/u/${u.id}`}>{u.title}</Link> : <span>{u.title}</span>}
                        {t && (
                          <Link to={`/c/${c.slug}/u/${u.id}/practice`} class={'prog-tally' + (t.right === t.total ? ' is-right' : '')} aria-label={`תרגול של ${u.title}: ${tallyText(t)}`}>
                            {tallyText(t)}
                          </Link>
                        )}
                      </span>
                    </span>
                    <span class="prog-set" role="radiogroup" aria-label={`הסטטוס של ${u.title}`} onKeyDown={radioKeys}>
                      {STATUS_ORDER.map((s) => (
                        <button role="radio" aria-checked={st === s} aria-label={STATUS_LABEL[s]} title={STATUS_LABEL[s]} class={'prog-btn' + (st === s ? ' is-on' : '')} onClick={() => st !== s && setStatus(u.id, s)}>
                          <Ring status={s} size={22} />
                        </button>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
                <Link to={`/c/${c.slug}`} class="more">
                  לעמוד הקורס
                </Link>
              </div>
            )}
          </section>
        );
      })}
    </Page>
  );
}
