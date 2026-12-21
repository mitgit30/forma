import { createHmac, timingSafeEqual } from "node:crypto";

export const sessionCookie = "forma-review";
export const entryCookie = "forma-entry";
export const sessionSeconds = 12 * 60 * 60;

export function reviewPassword() {
  const password = process.env.REVIEW_PASSWORD;
  if (!password && process.env.AGENT_PROVIDER !== "fal") return;
  if (!password || password.trim().length < 20) {
    throw new Error("Set REVIEW_PASSWORD to a random password of at least 20 characters for reviewer access.");
  }
  return password;
}

export function matches(value: string, expected: string) {
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signedSession(password: string, expires: number) {
  const signature = createHmac("sha256", password)
    .update("reviewer:" + expires)
    .digest("base64url");
  return expires + "." + signature;
}

export function hasAccess(token?: string) {
  const password = reviewPassword();
  if (!password) return true;
  if (!token) return false;
  const expires = Number(token.split(".")[0]);
  return expires > Date.now() && matches(token, signedSession(password, expires));
}
