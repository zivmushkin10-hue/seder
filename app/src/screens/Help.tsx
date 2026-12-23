import { useEffect } from 'preact/hooks';
import { HELP_INSTALL, HELP_INTRO, HELP_PASSWORD, HELP_PRIVACY, HELP_SECTIONS, HELP_WARNING } from '../copy';
import { COLLEGE_NOTE } from '../config';
import { member, readMine, writeMine } from '../state';
import { Link } from '../ui/basics';
import { Icon } from '../ui/icons';
import { Page } from '../ui/Shell';

const SEEN = 'help.seen';
const NEW_MEMBER_DAYS = 30;
/** The home page offers the help page once, to someone who joined lately. */
export const showHelpCard = () => {
  const joined = new Date(member.value?.created_at || 0).getTime();
  return Date.now() - joined < NEW_MEMBER_DAYS * 864e5 && !readMine(SEEN);
};
export const helpSeen = () => writeMine(SEEN, true);

const List = ({ items, ordered }: { items: readonly string[]; ordered?: boolean }) =>
  ordered ? (
    <ol class="steps">
      {items.map((x) => (
        <li>{x}</li>
      ))}
    </ol>
  ) : (
    <ul class="help-list">
      {items.map((x) => (
        <li>{x}</li>
      ))}
    </ul>
  );

export function Help() {
  useEffect(() => void helpSeen(), []);
  return (
    <Page title="איך משתמשים באתר" back="/">
      <div class="help">
        <p class="muted">{HELP_INTRO}</p>
        <p class="note note-warn">
          <Icon name="alert" size={18} />
          <span>{HELP_WARNING}</span>
        </p>
        {HELP_SECTIONS.map((s) => (
          <section aria-labelledby={'help-' + s.id}>
            <h2 class="h-sec" id={'help-' + s.id}>
              {s.title}
            </h2>
            <List items={s.items} />
            {s.link && (
              <Link to={s.link.to} class="more">
                {s.link.label}
              </Link>
            )}
          </section>
        ))}
        <section aria-labelledby="help-install">
          <h2 class="h-sec" id="help-install">
            {HELP_INSTALL.title}
          </h2>
          <p class="muted">{HELP_INSTALL.why}</p>
          <h3 class="h-cat">באייפון</h3>
          <List items={HELP_INSTALL.ios} ordered />
          <h3 class="h-cat">באנדרואיד</h3>
          <List items={HELP_INSTALL.android} ordered />
        </section>
        <section aria-labelledby="help-pw">
          <h2 class="h-sec" id="help-pw">
            {HELP_PASSWORD.title}
          </h2>
          <p>{HELP_PASSWORD.text}</p>
          <Link to="/me" class="more">
            לעמוד הפרופיל
          </Link>
        </section>
        <section aria-labelledby="help-priv">
          <h2 class="h-sec" id="help-priv">
            {HELP_PRIVACY.title}
          </h2>
          <h3 class="h-cat">
            <Icon name="lock" size={16} /> פרטי
          </h3>
          <List items={HELP_PRIVACY.private} />
          <h3 class="h-cat">
            <Icon name="users" size={16} /> גלוי
          </h3>
          <List items={HELP_PRIVACY.visible} />
        </section>
        <p class="fine">{COLLEGE_NOTE}</p>
      </div>
    </Page>
  );
}
