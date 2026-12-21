"use client";

import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { StudioMark } from "@/components/studio-mark";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";
import { signIn } from "./actions";

export default function Login() {
  const [error, action, pending] = useActionState(signIn, "");
  return (
    <main className="review-login">
      <form action={action} className="brief-card">
        <div className="identity">
          <span className="brand-mark"><StudioMark /></span>
          <span className="wordmark">{APP_NAME}</span>
        </div>
        <h1>Reviewer sign in</h1>
        <label>
          Username
          <input name="username" autoComplete="username" defaultValue="reviewer" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p role="alert">{error}</p>}
        <Button type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"} <ArrowRight size={17} />
        </Button>
      </form>
    </main>
  );
}
