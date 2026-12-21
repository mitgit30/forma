import {
  Activity,
  Check,
  CircleAlert,
  PencilLine,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Button } from "./ui/button";
import { PosterResult } from "./poster-result";
import { MediaDownload } from "./media-download";
import { ImagePreview } from "./image-preview";
import { ClarificationCard } from "./clarification-card";
import { errorMessages } from "@/lib/agent/errors";
import type { AgentAnswer, AgentInput, Snapshot } from "@/lib/agent/types";

type Props = {
  input: AgentInput;
  reply: Snapshot;
  busy: boolean;
  onRetry: () => void;
  onAnswer: (answer: AgentAnswer) => void;
  onEdit: (media: Snapshot["media"][number]) => void;
  canEdit: boolean;
};

const activityStatus = {
  queued: "Queued",
  running: "In progress",
  completed: "Done",
  failed: "Interrupted",
  cancelled: "Cancelled",
};

function ActivityDetails({ reply }: { reply: Snapshot }) {
  if (!reply.activity?.length) return null;
  return (
    <details className="agent-activity" open={reply.status === "running"}>
      <summary>
        <Activity size={15} /> Activity
      </summary>
      <ul aria-label="Generation steps">
        {reply.activity.map((step) => (
          <li key={step.label}>
            {step.status === "completed" && (
              <Check size={14} aria-hidden="true" />
            )}
            <span>{step.label}</span>
            <small>{activityStatus[step.status]}</small>
          </li>
        ))}
      </ul>
    </details>
  );
}

function GenerationPreview({ input, reply }: Pick<Props, "input" | "reply">) {
  const activeStep = reply.activity?.findLast(
    (step) => step.status === "running",
  );
  const title =
    reply.status === "queued"
      ? "Request received"
      : activeStep?.label ??
        (input.editSource ? "Editing your image" : "Working on your request");

  return (
    <div className="generation-preview">
      <div className="generation-preview-status">
        <Sparkles size={19} aria-hidden="true" />
        <div>
          <strong>{title}</strong>
          <p>{reply.text}</p>
        </div>
      </div>
      <div className="generation-preview-canvas" aria-hidden="true" />
    </div>
  );
}

export function AgentReply({
  input,
  reply,
  busy,
  onRetry,
  onAnswer,
  onEdit,
  canEdit,
}: Props) {
  const posterImage =
    input.poster && reply.media.find((media) => media.type === "image");
  return (
    <div aria-live="polite">
      <ActivityDetails reply={reply} />
      {reply.status === "waiting" && reply.clarification ? (
        <ClarificationCard
          key={reply.clarification.token}
          request={reply.clarification}
          busy={busy}
          onAnswer={onAnswer}
        />
      ) : reply.status === "failed" ? (
        <div className="feedback">
          <CircleAlert size={19} />
          <div>
            <strong>Generation interrupted</strong>
            <p>{errorMessages[reply.error ?? "generation"]}</p>
              {reply.error === "session_expired" && (
                <a className="mr-4 underline" href="/login" target="_blank" rel="noopener">
                  Sign in again
                </a>
              )}
            {reply.error === "input_required" && reply.text && (
              <p>{reply.text}</p>
            )}
            {reply.error !== "input_required" &&
              reply.error !== "provider_access" && (
                <Button
                  variant="outline"
                  className="small-button"
                  disabled={busy}
                  onClick={onRetry}
                >
                  <RotateCcw size={14} />
                  Retry
                </Button>
              )}
          </div>
        </div>
      ) : reply.status === "completed" ? (
        <>
          {input.poster && posterImage ? (
            <>
              <p>
                {input.poster.business
                  ? `Here’s the poster for ${input.poster.business}.`
                  : "Here’s your poster."}{" "}
                You can edit the text before downloading.
              </p>
              <PosterResult
                key={posterImage.url}
                url={posterImage.url}
                downloadUrl={posterImage.downloadUrl}
                brief={input.poster}
              />
            </>
          ) : (
            <>
              {reply.text && <p>{reply.text}</p>}
              {reply.media.map((media) => (
                <div
                  key={media.url}
                  className={
                    media.type === "image" ? "result image-result" : "result"
                  }
                >
                  {media.type === "video" ? (
                    <video
                      src={media.url}
                      controls
                      playsInline
                      preload="metadata"
                      aria-label={input.prompt}
                    />
                  ) : (
                    <ImagePreview media={media} description={input.prompt} />
                  )}
                  <div className="result-foot">
                    <span>
                      {input.editSource
                        ? "Edited image"
                        : media.type === "image"
                          ? "Image result"
                          : "Video result"}
                    </span>
                    <div className="result-actions">
                      {media.type === "image" && media.editToken && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="small-button"
                          disabled={!canEdit}
                          onClick={() => onEdit(media)}
                        >
                          <PencilLine size={15} /> Edit image
                        </Button>
                      )}
                      <MediaDownload media={media} />
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      ) : (
        <GenerationPreview input={input} reply={reply} />
      )}
    </div>
  );
}
