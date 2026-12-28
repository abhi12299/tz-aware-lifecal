import { unstable_cache } from "next/cache";
import { after } from "next/server";

const MINUTE = 60_000;
/** How long to leave a source alone after it failed. */
const RETRY_AFTER = MINUTE;

interface Copy<T> {
  /** When it was fetched, in milliseconds since 1970. */
  at: number;
  value: T;
}

const running = new Map<string, Promise<Copy<unknown>>>();
const failedAt = new Map<string, number>();

/** The result, or null if it fails or takes too long. It carries on anyway. */
async function within<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const isLate = new Promise<null>((resolve) => {
    if (Number.isFinite(ms)) timer = setTimeout(resolve, ms, null);
  });
  try {
    return await Promise.race([work.catch(() => null), isLate]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Something from another site, kept so that a phone rarely has to wait for it.
 * A copy younger than `good` is used at once, and renewed after the answer has
 * been sent if it is older than `fresh`. Otherwise this waits for a new one,
 * but never longer than `patience`; after that it makes do with the old copy,
 * or null if there is none. A late answer is still stored for the next visit.
 *
 * Change the key whenever the shape of the value changes, because copies
 * outlive a deployment. All times are in milliseconds.
 */
export async function storedCopy<T>(
  key: string[],
  load: () => Promise<T>,
  {
    fresh,
    good = fresh,
    patience,
  }: { fresh: number; good?: number; patience: number },
): Promise<T | null> {
  const name = key.join(" ");
  const deadline = Date.now() + patience;

  // Whoever asks while it is being fetched gets the same answer.
  const renew = () => {
    const current = running.get(name) as Promise<Copy<T>> | undefined;
    if (current) return current;
    const next = (async () => {
      if (Date.now() - (failedAt.get(name) ?? 0) < RETRY_AFTER)
        throw new Error("It failed a moment ago");
      try {
        return { at: Date.now(), value: await load() };
      } catch (error) {
        failedAt.set(name, Date.now());
        const reason = error instanceof Error ? error.message : "unknown";
        console.warn(`[${name}] not renewed: ${reason}`);
        throw error;
      }
    })().finally(() => running.delete(name));
    running.set(name, next);
    return next;
  };

  const stored = unstable_cache(renew, key, { revalidate: fresh / 1000 })();
  const copy = await within(stored, patience);
  if (!copy) {
    // Keeps the server awake until the late answer is stored.
    if (Number.isFinite(patience)) after(() => stored.catch(() => null));
    return null;
  }
  if (Date.now() - copy.at < good) return copy.value;
  const newer = await within(renew(), deadline - Date.now());
  return (newer ?? copy).value;
}
