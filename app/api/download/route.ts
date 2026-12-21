import type { NextRequest } from "next/server";
import { hasAccess, sessionCookie } from "@/lib/reviewer";
import { providerName } from "@/lib/agent/env";
import { readFalDownload } from "@/lib/agent/download";
import { downloadError } from "@/lib/agent/errors";

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export async function GET(request: NextRequest) {
  if (!hasAccess(request.cookies.get(sessionCookie)?.value))
    return new Response(null, { status: 401 });
  const token = new URL(request.url).searchParams.get("token");
  const source =
    token && providerName() === "fal" ? readFalDownload(token) : null;
  if (!source) return new Response(downloadError, { status: 404 });

  try {
    const file = await fetch(source, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(120_000)]),
    });
    if (!file.ok || !file.body)
      return new Response(downloadError, { status: 502 });

    const type =
      file.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ??
      "";
    const extension =
      extensions[type] ??
      source.pathname.match(
        /\.(jpg|jpeg|png|webp|gif|avif|mp4|webm|mov)$/i,
      )?.[1];
    return new Response(file.body, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="forma-result${extension ? "." + extension.toLowerCase() : ""}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(downloadError, { status: 502 });
  }
}
