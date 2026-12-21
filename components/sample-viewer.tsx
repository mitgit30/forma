"use client";

import Image from "next/image";
import { useRef } from "react";
import { ArrowRight, MessageSquareQuote, X } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { featured } from "@/lib/examples";
import { Button } from "./ui/button";
import { ExampleGallery } from "./example-gallery";

export function SampleViewer() {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <section className="home-poster" aria-labelledby="home-title">
        <div className="poster-art">
          <Image
            src={featured.cover}
            alt="A sunlit villa above a turquoise bay on the Italian coast"
            fill
            unoptimized
            loading="eager"
            fetchPriority="high"
          />
        </div>
        <div className="poster-copy">
          <h1 id="home-title">
            Turn an idea <br />
            into an image.
          </h1>
          <p>
            Describe what you have in mind. {APP_NAME} helps you create and
            edit your image in chat.
          </p>
          <Button asChild className="hero-cta">
            <a href="/studio">
              Get started <ArrowRight size={18} />
            </a>
          </Button>
        </div>
        <button
          className="view-prompt"
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          <MessageSquareQuote size={16} /> View prompt
        </button>
        <dialog
          ref={dialog}
          className="prompt-dialog"
          aria-labelledby="prompt-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
        >
          <div>
            <Button
              variant="ghost"
              aria-label="Close prompt"
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </Button>
            <h2 id="prompt-title">{featured.title}</h2>
            <p>{featured.prompt}</p>
            <Button asChild className="hero-cta">
              <a
                href={"/studio?study=" + encodeURIComponent(featured.title)}
                onClick={() => dialog.current?.close()}
              >
                Try this prompt <ArrowRight size={17} />
              </a>
            </Button>
          </div>
        </dialog>
      </section>
      <ExampleGallery />
    </>
  );
}
