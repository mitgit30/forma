import { NextResponse, type NextRequest } from "next/server";
import { entryCookie, hasAccess, reviewPassword, sessionCookie } from "./lib/reviewer";

export function proxy(request: NextRequest) {
  const login = request.nextUrl.pathname === "/login";
  if (!reviewPassword()) {
    return login ? NextResponse.redirect(new URL("/studio", request.url)) : NextResponse.next();
  }
  if (login) return NextResponse.next();

  const session = request.cookies.get(sessionCookie)?.value;
  if (!hasAccess(session) || request.cookies.get(entryCookie)?.value !== session) {
    const target = new URL("/login", request.url);
    const study = request.nextUrl.searchParams.get("study");
    if (study) target.searchParams.set("study", study);
    return NextResponse.redirect(target);
  }
  const response = NextResponse.next();
  response.cookies.set(entryCookie, "", { path: "/studio", maxAge: 0 });
  return response;
}

export const config = { matcher: ["/studio/:path*", "/login"] };
