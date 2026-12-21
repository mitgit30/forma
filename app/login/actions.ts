"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  entryCookie,
  matches,
  reviewPassword,
  sessionCookie,
  sessionSeconds,
  signedSession,
} from "@/lib/reviewer";

export async function signIn(form: FormData) {
  const password = reviewPassword();
  if (!password) redirect("/");
  const supplied = form.get("password");
  if (
    form.get("username") !== "reviewer" ||
    typeof supplied !== "string" ||
    !matches(supplied, password)
  ) {
    return "Check the username and password in your invitation and try again.";
  }

  const session = signedSession(password, Date.now() + sessionSeconds * 1000);
  const jar = await cookies();
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
  };
  jar.set(sessionCookie, session, {
    ...options,
    maxAge: sessionSeconds,
    path: "/",
  });
  // Only the next studio navigation may use this sign-in.
  jar.set(entryCookie, session, {
    ...options,
    maxAge: 60,
    path: "/studio",
  });
  return "";
}

export async function signOut() {
  (await cookies()).delete(sessionCookie);
  redirect("/");
}
