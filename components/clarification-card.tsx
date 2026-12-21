import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "./ui/button";
import type { AgentAnswer, Clarification } from "@/lib/agent/types";

type Question = Extract<
  Clarification,
  { kind: "clarification" }
>["questions"][number];
type Responses = Extract<AgentAnswer, { kind: "answers" }>["answers"];

export function ClarificationCard({
  request,
  busy,
  onAnswer,
}: {
  request: Clarification;
  busy: boolean;
  onAnswer: (answer: AgentAnswer) => void;
}) {
  const [choices, setChoices] = useState<Record<string, string[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const questions = request.kind === "clarification" ? request.questions : [];
  const answers: Responses = questions.map((question) => ({
    question_id: question.id,
    selected_option_ids: choices[question.id] ?? [],
    text: notes[question.id]?.trim() || undefined,
  }));
  function goTo(index: number) {
    setStep(index);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.closest("form")?.scrollIntoView({ block: "nearest" });
    });
  }

  function toggle(question: Question, id: string) {
    const selected = choices[question.id] ?? [];
    const next = selected.includes(id)
      ? selected.filter((option) => option !== id)
      : question.multiple
        ? [...selected, id]
        : [id];
    setChoices({ ...choices, [question.id]: next });
  }

  if (request.kind === "approval") {
    return (
      <div className="brief-card">
        <h2>Ready to create?</h2>
        {request.prompt && (
          <p className="brief-hint">{request.prompt}</p>
        )}
        <div className="brief-actions">
          {request.choices.includes("reject") && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => onAnswer({ kind: "approval", decision: "reject" })}
            >
              Cancel generation
            </Button>
          )}
          {request.choices.includes("approve") && (
            <Button
              type="button"
              disabled={busy}
              onClick={() =>
                onAnswer({ kind: "approval", decision: "approve" })
              }
            >
              Generate
            </Button>
          )}
        </div>
      </div>
    );
  }
  const question = questions[step];
  if (!question) return null;
  const answer = answers[step];
  const answered = Boolean(answer.selected_option_ids.length || answer.text);
  const last = step === questions.length - 1;

  return (
    <form
      className="brief-card"
      onSubmit={(event) => {
        event.preventDefault();
        if (!answered || busy) return;
        if (last) onAnswer({ kind: "answers", answers });
        else goTo(step + 1);
      }}
    >
      {questions.length > 1 && (
        <div className="question-progress">
          Question {step + 1} of {questions.length}
          <progress value={step + 1} max={questions.length} aria-label="Question" />
        </div>
      )}
      {step === 0 && request.prompt &&
        !questions.some((item) => item.text === request.prompt) && (
          <p className="brief-hint">{request.prompt}</p>
        )}
      <h2 className="question-title" ref={heading} tabIndex={-1}>
        {question.text}
      </h2>
      {question.options.length > 0 && (
        <fieldset className="answer-list">
          <legend>{question.multiple ? "Choose all that apply" : "Choose one"}</legend>
          {question.options.map((option) => {
            const selected = choices[question.id]?.includes(option.id) ?? false;
            return (
              <Button
                key={option.id}
                type="button"
                variant="outline"
                className="answer-option"
                aria-pressed={selected}
                disabled={busy}
                onClick={() => toggle(question, option.id)}
              >
                <span className={question.multiple ? "check-box" : "check-circle"}>
                  {selected && <Check size={13} />}
                </span>
                <span>
                  {option.label}
                  {option.description && <small>{option.description}</small>}
                </span>
              </Button>
            );
          })}
        </fieldset>
      )}
      {question.allow_text && (
        <label>
          {question.options.length ? "Or add your own answer" : "Your answer"}
          <input
            type="text"
            maxLength={300}
            disabled={busy}
            value={notes[question.id] ?? ""}
            onChange={(event) =>
              setNotes({ ...notes, [question.id]: event.target.value })
            }
          />
        </label>
      )}
      <div className="brief-actions">
        {step > 0 && (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => goTo(step - 1)}>
            <ArrowLeft size={16} /> Back
          </Button>
        )}
        <Button type="submit" disabled={!answered || busy}>
          {last ? "Continue" : "Next"} <ArrowRight size={16} />
        </Button>
      </div>
    </form>
  );
}
