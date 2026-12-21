import {
  AgentRequestError,
  createFalClient,
  isAgentStopped,
  type AgentClient,
  type AgentMessage,
  type AgentRequest,
  type AgentResponseView,
} from "@fal-ai/client";
import { businessSkillEnabled, defaultImageModel, falKey } from "./env";
import { businessSkill } from "./business-skill.mjs";
import { activityFrom } from "./activity";
import { imageRouting } from "./image-routing";
import { falDownloadUrl } from "./download";
import { open, seal } from "./tokens";
import { posterFormats } from "../poster";
import {
  initialSnapshot,
  type AgentInput,
  type AgentProvider,
  type ErrorCode,
  type Snapshot,
} from "./types";

// Let the same agent that sees the conversation decide what is missing.
// This check comes before model selection, including on edits and poster art.
const clarificationInstructions = [
  "Before choosing a model or calling a media tool, decide what the user wants to do with the result. Use the current request, relevant conversation, attached image and any answers already given.",
  "Check whether the user could use the result as requested without filling in missing facts. Assume they want a finished piece unless they ask for a template, background, sample or draft.",
  "Pause for a structured clarification if competing interpretations would produce different deliverables or the result depends on missing facts. Never silently substitute a blank design, invent real details, leave placeholders or ask for essential information after generating.",
  "Ask only for missing essentials in one group of up to three short questions in the user's language. Combine related facts. Use free text (allow_text: true) for exact content such as names, wording, dates or locations. Offer tailored clickable choices for decisions, with a custom answer when useful.",
  "When relevant, let the user explicitly choose to leave wording blank or supply it later. Respect that choice. Never ask for facts the user has supplied, excluded or asked you to invent.",
  "Use the SDK clarification request and wait for the answers before generating anything. A question in ordinary chat text is insufficient. Apply the answers to the original goal and preserve exact wording.",
  "If the request is usable as given, proceed directly. A clear visual subject is enough for a standalone image. Choose sensible defaults for optional creative choices. For an edit, keep everything outside the requested change intact.",
].join("\n");

function editScope(conversationId: string, falConversationId: string) {
  return JSON.stringify(["edit-image", conversationId, falConversationId]);
}

function mediaFrom(
  response: AgentResponseView,
  conversationId: string,
): Snapshot["media"] {
  const artifacts = response.final_artifacts.length
    ? response.final_artifacts
    : response.artifacts;
  return artifacts.flatMap(({ id, media_type: type, files }) => {
    if (type !== "image" && type !== "video") return [];
    const file = files?.find(
      (file) =>
        file.mime_type.startsWith(type + "/") &&
        file.url.startsWith("https://"),
    );
    return file
      ? [
          {
            type,
            url: file.url,
            downloadUrl: falDownloadUrl(file.url),
            editToken:
              type === "image"
                ? seal(
                    id,
                    editScope(conversationId, response.fal.conversation_id),
                  )
                : undefined,
          },
        ]
      : [];
  });
}

const titleLine = /^Result title:[ \t]*(.+)$/gim;
const draftLine = /^Result draft:[ \t]*(.+)$/gim;
const sentences = new Intl.Segmenter(undefined, { granularity: "sentence" });

