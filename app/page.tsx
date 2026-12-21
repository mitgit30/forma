import Link from "next/link";
import { ArrowUpRight, LogOut } from "lucide-react";
import { StudioMark } from "@/components/studio-mark";
import { SampleViewer } from "@/components/sample-viewer";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/config";
import { reviewPassword } from "@/lib/reviewer";
import { signOut } from "./login/actions";
import "./home.css";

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
            <Link href="/studio">
              Open studio <ArrowUpRight size={16} />
            </Link>
          </Button>
          {reviewPassword() && (
            <form action={signOut}>
              <button type="submit" className="flex items-center" aria-label="Sign out" title="Sign out">
                <LogOut size={18} />
              </button>
            </form>
          )}
        </nav>
      </header>
      <main>
        <SampleViewer />
      </main>
    </div>
  );
}
