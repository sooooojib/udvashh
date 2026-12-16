/**
 * Who may see past BCS questions. They are not licensed for republishing and
 * anyone can sign up, so being signed in is not enough. With no list set, nobody can.
 */
export function canSeeBcsQuestions(email: string | undefined): boolean {
  const allowed = (process.env.BCS_QUESTIONS_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email) && allowed.includes(email!.trim().toLowerCase());
}
