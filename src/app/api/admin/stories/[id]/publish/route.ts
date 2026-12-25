import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase service role key is not configured." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const todayIso = new Date().toISOString().slice(0, 10);

  // Archive any existing LIVE story scheduled for today so the unique index stays clean
  await admin
    .from("stories")
    .update({ status: "ARCHIVED" })
    .in("status", ["LIVE", "published"])
    .eq("publish_date", todayIso)
    .neq("id", id);

  const { data, error } = await admin
    .from("stories")
    .update({
      status: "LIVE",
      publish_date: todayIso,
    })
    .eq("id", id)
    .select("id, slug, title, status, publish_date")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ story: data });
}
