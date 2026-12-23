import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { ERROR_TEXT, SEARCH_GROUP_LABEL, SEARCH_TEXT } from '../copy';
import { loc, navigate } from '../lib/router';
import { addRecent, groupHits, MIN_LETTERS, toHits, type GroupId, type Hit } from '../lib/search';
import { letterCount, norm, queryWords, visible } from '../lib/text';
import { courseBySlug, courses, lessonIndex, online, readMine, session, unitById, writeMine } from '../state';
import { ApiError, type SearchRow } from '../types';
import { Chips, Empty, ErrorBox, Link, Loading } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Marked } from '../ui/Marked';
import { Page } from '../ui/Shell';
import { shortTitle } from '../lib/labels';

const DEBOUNCE = 300;
/** A group shows this many rows until the student asks for the rest. */
const FOLD_AT = 5;
/** Answers of this visit, so coming back from a result shows the list at once. */
const answers = new Map<string, SearchRow[]>();

const readRecent = () => {
  const v = readMine('search.recent');
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
};

export function Search() {
  const q = visible(loc.value.query.get('q') || '').trim();
  const course = loc.value.query.get('c');
  const key = norm(q);
  const mine = `${session.value?.userId}|${key}`; // the memory of the page outlives a sign-out
  const enough = letterCount(q) >= MIN_LETTERS;
  const [text, setText] = useState(q);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [state, setState] = useState<{ key: string; rows: SearchRow[] | null; error: string | null }>(() => ({ key, rows: answers.get(mine) || null, error: null }));
  const [tick, setTick] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const isOn = online.value;

  const go = (next: string, c: string | null = null) => {
    clearTimeout(timer.current);
    const p = new URLSearchParams();
    if (next.trim()) p.set('q', next.trim());
    if (c) p.set('c', c);
    const s = p.toString();
    navigate('/search' + (s ? '?' + s : ''), { replace: true, keepScroll: true });
  };
  const type = (v: string) => {
    setText(v);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => go(v), DEBOUNCE);
  };
  const remember = (v: string) => {
    const next = addRecent(readRecent(), v);
    setRecent(next);
    writeMine('search.recent', next);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // the address can change under the page (browser back, a recent search): the box follows it
  useEffect(() => {
    if (document.activeElement !== input.current || !text) setText(q);
  }, [q]);
  // the app moves the focus to the page when a screen opens; the search box takes it from there
  useEffect(() => {
    if (q) return;
    const t = setTimeout(() => input.current?.focus({ preventScroll: true }), 30);
    return () => clearTimeout(t);
  }, []);

  // One request per query. An answer that arrives after the query changed is dropped.
  useEffect(() => {
    if (!enough) return setState({ key, rows: null, error: null });
    const known = answers.get(mine);
    if (known) return setState({ key, rows: known, error: null });
    if (!isOn) return setState({ key, rows: null, error: 'offline' });
    let live = true;
    setState((s) => ({ ...s, error: null }));
    api.search(q).then(
      (rows) => {
        if (answers.size > 30) answers.clear();
        answers.set(mine, rows);
        if (live) setState({ key, rows, error: null });
      },
      (e) => live && setState({ key, rows: null, error: e instanceof ApiError ? e.code : 'unknown' }),
    );
    return () => {
      live = false;
    };
  }, [key, isOn, tick]);

  const waiting = enough && state.key !== key && !state.error;
  const hits = useMemo(() => (state.rows ? toHits(state.rows, state.key) : []), [state]);
  const words = useMemo(() => queryWords(state.key), [state.key]);
  const inCourse = course && hits.some((h) => h.course === course) ? course : null;
  const groups = groupHits(hits, inCourse);
  const chips = courses.value.map((c) => ({ value: c.slug, label: shortTitle(c.title), count: hits.filter((h) => h.course === c.slug).length })).filter((c) => c.count);

  return (
    <Page title="חיפוש" back="/">
      <form
        class="searchbox"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(text, course);
          if (letterCount(text) >= MIN_LETTERS) remember(text);
          input.current?.blur();
        }}
      >
        <Icon name="search" />
        <input
          ref={input}
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          autocorrect="off"
          spellcheck={false}
          maxLength={80}
          aria-label="חיפוש באתר"
          placeholder={SEARCH_TEXT.placeholder}
          value={text}
          onInput={(e) => type((e.target as HTMLInputElement).value)}
        />
        {text && (
          <button
            type="button"
            class="iconbtn"
            aria-label="ניקוי החיפוש"
            onClick={() => {
              setText('');
              go('');
              input.current?.focus();
            }}
          >
            <Icon name="x" size={18} />
          </button>
        )}
      </form>

      <p class="sr-only" role="status">
        {waiting ? 'מחפש…' : enough && state.rows ? (hits.length ? `${hits.length} תוצאות` : 'אין תוצאות') : ''}
      </p>

      {!enough && (
        <>
          {q && <p class="muted search-hint">{SEARCH_TEXT.short}</p>}
          {recent.length > 0 && (
            <section aria-labelledby="sr-h">
              <div class="h-row">
                <h2 class="h-sec" id="sr-h">
                  חיפושים אחרונים
                </h2>
                <button
                  class="linkbtn"
                  onClick={() => {
                    setRecent([]);
                    writeMine('search.recent', null);
                    input.current?.focus();
                  }}
                >
                  ניקוי
                </button>
              </div>
              <ul class="ruled">
                {recent.map((r) => (
                  <li>
                    <button
                      class="rowlink rowbtn"
                      onClick={() => {
                        setText(r);
                        go(r);
                      }}
                    >
                      <Icon name="clock" size={18} />
                      <span class="rowlink-main">{r}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!q && <p class="fine search-hint">{SEARCH_TEXT.intro}</p>}
        </>
      )}

      {enough && state.error === 'offline' && (
        <Empty icon="offline" title={SEARCH_TEXT.offline}>
          {SEARCH_TEXT.offlineHelp}
        </Empty>
      )}
      {enough && state.error && state.error !== 'offline' && <ErrorBox text={ERROR_TEXT[state.error as keyof typeof ERROR_TEXT] || ERROR_TEXT.unknown} onRetry={() => setTick(tick + 1)} />}
      {enough && !state.rows && !state.error && <Loading label="מחפש…" />}

      {enough && state.rows && (
        <div class={'results' + (waiting ? ' is-waiting' : '')} aria-busy={waiting}>
          {hits.length === 0 && !waiting && (
            <NoHits q={q} key={state.key} onWord={(w) => (setText(w), go(w))} />
          )}
          {chips.length > 1 && <Chips label="סינון לפי קורס" value={inCourse} onChange={(c) => go(q, c)} allowNone options={chips} />}
          {groups.map((g) => (
            <Group key={state.key + g.id + inCourse} id={g.id} hits={g.hits} words={words} onOpen={() => remember(q)} />
          ))}
        </div>
      )}
    </Page>
  );
}

/** Nothing has all the words together: what each word gives alone, at once. */
const WORDS = 3;
const SHOWN = 3;
function NoHits({ q, onWord }: { q: string; onWord: (w: string) => void }) {
  const words = useMemo(() => {
    const all = queryWords(q).filter((w) => letterCount(w) >= MIN_LETTERS);
    return all.length > 1 ? all.slice(0, WORDS) : [];
  }, [q]);
  const [found, setFound] = useState<{ word: string; hits: Hit[] }[]>([]);
  useEffect(() => {
    let live = true;
    void Promise.all(
      words.map(async (word) => {
        const mine = `${session.peek()?.userId}|${word}`;
        const rows = answers.get(mine) || (await api.search(word).catch(() => null));
        if (rows) answers.set(mine, rows);
        return { word, hits: rows ? toHits(rows, word) : [] };
      }),
    ).then((r) => live && setFound(r.filter((x) => x.hits.length)));
    return () => {
      live = false;
    };
  }, [words]);
  return (
    <>
      <Empty icon="search" title={`${SEARCH_TEXT.none} "${q}"`}>
        {found.length ? SEARCH_TEXT.apart : SEARCH_TEXT.noneHelp}
      </Empty>
      {found.map(({ word, hits }) => (
        <section class="resgroup" aria-label={`תוצאות עבור ${word}`}>
          <h2 class="h-sec">
            {word} <span class="blk-count">{hits.length}</span>
          </h2>
          <ul class="ruled">
            {hits.slice(0, SHOWN).map((h) => (
              <li key={h.key}>
                <Result h={h} words={[word]} />
              </li>
            ))}
          </ul>
          {hits.length > SHOWN && (
            <button class="btn btn-quiet" onClick={() => onWord(word)}>
              <Icon name="down" size={18} /> הצגת כל {hits.length} התוצאות
            </button>
          )}
        </section>
      ))}
    </>
  );
}

function Group({ id, hits, words, onOpen }: { id: GroupId; hits: Hit[]; words: string[]; onOpen: () => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? hits : hits.slice(0, FOLD_AT);
  return (
    <section class={'resgroup resgroup-' + id} aria-labelledby={'g-' + id}>
      <h2 class="h-sec" id={'g-' + id}>
        {SEARCH_GROUP_LABEL[id]} {id !== 'exact' && <span class="blk-count">{hits.length}</span>}
      </h2>
      {/* a tap on any result keeps the query in the recent searches */}
      <ul class="ruled" onClick={onOpen}>
        {shown.map((h) => (
          <li key={h.key}>
            <Result h={h} words={words} />
          </li>
        ))}
      </ul>
      {hits.length > shown.length && (
        <button class="btn btn-quiet" onClick={() => setAll(true)}>
          <Icon name="down" size={18} /> הצגת כל {hits.length} התוצאות
        </button>
      )}
    </section>
  );
}

function Result({ h, words }: { h: Hit; words: string[] }) {
  const unit = h.unitId ? unitById.value[h.unitId] : null;
  const written = !!h.unitId && !!lessonIndex.value[h.unitId];
  const courseTitle = courseBySlug.value[h.course]?.title;
  const lesson = h.kind !== 'unit' && unit ? unit.title : null;
  let to: string;
  if (h.kind === 'file') to = `/file/m/${h.refId}`;
  else if (!written) to = `/c/${h.course}`;
  else {
    const term = h.kind === 'term' ? `?term=${encodeURIComponent(h.title)}` : '';
    to = `/c/${h.course}/u/${h.unitId}${h.blockId ? `${term}#${h.blockId}` : ''}`;
  }
  // a part of a lesson that has no heading of its own is shown by its text alone
  const title = h.title && h.title !== lesson ? h.title : '';
  return (
    <Link to={to} class="rowlink result" style={{ '--accent': `var(--c-${h.course})` }}>
      <span class="rowlink-bar" aria-hidden="true" />
      <span class="rowlink-main">
        {title && (
          <span class="rowlink-title">
            <Marked text={title} words={words} />
          </span>
        )}
        {h.snippet && (
          <span class="result-text">
            <Marked text={h.snippet} words={words} />
          </span>
        )}
        <span class="rowlink-sub">
          {[courseTitle, lesson].filter(Boolean).join(' · ')}
          {h.kind === 'unit' && !written && <span class="tag">בהכנה</span>}
        </span>
      </span>
      <Icon name={h.kind === 'file' ? 'file' : 'forward'} />
    </Link>
  );
}
