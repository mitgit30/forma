"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { examples, studioExamples, type Example } from "@/lib/examples";

type Props = { onPick?: (item: Example) => void };

export function ExampleGallery({ onPick }: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const list = rail.current!;
    function updateArrows() {
      setAtStart(list.scrollLeft < 1);
      setAtEnd(list.scrollLeft + list.clientWidth >= list.scrollWidth - 1);
    }
    const observer = new ResizeObserver(updateArrows);
    observer.observe(list);
    list.addEventListener("scroll", updateArrows);
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", updateArrows);
    };
  }, []);

  function move(direction: number) {
    const list = rail.current!;
    list.scrollBy({ left: direction * list.clientWidth });
  }

  return (
    <section id="studies" className="examples" aria-labelledby="examples-title">
      <div className="section-title">
        <h2 id="examples-title">Try an example</h2>
        <button
          aria-label="Previous examples"
          disabled={atStart}
          onClick={() => move(-1)}
        >
          <ArrowLeft size={18} />
        </button>
        <button
          aria-label="Next examples"
          disabled={atEnd}
          onClick={() => move(1)}
        >
          <ArrowRight size={18} />
        </button>
      </div>
      <div ref={rail} className="gallery">
        {(onPick ? studioExamples : examples).map((item) => {
          const content = (
            <>
              <span className="preview">
                <Image
                  src={item.cover}
                  style={{ objectPosition: item.focus }}
                  fill
                  sizes="(max-width: 620px) 46vw, (max-width: 960px) 32vw, 340px"
                  alt=""
                />
              </span>
              <span className="caption">
                {item.title} <ArrowUpRight size={17} />
              </span>
            </>
          );
          return onPick ? (
            <button
              className="example"
              key={item.title}
              onClick={() => onPick(item)}
            >
              {content}
            </button>
          ) : (
            <a
              className="example"
              key={item.title}
              href={"/studio?study=" + encodeURIComponent(item.title)}
            >
              {content}
            </a>
          );
        })}
      </div>
    </section>
  );
}
