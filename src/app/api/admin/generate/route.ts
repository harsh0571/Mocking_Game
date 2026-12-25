import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: { premise?: string; dry_run?: boolean; skip_upload?: boolean };
  try {
    body = (await request.json()) as {
      premise?: string;
      dry_run?: boolean;
      skip_upload?: boolean;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const premise = typeof body.premise === "string" ? body.premise.trim() : "";
  if (premise.length < 5) {
    return NextResponse.json(
      { error: "Premise must be at least 5 characters." },
      { status: 400 }
    );
  }

  const factoryUrl = (process.env.FACTORY_URL || "http://localhost:8000").replace(
    /\/+$/,
    ""
  );
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.FACTORY_API_KEY) {
    headers["X-Factory-Key"] = process.env.FACTORY_API_KEY;
  }

  try {
    const res = await fetch(`${factoryUrl}/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        premise,
        dry_run: Boolean(body.dry_run),
        skip_upload: Boolean(body.skip_upload),
      }),
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            (payload as { detail?: string }).detail ||
            `Story Factory returned HTTP ${res.status}`,
        },
        { status: res.status }
      );
    }

    return NextResponse.json(payload, { status: 202 });
  } catch (err) {
    return NextResponse.json(
      {
        error: `Could not reach Story Factory server at ${factoryUrl}. Start it with: uvicorn factory.server:app --port 8000`,
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
