// Writes that belong to the student (status, practice results, reading position) are shown at once, kept on the
// device and sent when it is possible. Pure logic: storage, clock and network are handed in, so the unit tests
// can play two devices and a broken connection.

export interface Pending<V> {
  v: V;
  /** when it was changed on this device */
  at: number;
  /** what the server held, as far as this device knew, when the change was made */
  base: V | null;
}
export type PendingMap<V> = Record<string, Pending<V>>;
export type ServerMap<V> = Record<string, { v: V; at: number }>;

/** A change that was made this long ago may have been overtaken by another device, so the server is asked first. */
export const OLD_AFTER = 60_000;
/** What could not be delivered for this long is dropped. */
export const GIVE_UP_AFTER = 60 * 864e5;

/**
 * The changes that still have to be sent. One is dropped when the server already has it, or when another device
 * changed the same row later. The clocks of two devices differ, so the time alone never decides: the row must
 * also be different from what this device last saw.
 */
export function settle<V>(pending: PendingMap<V>, server: ServerMap<V>): PendingMap<V> {
  const out: PendingMap<V> = {};
  for (const [k, p] of Object.entries(pending)) {
    const s = server[k];
    if (s && s.v === p.v) continue;
    if (s && s.v !== p.base && s.at > p.at) continue;
    out[k] = p;
  }
  return out;
}

/** Whatever was in storage -> pending changes. Entries of the first version were the bare value. */
export function parsePending<V extends string>(x: unknown, now: number): PendingMap<V> {
  const out: PendingMap<V> = {};
  if (x && typeof x === 'object' && !Array.isArray(x))
    for (const [k, p] of Object.entries(x as Record<string, unknown>)) {
      if (typeof p === 'string') out[k] = { v: p as V, at: now, base: null };
      else if (p && typeof p === 'object' && typeof (p as Pending<V>).v === 'string' && typeof (p as Pending<V>).at === 'number' && now - (p as Pending<V>).at < GIVE_UP_AFTER) out[k] = { v: (p as Pending<V>).v, at: (p as Pending<V>).at, base: (p as Pending<V>).base ?? null };
    }
  return out;
}

/** 'wait': try everything again later. 'refused': the server will never take this row. 'skip': only this row has a problem. */
export type Failure = 'wait' | 'refused' | 'skip';

export interface QueueDeps<V> {
  read(): unknown;
  /** false: not saved */
  write(v: PendingMap<V> | null): boolean;
  /** the pending changes are different now */
  changed(p: PendingMap<V>): void;
  /** another device was later: show its value */
  overtaken(key: string, v: V, at: number): void;
  fetchServer(): Promise<ServerMap<V>>;
  send(rows: { key: string; v: V }[]): Promise<void>;
  failure(e: unknown): Failure;
  now(): number;
}

export function createQueue<V extends string>(d: QueueDeps<V>) {
  let mem: PendingMap<V> = {};
  let seen: Record<string, V> = {};
  let edits: ServerMap<V> = {};
  let stored = true; // false: the storage is full or blocked, and only the memory counts
  let running: Promise<void> | null = null;
  let session = 0;

  // another tab may have added to the stored list, so every change starts from what is stored now
  const current = (): PendingMap<V> => (stored ? parsePending<V>(d.read(), d.now()) : { ...mem });
  const set = (p: PendingMap<V>) => {
    mem = p;
    stored = d.write(Object.keys(p).length ? p : null);
    d.changed(p);
  };
  const drop = (rows: [string, Pending<V>][]) => {
    if (!rows.length) return;
    const cur = current();
    // only if it was not changed again meanwhile
    for (const [k, p] of rows) if (cur[k] && cur[k].at === p.at && cur[k].v === p.v) delete cur[k];
    set(cur);
  };

  async function run(mine: number) {
    const tried = new Set<string>();
    for (;;) {
      let rows = Object.entries(current()).filter(([k, p]) => !tried.has(`${k}|${p.at}`));
      if (!rows.length) return;
      if (rows.some(([, p]) => d.now() - p.at > OLD_AFTER)) {
        let server: ServerMap<V>;
        try {
          server = await d.fetchServer();
        } catch {
          return;
        }
        if (mine !== session) return;
        const keep = settle(Object.fromEntries(rows), server);
        const gone = rows.filter(([k]) => !keep[k]);
        drop(gone);
        for (const [k, p] of gone) if (server[k].v !== p.v) d.overtaken(k, server[k].v, server[k].at);
        for (const k in server) seen[k] = server[k].v;
        rows = rows.filter(([k]) => keep[k]);
        if (!rows.length) return;
      }
      for (const [k, p] of rows) tried.add(`${k}|${p.at}`);
      const send = async (part: typeof rows): Promise<Failure | null> => {
        try {
          await d.send(part.map(([key, p]) => ({ key, v: p.v })));
        } catch (e) {
          return d.failure(e);
        }
        if (mine === session) {
          for (const [k, p] of part) seen[k] = p.v;
          drop(part);
        }
        return null;
      };
      const all = await send(rows);
      if (mine !== session || all === 'wait') return;
      if (all && rows.length === 1) {
        if (all === 'refused') drop(rows);
      } else if (all)
        // one row that the server refuses must not hold back the others
        for (const r of rows) {
          const f = await send([r]);
          if (mine !== session || f === 'wait') return;
          if (f === 'refused') drop([r]);
        }
    }
  }

  return {
    pending: () => mem,
    /** Start of a session (or of another account): what is stored, and the values shown now. */
    open(known: Record<string, V>) {
      session++;
      running = null;
      stored = true;
      edits = {};
      seen = { ...known };
      mem = current();
      d.changed(mem);
    },
    /** End of a session. What was not sent stays stored under the account. */
    close() {
      session++;
      running = null;
      mem = {};
      seen = {};
      edits = {};
      d.changed(mem);
    },
    put(rows: { key: string; v: V }[]) {
      const cur = current();
      const at = d.now();
      for (const { key, v } of rows) {
        cur[key] = { v, at, base: cur[key] ? cur[key].base : (seen[key] ?? null) };
        edits[key] = { v, at };
      }
      set(cur);
    },
    /**
     * Rows that were just read from the server, with what this device knows better: changes that wait to be sent,
     * and changes made after the reading began (`since`), even if they were sent meanwhile.
     */
    merge(server: ServerMap<V>, since: number): ServerMap<V> {
      const cur = current();
      const keep = settle(cur, server);
      if (Object.keys(keep).length !== Object.keys(cur).length) set(keep);
      else mem = cur;
      for (const k in server) seen[k] = server[k].v;
      const out: ServerMap<V> = { ...server };
      for (const [k, e] of Object.entries(edits)) if (e.at >= since) out[k] = e;
      for (const [k, p] of Object.entries(keep)) out[k] = { v: p.v, at: p.at };
      return out;
    },
    flush(): Promise<void> {
      if (running) return running;
      const mine = session;
      const p: Promise<void> = run(mine).finally(() => {
        if (running === p) running = null;
      });
      return (running = p);
    },
  };
}
export type SyncQueue<V extends string> = ReturnType<typeof createQueue<V>>;
