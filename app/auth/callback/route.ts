import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { safeRedirectPath } from "@/lib/utils/safe-redirect";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Return user to login with error parameter if code exchange failed
  return NextResponse.redirect(`${origin}/login?error=Invalid or expired confirmation link.`);
}