// A price printed on the artwork is valid content. Filter statements about
// running the generation, not currency symbols or prices in isolation.
function providerDetails(line: string) {
  const service = /\b(?:runs?|generations?|models?|requests?|jobs?|renders?)\b/i;
  const payment = /\b(?:paid|costs?|priced?|pricing|billed|charged?|credits?|fees?)\b/i;
  const billing = /\b(?:per (?:image|generation|run)|generation credits?|credit balance|billing|estimated cost|cost estimate|you(?: were|['’]ll be) charged)\b/i;
  const model = /\b(?:fal-ai\/|openai\/|flux(?:\.1)? (?:schnell|dev)|nano banana|gpt[- ]image)\b/i;
  return model.test(line) || billing.test(line) || (service.test(line) && payment.test(line));
}

function resultCaption(value: string) {
  const pending =
    /\b(?:on (?:its|the) way|in progress|queued|being (?:made|created|generated|rendered)|waiting for (?:your|you to)|(?:awaiting|pending|needs?) (?:your )?approval|before (?:i|we) (?:create|generate|start)|(?:once|after) you (?:approve|confirm)|i(?:['’]m| am) (?:making|creating|generating)|i(?:['’]ll| will) (?:make|create|generate))\b/i;
  const generic =
    /^(?:your (?:image|video|results?) (?:is|are) ready|done|here[’']s a first draft based on your request)[.!]?$/i;

  const kept: string[] = [];
  for (const { segment } of sentences.segment(value)) {
    // Convert a progress update only once we actually have the media.
    const line = segment.trim().replace(
      /^Your (.{1,100}?) is on (?:its|the) way(?=[,.!]|$)/i,
      "Here’s your $1",
    );
    if (!line || providerDetails(line) || pending.test(line) || generic.test(line))
      continue;
    kept.push(line);
    if (kept.length === 3) break;
  }
  return kept.join(" ");
}

function messageText(message: AgentMessage) {
  return message.content
    .filter((part) => part.type === "output_text")
    .map((part) => part.text)
    .join("\n");
}

function completionText(response: AgentResponseView, media: Snapshot["media"]) {
  // A "completed" assistant message can be part of an earlier planning turn.
  // Only use captions that the response lists after the delivered media.
  const lastArtifact = response.output.findLastIndex(
    (item) =>
      item.type === "fal.artifact" &&
      item.files?.some((file) => media.some(({ url }) => url === file.url)),
  );
  const message = (media.length && lastArtifact === -1
    ? []
    : response.output.slice(lastArtifact + 1))
    .findLast((item) => item.type === "message" && item.status === "completed");
  const text =
    message?.type === "message"
      ? messageText(message).replace(titleLine, "").replace(draftLine, "").trim()
      : "";

  if (!media.length) {
    return [...sentences.segment(text)]
      .filter(({ segment }) => !providerDetails(segment))
      .map(({ segment }) => segment)
      .join("").trim();
  }

  // Some runs end at the media tool. Use the prepared handoff only after
  // a result has successfully arrived, and keep progress text out of it.
  const messages = response.output.flatMap((item) =>
    item.type === "message" && item.status === "completed"
      ? [messageText(item)]
      : [],
  );
  const draft = messages
    .flatMap((message) => [...message.matchAll(draftLine)])
    .at(-1)?.[1]
    .trim();
  const title = messages
    .flatMap((message) => [...message.matchAll(titleLine)])
    .at(-1)?.[1]
    .trim()
    .replace(/[.!]+$/, "");
  const hasImage = media.some(({ type }) => type === "image");
  const description =
    resultCaption(text) ||
    resultCaption(draft ?? "") ||
    (title && title.length <= 100 ? resultCaption(`Here’s your ${title}.`) : "");
  const introduction =
    description ||
    (hasImage ? "I’ve created the image for you." : "Your video is ready.");
  const nextStep = hasImage
    ? "Choose Edit image to change a detail."
    : "You can play it here or download a copy.";
  const parts = [...sentences.segment(introduction)];
  if (parts.length >= 2) {
    return parts.slice(0, 3).map(({ segment }) => segment).join("").trim();
  }
  return `${introduction}${/[.!?]$/.test(introduction) ? "" : "."} ${nextStep}`;
}

// Bind answers to the app's original turn, separately from conversation tokens.
function inputScope(input: AgentInput) {
  return JSON.stringify(["input", input.conversationId, input.responseId]);
}

async function* resume(
  agent: AgentClient,
  submission: NonNullable<AgentInput["submission"]>,
  scope: string,
  options: {
    signal: AbortSignal;
    idempotencyKey: string;
  },
) {
  const ids = open(submission.token, scope);
  if (!ids) {
    throw new Error("Invalid Agent input token");
  }
  const [responseId, requestId] = JSON.parse(ids) as [string, string];
  const snapshot = await agent.responses.answer(
    responseId,
    {
      input_request_id: requestId,
      answer: submission.answer,
    },
    options,
  );
  yield snapshot;
  if (!isAgentStopped(snapshot)) {
    yield* agent.responses.stream(responseId, { signal: options.signal });
  }
}

export const falProvider: AgentProvider = {
  async *stream(input, signal) {
    const base = initialSnapshot(input);
    yield base;

    const conversation =
      input.continuation && open(input.continuation, input.conversationId);
    if (input.continuation && !conversation) {
      yield { ...base, status: "failed", error: "bad_prompt" };
      return;
    }
    const sourceId =
      input.editSource && conversation
        ? open(input.editSource, editScope(input.conversationId, conversation))
        : null;
    if (input.editSource && !sourceId) {
      yield { ...base, status: "failed", error: "image_reference" };
      return;
    }

    const deadline = AbortSignal.timeout(480_000);
    const agent = createFalClient({ credentials: falKey() }).agent;
    const options = {
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
      idempotencyKey: input.attemptId ?? input.responseId,
    };

    try {
      const instruction =
        input.mode === "auto"
          ? "Choose image or video based on the request and prior context."
          : `Use ${input.mode} as the output format for this request.`;
      const poster = input.poster;
      const routing = imageRouting(
        defaultImageModel(),
        !poster && input.mode !== "video",
      );
      const replyInstructions = [
        clarificationInstructions,
        "Only when the request is ready, follow these generation instructions.",
        instruction,
        ...(input.mode !== "video" && !sourceId ? [routing.instruction] : []),
        "When asked to modify an existing image, use the specified image as an input to fal-ai/nano-banana/edit. If an image artifact is attached, edit that exact image. Preserve everything the user did not ask to change. Return one edited image and leave the original intact.",
        "For both draft and final captions, speak to the person using the finished artwork in their language. Never mention generation costs, credits, past runs, billing, model names, tool settings, approvals or progress. Preserve exact prices and wording the user wants in the artwork.",
        "When the brief is clear and immediately before calling the media tool, include a single line starting with 'Result draft:' followed by two short sentences ready to show only on success. Name the deliverable and mention one choice from the brief or a relevant refinement. Avoid claiming specific details you cannot verify.",
        "After the media comes back, write a fresh user-facing reply in two or three short sentences without a label. Lead with what you made for this request. Describe a choice that serves the user's goal, or for an edit, say what changed. If useful, suggest one concrete refinement tied to the result. Ground the reply in the brief and what the result confirms. Avoid generic status copy, approval updates, and claims about details you cannot verify.",
        "If a media tool fails, stop and reply exactly 'Generation failed.' Forma will show the recovery message.",
        "Keep model names and technical settings out of the reply unless the user asks about them. Never start another generation without a request.",
      ].join("\n");
      const request = poster
        ? `The user has already chosen the format and wording of an editable poster. Forma adds that text separately. Only clarify the visual subject if needed. Create one photo for the ${posterFormats[poster.format].ratio} artwork panel without lettering, logos or graphic layouts.\nPoster idea: ${input.prompt}\nPoster text for visual context: ${[poster.business, poster.headline].filter(Boolean).join(" / ")}`
        : input.prompt;
      const instructions = `${replyInstructions}\n\nUser request:\n${request}`;
      const agentInput: AgentRequest["input"] = sourceId
        ? [
            {
              role: "user",
              content: [
                { type: "input_text", text: instructions },
                {
                  type: "fal.input_artifact",
                  artifact_id: sourceId,
                  revision: 1,
                },
              ],
            },
          ]
        : instructions;
      const snapshots = input.submission
        ? resume(agent, input.submission, inputScope(input), options)
        : agent.stream(
            {
              ...(conversation ? { conversation } : {}),
              fal: {
                on_ambiguity: "ask",
                ...(businessSkillEnabled() && { skills: [businessSkill.name] }),
                generation_settings_overrides:
                  input.mode === "video" || sourceId
                    ? { reviewBeforeGenerating: false }
                    : routing.settings,
              },
              input: agentInput,
            },
            options,
          );

      for await (const response of snapshots) {
        const snapshot = {
          ...base,
          continuation: seal(
            response.fal.conversation_id,
            input.conversationId,
          ),
          activity: activityFrom(response),
        };
        if (response.fal.pending_submission) {
          yield {
            ...snapshot,
            status: "failed",
            error: "network",
          };
          return;
        }
        const pending = response.pending_inputs[0];
        if (pending) {
          const token = seal(
            JSON.stringify([response.id, pending.id]),
            inputScope(input),
          );
          yield {
            ...snapshot,
            status: "waiting",
            clarification:
              pending.kind === "clarification"
                ? {
                    token,
                    prompt: pending.prompt,
                    kind: "clarification",
                    questions: pending.questions,
                  }
                : {
                    token,
                    prompt: pending.prompt,
                    kind: "approval",
                    choices: pending.accepted_answers,
                  },
          };
          return;
        }
        if (
          input.submission?.answer.kind === "approval" &&
          input.submission.answer.decision === "reject"
        ) {
          yield {
            ...snapshot,
            status: "completed",
            text: "Generation cancelled.",
          };
          return;
        }
        if (
          response.status === "failed" ||
          response.status === "incomplete" ||
          response.status === "cancelled"
        ) {
          yield {
            ...snapshot,
            status: "failed",
            error: "generation",
          };
          return;
        }

        const status =
          response.status === "in_progress" ? "running" : response.status;
        const media = mediaFrom(response, input.conversationId);
        const text =
          status === "completed" ? completionText(response, media) : "";
        if (status === "completed" && !media.length) {
          // A completed agent turn can still contain a failed generation tool call.
          const failedOperation = response.output.some(
            (item) => item.type === "fal.operation" && item.status === "failed",
          );
          const failedTool = response.fal.activities?.some((step) => {
            if (step.kind !== "tool") return false;
            const { output } = step;
            return (
              output &&
              typeof output === "object" &&
              (("error" in output && Boolean(output.error)) ||
                ("isError" in output && output.isError === true))
            );
          });
          if (
            response.error ||
            failedOperation ||
            failedTool ||
            !text ||
            /^generation failed[.!]?$/i.test(text) ||
            /\brequest was rejected before it ran\b/i.test(text)
          ) {
            yield { ...snapshot, status: "failed", error: "generation" };
            return;
          }
        }
        yield {
          ...snapshot,
          status,
          text:
            status === "completed"
              ? text
              : status === "running"
                ? "This can take a moment."
                : base.text,
          media,
        };
      }
    } catch (error) {
      if (signal?.aborted) return;
      let code: ErrorCode = "generation";
      if (deadline.aborted) code = "timeout";
      else if (error instanceof AgentRequestError) {
        if (!error.status || error.status >= 500) code = "network";
        else if (error.status === 401 || error.status === 403)
          code = "provider_access";
        else if (error.status === 429) code = "rate_limit";
        else if (error.status === 400 || error.status === 422)
          code = "bad_prompt";
      }
      yield { ...base, status: "failed", error: code };
    }
  },
};
