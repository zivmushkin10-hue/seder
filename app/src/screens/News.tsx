import { Empty } from '../ui/basics';
import { allNews, NewsList, useLastVisit } from '../ui/news';
import { Page } from '../ui/Shell';

export function News() {
  const since = useLastVisit();
  const items = allNews();
  return (
    <Page title="מה חדש" back="/">
      {items.length ? (
        <>
          <NewsList items={items} since={since} />
          <p class="fine page-foot">הודעות, שיעורים שפורסמו ותיקונים מ-30 הימים האחרונים.</p>
        </>
      ) : (
        <Empty icon="megaphone" title="עוד אין עדכונים" />
      )}
    </Page>
  );
}
