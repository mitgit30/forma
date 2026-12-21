import { NextResponse, type NextRequest } from "next/server";
import { hasAccess, sessionCookie } from "./lib/reviewer";

export function proxy(request: NextRequest) {
  const allowed = hasAccess(request.cookies.get(sessionCookie)?.value);
  const login = request.nextUrl.pathname === "/login";
  if (!allowed && !login) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (allowed && login && request.method === "GET") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/", "/studio/:path*", "/login"] };
