/**
 * Returns a same-site path that is safe to redirect to, or the fallback when the
 * value is missing or points to another site (e.g. "https://evil.com", "//evil.com").
 */
export function safeRedirectPath(
  value: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!value || !value.startsWith("/")) return fallback;

  try {
    const base = "http://internal.invalid";
    const url = new URL(value, base);
    const path = `${url.pathname}${url.search}${url.hash}`;
    // Normalization can itself produce "//host" (e.g. from "/.//host")
    if (url.origin !== base || path.startsWith("//")) return fallback;
    return path;
  } catch {
    return fallback;
  }
}
