import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Daily cron that stops Supabase pausing the project for inactivity. It does not
 * touch Neon, which wakes by itself and is billed while awake.
 * Vercel sends CRON_SECRET automatically once that variable is set.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const started = Date.now();
  try {
    const { data, error } = await createAdminClient().storage.listBuckets();
    if (error) throw new Error(error.message);
    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      elapsedMs: Date.now() - started,
      services: { supabase: { ok: true, buckets: data?.length ?? 0 } },
    });
  } catch (err) {
    console.error("[keepalive] Supabase ping failed:", err);
    return NextResponse.json({ success: false }, { status: 502 });
  }
}
