// This value used to be a hardcoded fallback in a public repository, so it must
// never be accepted as a signing key.
const LEAKED_FALLBACK = "udvashh-neon-secret-please-set-in-env-32chars";

/**
 * Returns the JWT signing key. Throws when SESSION_SECRET is missing so the app
 * refuses to sign or trust sessions instead of using a publicly known key.
 * Read lazily so builds work without the variable.
 */
export function getSessionSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret === LEAKED_FALLBACK) {
    throw new Error(
      "SESSION_SECRET is missing or insecure. Set it to a private random value of at least 32 characters."
    );
  }
  return new TextEncoder().encode(secret);
}
