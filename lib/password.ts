/**
 * The single place that hashes and checks passwords (bcrypt).
 * Never store or compare plain-text passwords anywhere else.
 */
import bcryptjs from "bcryptjs";

/** bcrypt work factor. Each +1 doubles the cost of hashing (and of brute force). */
export const BCRYPT_COST = 12;

const BCRYPT_HASH = /^\$2[aby]\$(\d{2})\$[./A-Za-z0-9]{53}$/;

/** True when the value is already a bcrypt hash (so it must not be hashed again). */
export function isPasswordHash(value: string) {
  return BCRYPT_HASH.test(value);
}

export function hashPassword(plain: string) {
  return bcryptjs.hash(plain, BCRYPT_COST);
}

/** Constant-time comparison against a stored hash. Returns false for non-hash values. */
export async function verifyPassword(plain: string, hash: string | null | undefined) {
  if (!hash || !isPasswordHash(hash)) return false;
  return bcryptjs.compare(plain, hash);
}

/** True when a stored hash uses a weaker cost than BCRYPT_COST and should be upgraded. */
export function needsRehash(hash: string) {
  const cost = Number(hash.match(BCRYPT_HASH)?.[1] ?? 0);
  return cost < BCRYPT_COST;
}

// Used when the account doesn't exist, so the response takes as long as a real
// password check (doesn't reveal which phone numbers are registered).
let dummyHash: Promise<string> | null = null;
export async function burnPasswordCheck(plain: string) {
  dummyHash ??= hashPassword("timing-safe-placeholder");
  await bcryptjs.compare(plain, await dummyHash);
  return false;
}
