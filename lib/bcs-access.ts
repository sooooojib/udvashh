/**
 * Who may see past BCS questions: the site admins, or the accounts in
 * BCS_QUESTIONS_EMAILS when that is set. The questions are not licensed for
 * republishing and anyone can sign up, so being signed in is not enough.
 */
export function canSeeBcsQuestions(email: string | undefined): boolean {
  const allowed = (process.env.BCS_QUESTIONS_EMAILS || process.env.ADMIN_EMAIL || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email) && allowed.includes(email!.trim().toLowerCase());
}

/** The site owner (ADMIN_EMAIL). Only the owner may change shared things such as picture crops. */
export function isSiteAdmin(email: string | undefined): boolean {
  const admins = (process.env.ADMIN_EMAIL || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email) && admins.includes(email!.trim().toLowerCase());
}
