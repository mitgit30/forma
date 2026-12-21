import Link from "next/link";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { ArrowUpRight, LogOut } from "lucide-react";
import { StudioMark } from "@/components/studio-mark";
import { SampleViewer } from "@/components/sample-viewer";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";
import { hasAccess, sessionCookie } from "@/lib/reviewer";
import { signOut } from "./login/actions";
import "./home.css";

async function SignOutButton() {
  await io();
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token || !hasAccess(token)) return null;
  return (
    <form action={signOut}>
      <button type="submit" className="flex items-center" aria-label="Sign out" title="Sign out">
        <LogOut size={18} />
      </button>
    </form>
  );
}

export default function Home() {
  return (
    <div className="landing">
      <header className="landing-bar">
        <Link href="/" className="home-brand" aria-label={APP_NAME + " home"}>
          <StudioMark size={34} />
          {APP_NAME}
        </Link>
        <nav aria-label="Main navigation">
          <a className="examples-link" href="#studies">
            Examples
          </a>
          <Button asChild variant="outline" className="open-studio">
            <a href="/studio">
              Open studio <ArrowUpRight size={16} />
            </a>
          </Button>
          <Suspense fallback={null}>
            <SignOutButton />
          </Suspense>
        </nav>
      </header>
      <main>
        <SampleViewer />
      </main>
    </div>
  );
}
