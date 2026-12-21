import type { AgentInput, ErrorCode, Snapshot } from "./types";

// A network chunk may end halfway through an event or contain several events.
export async function streamReply(
  input: AgentInput,
  update: (snapshot: Snapshot) => void,
): Promise<ErrorCode | null> {
  const signal = AbortSignal.timeout(485_000);
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal,
    });
    if (response.status === 401) return "session_expired";
    if (response.status === 400) return "bad_prompt";
    if (!response.ok || !response.body) return "network";
    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();
    let buffer = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) return "network";
        buffer += value;
        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          const event = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const snapshot: Snapshot = JSON.parse(event.slice("data: ".length));
          update(snapshot);
          if (
            snapshot.status === "completed" ||
            snapshot.status === "failed" ||
            snapshot.status === "waiting"
          )
            return null;
          boundary = buffer.indexOf("\n\n");
        }
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  } catch {
    return signal.aborted ? "timeout" : "network";
  }
}
