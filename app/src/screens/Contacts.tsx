import { api } from '../api';
import { ERROR_TEXT } from '../copy';
import { useLoad } from '../lib/hooks';
import { courses } from '../state';
import type { Contact } from '../types';
import { Empty, ErrorBox, L, Loading } from '../ui/basics';
import { Page } from '../ui/Shell';

/** "6086*" is dialled with the star first. */
const dial = (phone: string) => 'tel:' + (phone.endsWith('*') ? '*' : '') + phone.replace(/\D/g, '');

function Row({ c }: { c: Contact }) {
  return (
    <li class="contact">
      <div class="contact-who">
        <strong>{c.name}</strong>
        {c.role && <span class="contact-role">{c.role}</span>}
        {c.note && (
          <span class="contact-note">
            <L>{c.note}</L>
          </span>
        )}
      </div>
      <div class="contact-ways">
        {c.email && (
          <a href={'mailto:' + c.email} aria-label={`מייל אל ${c.name}: ${c.email}`}>
            <bdi dir="ltr">{c.email}</bdi>
          </a>
        )}
        {c.phone && (
          <a href={dial(c.phone)} aria-label={`חיוג אל ${c.name}: ${c.phone}`}>
            <bdi dir="ltr">{c.phone}</bdi>
          </a>
        )}
      </div>
    </li>
  );
}

/** Lecturers by course, then the offices of the college. */
export function Contacts() {
  const { data, error, loading, reload } = useLoad(() => api.listContacts(), []);
  const groups = courses.value.map((c) => ({ c, rows: (data || []).filter((x) => x.course_slug === c.slug) })).filter((g) => g.rows.length);
  const college = (data || []).filter((x) => !x.course_slug);
  return (
    <Page title="פרטים">
      {loading && !data && <Loading />}
      {error && !data && <ErrorBox text={ERROR_TEXT[error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={reload} />}
      {data && !data.length && <Empty icon="phone" title="עוד אין פרטי קשר" />}
      {data && data.length > 0 && <p class="muted">לחיצה על מייל פותחת הודעה חדשה, ולחיצה על מספר מחייגת.</p>}
      {groups.length > 0 && (
        <section aria-labelledby="ct-staff">
          <h2 class="h-sec" id="ct-staff">
            מרצים ומתרגלים
          </h2>
          {groups.map(({ c, rows }) => (
            <div class="contact-course" style={{ '--accent': `var(--c-${c.slug})` }} key={c.slug}>
              <h3>{c.title}</h3>
              <ul class="contacts">
                {rows.map((x) => (
                  <Row c={x} key={x.id} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      {college.length > 0 && (
        <section aria-labelledby="ct-college">
          <h2 class="h-sec" id="ct-college">
            המכללה
          </h2>
          <ul class="contacts">
            {college.map((x) => (
              <Row c={x} key={x.id} />
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
