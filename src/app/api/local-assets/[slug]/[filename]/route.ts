import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const FACTORY_OUTPUT_DIR = path.resolve(process.cwd(), "factory", "output");
const SAFE_SLUG_RE = /^[a-z0-9-]+$/;
const SAFE_FILE_RE = /^[a-zA-Z0-9._-]+$/;

const MIME_BY_EXT: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp3": "audio/mpeg",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string; filename: string }> }
) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production." }, { status: 404 });
  }
  const { slug, filename } = await context.params;
  if (!SAFE_SLUG_RE.test(slug) || !SAFE_FILE_RE.test(filename)) {
    return NextResponse.json({ error: "Invalid asset path." }, { status: 400 });
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    return NextResponse.json({ error: "Unsupported asset type." }, { status: 400 });
  }

  const resolved = path.resolve(FACTORY_OUTPUT_DIR, slug, filename);
  if (!resolved.startsWith(FACTORY_OUTPUT_DIR + path.sep)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (!fs.existsSync(resolved)) {
    return NextResponse.json({ error: "Asset not found." }, { status: 404 });
  }

  const buffer = fs.readFileSync(resolved);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
