import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { findActiveSubmission } from "@/lib/submission-service";
import { getClientIp } from "@/lib/security";
import { sharedRateLimit, tooManyMessage } from "@/lib/rate-limit";
import { normalizeStudentId } from "@/lib/utils";
import { submissionFieldsSchema } from "@/lib/validation";
import { submissionErrorResponse } from "@/lib/http";
import { getSettings, submissionWindow } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const checkSchema = z.object({
  studentId: submissionFieldsSchema.shape.studentId,
});

// Separate from the submission limits, so typing an ID never uses up a student's
// attempts. High because students on campus Wi-Fi share one address.
const CHECK_LIMIT = { max: 300, windowSeconds: 600 };

/**
 * Early hint for the form: has this Student ID already submitted?
 * Returns only yes/no. The init route and the database still enforce it.
 */
export async function POST(request: NextRequest) {
  try {
    const parsed = checkSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const limit = await sharedRateLimit(
      `check:${getClientIp(request.headers)}`,
      CHECK_LIMIT.max,
      CHECK_LIMIT.windowSeconds,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: tooManyMessage(limit.retryAfterSeconds), code: "RATE_LIMIT" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const active = await findActiveSubmission(normalizeStudentId(parsed.data.studentId));
    if (!active) return NextResponse.json({ alreadySubmitted: false, locked: false });
    // In the late window an on-time submission can no longer be replaced.
    const window = submissionWindow(await getSettings());
    const locked = window.accepting && window.late && !active.isLate;
    return NextResponse.json({ alreadySubmitted: true, locked });
  } catch (err) {
    return submissionErrorResponse(err);
  }
}
