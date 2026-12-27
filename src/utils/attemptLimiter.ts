// A small in-memory limiter for sign-in and sign-up attempts.
// On Vercel each server instance keeps its own counters, so this slows down guessing but is not a hard guarantee.

interface Bucket {
  count: number;
  startedAt: number;
}

export const createAttemptLimiter = ({ max, windowMs }: { max: number; windowMs: number }) => {
  const buckets = new Map<string, Bucket>();

  const prune = (now: number) => {
    if (buckets.size < 5000) return;
    for (const [key, bucket] of buckets) {
      if (now - bucket.startedAt > windowMs) buckets.delete(key);
    }
  };

  return {
    /** Counts one attempt. Returns false when the key has used up its attempts for this window. */
    attempt(key: string, now: number = Date.now()): boolean {
      prune(now);
      const bucket = buckets.get(key);
      if (!bucket || now - bucket.startedAt > windowMs) {
        buckets.set(key, { count: 1, startedAt: now });
        return true;
      }
      if (bucket.count >= max) return false;
      bucket.count += 1;
      return true;
    },
    /** Forgets a key, for example after a successful sign-in. */
    reset(key: string) {
      buckets.delete(key);
    },
  };
};
