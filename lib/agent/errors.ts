import type { ErrorCode } from "./types";

export const downloadError = "Forma couldn’t download this file. Try again.";

export const posterExportError =
  "Forma couldn’t prepare the poster for download.";

export const errorMessages: Record<ErrorCode, string> = {
  session_expired: "Your session expired. Sign in again in a new tab, then retry here.",
  image_reference:
    "That image couldn’t be opened for editing. Select Edit image on the original result and try again.",
  bad_prompt:
    "Describe what you want to create in 1–2,000 characters, then try again.",
  timeout: "This generation took too long. Try again in a moment.",
  network:
    "The connection was interrupted. Check your connection and try again.",
  generation:
    "The studio couldn’t finish this generation. Try again or adjust your prompt.",
  provider_access: "The studio can’t access the generation service right now.",
  rate_limit: "The generation service is busy. Try again in a moment.",
  input_required:
    "The agent paused for more input. Try a new chat with more detail in your request.",
};
