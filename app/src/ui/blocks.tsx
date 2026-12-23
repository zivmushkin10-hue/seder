// The boxes of a lesson: things an author marks for the student to notice.
// Two families, so a page of them does not look like a page of identical cards:
//   study content  (key point, definition, example, lecturer's view, exam tip, remember) - filled panels
//   notes about the sources (discrepancy, to be checked, not recorded)                   - quiet outlined notes
// Every box has an icon and a written label; colour is never the only cue. Hues: styles/tokens.css (--h-*).
import { useState } from 'preact/hooks';
import { BOX_LABEL, CALLOUT_LABEL, EXTRA_LABEL } from '../copy';
import type { CalloutBlock, CalloutKind, CompareBlock, ConceptsBlock, DefinitionBlock, ExampleBlock, KeyPointBlock, Origin, RememberBlock } from '../types';
import { loc } from '../lib/router';
import { authorBy, norm } from '../lib/text';
import { L, T } from './basics';
import { Icon, type IconName } from './icons';
import { Md, MdInline } from './Md';

export const CALLOUT_ICON: Record<CalloutKind, IconName> = { discrepancy: 'swap', lecturer_view: 'megaphone', fact_check: 'help', exam_tip: 'bulb', unrecorded: 'micOff' };
/** Callouts that talk about the sources of the lesson, not about the material. */
const SOURCE_NOTE: CalloutKind[] = ['discrepancy', 'fact_check', 'unrecorded'];

/** Lessons do not say where each paragraph was taken from. The one exception is material outside the course: it is marked. */
export const isExtra = (origin?: Origin | null) => origin === 'general_knowledge';

export function OriginBadge({ origin }: { origin?: Origin | null }) {
  if (!isExtra(origin)) return null;
  return (
    <span class="origin origin-soft">
      <Icon name="info" size={14} />
      {EXTRA_LABEL}
    </span>
  );
}

export function Callout({ b }: { b: CalloutBlock }) {
  return (
    <div class={`callout callout-${b.kind}` + (SOURCE_NOTE.includes(b.kind) ? ' is-note' : '')}>
      <p class="callout-h">
        <Icon name={CALLOUT_ICON[b.kind] || 'info'} size={18} /> {CALLOUT_LABEL[b.kind] || 'הערה'}
      </p>
      <Md src={b.text} />
    </div>
  );
}

export function KeyPoint({ b }: { b: KeyPointBlock }) {
  return (
    <div class="keypoint">
      <p class="keypoint-h">
        <Icon name="key" size={18} /> {b.title?.trim() || BOX_LABEL.key_point}
      </p>
      <Md src={b.text} class="keypoint-text" />
    </div>
  );
}

export function Definition({ b }: { b: DefinitionBlock }) {
  return (
    <div class="defbox">
      <p class="defbox-h">
        <Icon name="define" size={18} /> {BOX_LABEL.definition}
      </p>
      <p class="defbox-term">
        <dfn>
          <T>{b.term}</T>
        </dfn>
        {b.aliases?.filter(Boolean).map((a) => (
          <span class="alias">
            <L>{a}</L>
          </span>
        ))}
      </p>
      <Md src={b.text} class="defbox-text" />
      {authorBy(b.by) && (
        <p class="defbox-by">
          <T>{authorBy(b.by)!}</T>
        </p>
      )}
    </div>
  );
}

export function Example({ b }: { b: ExampleBlock }) {
  return (
    <div class="callout callout-example">
      <p class="callout-h">
        <Icon name="lens" size={18} /> {BOX_LABEL.example}
        {b.title?.trim() && (
          <span class="callout-t">
            <T>{b.title.trim()}</T>
          </span>
        )}
      </p>
      <Md src={b.text} class="example-text" />
      {isExtra(b.origin) && (
        <p class="callout-foot">
          <OriginBadge origin={b.origin} />
        </p>
      )}
    </div>
  );
}

export function Remember({ b }: { b: RememberBlock }) {
  const items = (b.items || []).filter((x) => typeof x === 'string' && x.trim());
  if (!items.length) return null;
  return (
    <div class="callout callout-remember">
      <p class="callout-h">
        <Icon name="checklist" size={18} /> {BOX_LABEL.remember}
      </p>
      <ul class="remember">
        {items.map((it) => (
          <li>
            <Icon name="check" size={16} />
            <span>
              <MdInline src={it} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cards side by side (stacked on a phone). With `axis`, point i of every card answers axis[i] and the rows line up. */
export function Compare({ b }: { b: CompareBlock }) {
  const items = (b.items || []).filter((it) => it && (it.title || it.points?.length));
  if (!items.length) return null;
  const axis = Array.isArray(b.axis) ? b.axis : [];
  const rows = Math.max(1, ...items.map((it) => it.points?.length || 0));
  return (
    <figure class={'compare' + (axis.length ? ' has-axis' : '')} style={{ '--n': Math.min(items.length, 4) > 3 ? 2 : items.length, '--rows': rows }}>
      {b.caption && (
        <figcaption class="compare-cap">
          <Icon name="columns" size={18} />
          <span>
            <T>{b.caption}</T>
          </span>
        </figcaption>
      )}
      <div class="compare-grid">
        {items.map((it) => (
          <section class="compare-card">
            <h4 class="compare-t">
              <T>{it.title}</T>
            </h4>
            <ul class="compare-pts">
              {(it.points || []).map((p, i) => (
                <li>
                  {axis[i] && (
                    <span class="compare-axis">
                      <T>{axis[i]}</T>
                    </span>
                  )}
                  <span class="compare-p">
                    <MdInline src={p} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </figure>
  );
}

/** On a phone a long glossary shows this many terms until the student asks for the rest. */
const FOLD_AT = 6;
export function Concepts({ b }: { b: ConceptsBlock }) {
  const rows = b.rows || [];
  const long = rows.length > FOLD_AT + 2;
  // a link to a term that is folded away opens the list
  const wanted = loc.value.query.get('term');
  const [open, setOpen] = useState(() => !!wanted && rows.findIndex((r) => r && norm(r.term) === norm(wanted)) >= FOLD_AT);
  return (
    <>
      <h3 class="blk-h">
        {BOX_LABEL.concepts}
        <span class="blk-count">{rows.length}</span>
      </h3>
      <dl class={'concepts' + (long && !open ? ' is-folded' : '')}>
        {rows.map((r, i) => {
          const by = authorBy(r.by);
          return (
            <div class={long && i >= FOLD_AT ? 'concept-extra' : undefined} data-term={norm(r.term)}>
              <dt>
                <T>{r.term}</T>
                {r.aliases?.filter(Boolean).map((a) => (
                  <span class="alias">
                    <L>{a}</L>
                  </span>
                ))}
              </dt>
              <dd>
                <MdInline src={r.def} />
                {by && (
                  <span class="concept-by">
                    <T>{by}</T>
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {long && (
        <button type="button" class="btn btn-quiet concepts-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="down" size={18} class={open ? 'is-up' : ''} />
          {open ? 'להציג פחות מושגים' : `להציג את כל ${rows.length} המושגים`}
        </button>
      )}
    </>
  );
}
