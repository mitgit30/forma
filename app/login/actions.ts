"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  matches,
  reviewPassword,
  sessionCookie,
  sessionSeconds,
  signedSession,
} from "@/lib/reviewer";

export async function signIn(_previous: string, form: FormData) {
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
  (await cookies()).set(sessionCookie, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: sessionSeconds,
    path: "/",
  });
  redirect("/");
}

export async function signOut() {
  (await cookies()).delete(sessionCookie);
  redirect("/login");
}
