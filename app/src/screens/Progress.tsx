import { useState } from 'preact/hooks';
import { STATUS_LABEL, STATUS_ORDER } from '../copy';
import { courseCounts, courses, lessonIndex, pendingProgress, setStatus, statusOf, units, unitsByCourse } from '../state';
import type { ProgressStatus } from '../types';
import { Chips, Empty, L, Link } from '../ui/basics';
import { Ring } from '../ui/Ring';
import { Page } from '../ui/Shell';

export function Progress() {
  const [filter, setFilter] = useState<ProgressStatus | null>(null);
  const totals = STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s], count: units.value.filter((u) => statusOf(u.id) === s).length }));
  const waiting = Object.keys(pendingProgress.value).length;
  const anyShown = units.value.some((u) => !filter || statusOf(u.id) === filter);

  return (
    <Page title="המעקב שלי">
      <p class="muted">המעקב גלוי רק לך. נגיעה בעיגול קובעת את הסטטוס.</p>
      <Chips label="סינון לפי סטטוס" value={filter} onChange={setFilter} options={totals} allowNone />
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
        return (
          <section class="prog-course" style={{ '--accent': `var(--c-${c.slug})` }} aria-labelledby={'pc-' + c.slug}>
            <div class="prog-head">
              <h2 id={'pc-' + c.slug}>
                <Link to={`/c/${c.slug}`}>{c.title}</Link>
              </h2>
              <p class="prog-counts">
                {n.ready} מוכנות · {n.practiced} תרגלתי · {n.learned} למדתי · {n.not_started} לא התחלתי
              </p>
            </div>
            <ul class="prog-list">
              {list.map((u) => {
                const st = statusOf(u.id);
                return (
                  <li class="prog-row">
                    <span class="prog-title">
                      <span class="unit-n">
                        <L>{u.n}</L>
                      </span>
                      {lessonIndex.value[u.id] ? <Link to={`/c/${c.slug}/u/${u.id}`}>{u.title}</Link> : <span>{u.title}</span>}
                    </span>
                    <span class="prog-set" role="radiogroup" aria-label={`הסטטוס של ${u.title}`}>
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
          </section>
        );
      })}
      <div class="legend" aria-hidden="true">
        {STATUS_ORDER.map((s) => (
          <span>
            <Ring status={s} size={16} /> {STATUS_LABEL[s]}
          </span>
        ))}
      </div>
    </Page>
  );
}
