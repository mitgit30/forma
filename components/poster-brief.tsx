import { ArrowLeft, Check, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import {
  posterFormats,
  posterLimits,
  type PosterBrief as Brief,
  type PosterFormat,
} from "@/lib/poster";

export function PosterBrief({
  onCreate,
  onBack,
}: {
  onCreate: (brief: Brief) => void;
  onBack: () => void;
}) {
  const [brief, setBrief] = useState<Brief>({
    format: "post",
    business: "",
    headline: "",
  });
  const hasText = Boolean(brief.business.trim() || brief.headline.trim());

  return (
    <form
      className="brief-card"
      onSubmit={(event) => {
        event.preventDefault();
        if (hasText)
          onCreate({
            ...brief,
            business: brief.business.trim(),
            headline: brief.headline.trim(),
          });
      }}
    >
      <h2>Set up your poster</h2>
      <fieldset className="format-grid">
        <legend>Choose a format</legend>
        {(Object.keys(posterFormats) as PosterFormat[]).map((format) => {
          const { width, height, label, ratio } = posterFormats[format];
          return (
            <Button
              key={format}
              type="button"
              variant="outline"
              className="poster-format"
              aria-pressed={brief.format === format}
              onClick={() => setBrief({ ...brief, format })}
            >
              <span
                className="format-art"
                style={{ aspectRatio: width / height }}
                aria-hidden="true"
              />
              {label}
              <small>{format === "print" ? "A series" : ratio}</small>
              {brief.format === format && <Check size={16} />}
            </Button>
          );
        })}
      </fieldset>
      <p className="brief-hint">Add a headline, a business name, or both.</p>
      <label>
        Headline
        <input
          autoComplete="off"
          maxLength={posterLimits.headline}
          placeholder="Custom cakes baked to order"
          value={brief.headline}
          onChange={(event) =>
            setBrief({ ...brief, headline: event.target.value })
          }
        />
      </label>
      <label>
        Business name
        <input
          autoComplete="organization"
          maxLength={posterLimits.business}
          placeholder="The Cake Corner"
          value={brief.business}
          onChange={(event) =>
            setBrief({ ...brief, business: event.target.value })
          }
        />
      </label>
      <div className="brief-actions">
        <Button type="button" variant="ghost" onClick={onBack}>
          <ArrowLeft size={16} /> Edit request
        </Button>
        <Button type="submit" disabled={!hasText}>
          <Sparkles size={16} /> Create poster
        </Button>
      </div>
    </form>
  );
}
