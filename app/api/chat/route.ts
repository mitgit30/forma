import type { NextRequest } from "next/server";
import { hasAccess, sessionCookie } from "@/lib/reviewer";
import { getProvider } from "@/lib/agent/provider";
import { initialSnapshot, type AgentInput } from "@/lib/agent/types";
import { isPosterBrief } from "@/lib/poster";

function isAnswerSubmission(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const { token, answer } = value as Record<string, unknown>;
  if (
    typeof token !== "string" ||
    token.length > 1000 ||
    !answer ||
    typeof answer !== "object"
  )
    return false;
  const { kind, decision, answers } = answer as Record<string, unknown>;
  if (kind === "approval")
    return decision === "approve" || decision === "reject";
  return (
    kind === "answers" &&
    Array.isArray(answers) &&
    answers.length > 0 &&
    answers.length <= 10 &&
    answers.every(
      (item) =>
        item &&
        typeof item.question_id === "string" &&
        item.question_id.length <= 200 &&
        Array.isArray(item.selected_option_ids) &&
        item.selected_option_ids.length <= 12 &&
        item.selected_option_ids.every(
          (id: unknown) => typeof id === "string" && id.length <= 200,
        ) &&
        (item.text === undefined ||
          (typeof item.text === "string" && item.text.length <= 300)) &&
        (item.selected_option_ids.length > 0 || item.text?.trim()),
    )
  );
}

export async function POST(request: NextRequest) {
  if (!hasAccess(request.cookies.get(sessionCookie)?.value))
    return new Response(null, { status: 401 });
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const body = await request.json().catch(() => null);
  if (
    !body ||
    typeof body.prompt !== "string" ||
    !body.prompt.trim() ||
    body.prompt.length > 2000 ||
    !["auto", "image", "video"].includes(body.mode) ||
    typeof body.conversationId !== "string" ||
    !body.conversationId ||
    typeof body.responseId !== "string" ||
    !body.responseId ||
    (body.editSource !== undefined &&
      (typeof body.editSource !== "string" ||
        !body.editSource ||
        body.editSource.length > 1000 ||
        body.mode !== "image" ||
        body.poster !== undefined)) ||
    (body.submission !== undefined && !isAnswerSubmission(body.submission)) ||
    (body.poster !== undefined &&
      (body.mode !== "image" || !isPosterBrief(body.poster))) ||
    (body.attemptId !== undefined &&
      (typeof body.attemptId !== "string" || body.attemptId.length > 100)) ||
    (body.continuation !== undefined &&
      (typeof body.continuation !== "string" ||
        body.continuation.length > 1000))
  ) {
    return Response.json({ error: "bad_prompt" }, { status: 400 });
  }
  const input: AgentInput = { ...body, prompt: body.prompt.trim() };
  const disconnect = new AbortController();
  const signal = AbortSignal.any([request.signal, disconnect.signal]);
  const iterator = getProvider().stream(input, signal)[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await iterator.next();
        if (signal.aborted) return;
        if (done) controller.close();
        else
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(value)}\n\n`),
          );
      } catch {
        if (signal.aborted) return;
        const failure = {
          ...initialSnapshot(input),
          status: "failed",
          text: "",
          error: "generation",
        };
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(failure)}\n\n`),
        );
        controller.close();
      }
    },
    async cancel() {
      disconnect.abort();
      await iterator.return?.();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
