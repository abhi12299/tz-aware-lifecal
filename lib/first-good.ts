type Source<T> = [name: string, load: () => Promise<T>];

/**
 * The first good answer, asking the sources in order of preference. The next
 * one is asked when the one before it fails, or has had `headStart`
 * milliseconds to itself.
 */
export async function firstGood<T>(
  [[name, load], ...others]: Source<T>[],
  headStart = 5000,
): Promise<T> {
  const answer = load().catch((error) => {
    const reason = error instanceof Error ? error.message : "unknown";
    console.warn(`[source] ${name} failed: ${reason}`);
    throw new Error(`${name}: ${reason}`);
  });
  if (others.length === 0) return answer;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const isSlow = new Promise<false>((resolve) => {
    timer = setTimeout(resolve, headStart, false);
  });
  const isDone = answer.then(
    () => true,
    () => false,
  );
  const isGood = await Promise.race([isDone, isSlow]);
  clearTimeout(timer);
  return isGood ? answer : Promise.any([answer, firstGood(others, headStart)]);
}
