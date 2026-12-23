// Small things that live only on this device, one namespace per account. Storage may be full, blocked or
// hold something broken, so nothing here ever throws.
const PREFIX = 'seder.u.';
export const keyOf = (userId: string, name: string) => `${PREFIX}${userId}.${name}`;

export function readLocal(userId: string, name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(keyOf(userId, name)) || 'null');
  } catch {
    return null;
  }
}
/** false: it was not saved */
export function writeLocal(userId: string, name: string, value: unknown): boolean {
  try {
    if (value == null) localStorage.removeItem(keyOf(userId, name));
    else localStorage.setItem(keyOf(userId, name), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
/** Signing out removes what others on a shared device should not see. Card boxes stay, so they are there on the next sign-in. */
export function forgetLocal(userId: string, names: string[]) {
  try {
    for (const k of Object.keys(localStorage)) if (names.some((n) => k.startsWith(keyOf(userId, n)))) localStorage.removeItem(k);
  } catch {
    /* nothing to remove */
  }
}
