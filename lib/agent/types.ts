import type { AgentAnswer, AgentQuestion } from "@fal-ai/client";
import type { PosterBrief } from "../poster";

export type { AgentAnswer };
export type Clarification = {
  token: string;
  prompt: string;
} & (
  | { kind: "clarification"; questions: AgentQuestion[] }
  | { kind: "approval"; choices: ("approve" | "reject")[] }
);

export type MediaType = "image" | "video";
export type OutputMode = MediaType | "auto";
export type ErrorCode =
  | "session_expired"
  | "bad_prompt"
  | "timeout"
  | "network"
  | "generation"
  | "provider_access"
  | "rate_limit"
  | "image_reference"
  | "input_required";
export type AgentInput = {
  prompt: string;
  mode: OutputMode;
  conversationId: string;
  responseId: string;
  attemptId?: string;
  continuation?: string;
  poster?: PosterBrief;
  editSource?: string;
  submission?: { token: string; answer: AgentAnswer };
};
export type ActivityStep = {
  label: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
};
export type Snapshot = {
  conversationId: string;
  responseId: string;
  text: string;
  status: "queued" | "running" | "waiting" | "completed" | "failed";
  clarification?: Clarification;
  activity?: ActivityStep[];
  media: {
    type: MediaType;
    url: string;
    downloadUrl?: string;
    editToken?: string;
  }[];
  error: ErrorCode | null;
  continuation?: string;
};
export interface AgentProvider {
  stream(input: AgentInput, signal?: AbortSignal): AsyncIterable<Snapshot>;
}
export function initialSnapshot(input: AgentInput): Snapshot {
  return {
    conversationId: input.conversationId,
    responseId: input.responseId,
    text: "Waiting to start…",
    status: "queued",
    media: [],
    error: null,
  };
}
