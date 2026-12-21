"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StudioMark } from "@/components/studio-mark";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";
import { signIn } from "./actions";

export default function Login() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const study = useSearchParams().get("study");
  const [error, action, pending] = useActionState(async (_previous: string, form: FormData) => {
    const message = await signIn(form);
    if (message) return message;
    // A document request lets the browser receive the proxy's cookie deletion.
    window.location.replace(study ? "/studio?study=" + encodeURIComponent(study) : "/studio");
    return "";
  }, "");
  return (
    <main className="review-login">
      <form action={action} className="brief-card">
        <Link href="/" className="identity" aria-label={APP_NAME + " home"}>
          <span className="brand-mark"><StudioMark /></span>
          <span className="wordmark">{APP_NAME}</span>
        </Link>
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
