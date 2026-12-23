import { splitBidi } from '../lib/bidi';
import { markParts } from '../lib/text';

/** Plain text with the words of a search marked. The bidi pieces come first, so a mark never splits a left-to-right phrase. */
export function Marked({ text, words }: { text: string; words: string[] }) {
  const marks = (t: string) => markParts(t, words).map((m) => (m.hit ? <mark class="hit">{m.text}</mark> : m.text));
  return <>{splitBidi(text).map((p) => (p.ltr ? <bdi dir="ltr">{marks(p.text)}</bdi> : marks(p.text)))}</>;
}
