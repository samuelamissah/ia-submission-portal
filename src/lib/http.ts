import { NextResponse } from "next/server";
import { EnvError } from "./env";
import { SubmissionError } from "./submission-service";

/** Map domain errors to consistent HTTP responses for the submission APIs. */
export function submissionErrorResponse(err: unknown) {
  if (err instanceof EnvError) {
    return NextResponse.json(
      { error: "The portal is not fully configured. Please contact the administrator." },
      { status: 503 },
    );
  }
  if (err instanceof SubmissionError) {
    const status =
      err.code === "DUPLICATE" || err.code === "LOCKED"
        ? 409
        : err.code === "CLOSED"
          ? 403
          : err.code === "EXPIRED"
            ? 410
            : err.code === "CONFIG"
              ? 503
              : err.code === "STORAGE" || err.code === "DB"
                ? 500
                : 400;
    return NextResponse.json(
      {
        error: err.message,
        code: err.code,
        errors: err.field ? { [err.field]: err.message } : undefined,
      },
      { status },
    );
  }
  console.error("Unexpected submission error:", err);
  return NextResponse.json(
    { error: "Something went wrong while processing your submission. Please try again." },
    { status: 500 },
  );
}
