import { useState } from 'preact/hooks';
import { tallyOf, useBank, type Tally } from '../lib/bank';
import { STATUS_LABEL, STATUS_ORDER } from '../copy';
import { courseCounts, courses, lessonIndex, pendingProgress, practice, setStatus, statusOf, units, unitsByCourse } from '../state';
import type { ProgressStatus } from '../types';
import { Chips, Empty, L, Link } from '../ui/basics';
import { Ring } from '../ui/Ring';
import { Page } from '../ui/Shell';
import { radioKeys } from '../ui/radio';

const tallyText = (t: Tally) => `תרגול: ${t.right} מתוך ${t.total} נכונות`;

export function Progress() {
  const [filter, setFilter] = useState<ProgressStatus | null>(null);
  const totals = STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s], count: units.value.filter((u) => statusOf(u.id) === s).length, icon: <Ring status={s} size={18} /> }));
  const waiting = Object.keys(pendingProgress.value).length;
  // nothing is read for someone who did not practise yet
  const bank = useBank(Object.keys(practice.value).length ? courses.value.map((c) => c.slug) : []);
  const anyShown = units.value.some((u) => !filter || statusOf(u.id) === filter);

  return (
    <Page title="המעקב שלי">
      <p class="muted">המעקב גלוי רק לכם. נגיעה בעיגול ליד יחידה קובעת את הסטטוס שלה.</p>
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
                {STATUS_ORDER.filter((s) => n[s])
                  .reverse()
                  .map((s) => `${STATUS_LABEL[s]}: ${n[s]}`)
                  .join(' · ')}
              </p>
            </div>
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
          </section>
        );
      })}
    </Page>
  );
}
