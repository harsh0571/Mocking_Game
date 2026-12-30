import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  const factoryUrl = (process.env.FACTORY_URL || "http://127.0.0.1:8000").replace(
    /\/+$/,
    ""
  );
  const headers: Record<string, string> = {};
  if (process.env.FACTORY_API_KEY) {
    headers["X-Factory-Key"] = process.env.FACTORY_API_KEY;
  }

  try {
    const res = await fetch(`${factoryUrl}/jobs/${encodeURIComponent(id)}`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {
    // Fall through to Supabase generation_jobs lookup
  }

  const admin = getSupabaseAdminClient();
  if (admin) {
    const { data } = await admin
      .from("generation_jobs")
      .select("id, status, story_id, error_log, cost_usd")
      .eq("id", id)
      .maybeSingle();
    if (data) {
      return NextResponse.json({
        job_id: data.id,
        status: data.status,
        stage: data.status,
        story_id: data.story_id,
        cost_usd: Number(data.cost_usd ?? 0),
        error_log: data.error_log,
      });
    }
  }

  return NextResponse.json({ error: "Job not found." }, { status: 404 });
}
