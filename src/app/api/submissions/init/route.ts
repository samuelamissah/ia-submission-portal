import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { getSettings, submissionWindow } from "@/lib/settings";
import { formatDeadline } from "@/lib/format";
import { submissionFieldsSchema, fieldErrors } from "@/lib/validation";
import { initUpload } from "@/lib/submission-service";
import { getClientIp } from "@/lib/security";
import { sharedRateLimit, STUDENT_ID_LIMIT, tooManyMessage } from "@/lib/rate-limit";
import { normalizeStudentId } from "@/lib/utils";
import { submissionErrorResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const env = getServerEnv();
    const ip = getClientIp(request.headers);

    // Per IP. Kept generous: many students share one campus Wi-Fi address.
    const limit = await sharedRateLimit(
      `ip:${ip}`,
      env.RATE_LIMIT_MAX_SUBMISSIONS,
      env.RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!limit.allowed) return tooMany(limit.retryAfterSeconds);

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const parsed = submissionFieldsSchema.safeParse({
      fullName: body.fullName,
      studentId: body.studentId,
      email: body.email,
      course: body.course,
      studentCategory: body.studentCategory,
    });
    if (!parsed.success) {
      return NextResponse.json({ errors: fieldErrors(parsed.error) }, { status: 400 });
    }

    // Per student ID, whatever the network.
    const idLimit = await sharedRateLimit(
      `sid:${normalizeStudentId(parsed.data.studentId)}`,
      STUDENT_ID_LIMIT.max,
      STUDENT_ID_LIMIT.windowSeconds,
    );
    if (!idLimit.allowed) return tooMany(idLimit.retryAfterSeconds);

    const settings = await getSettings();
    const window = submissionWindow(settings);
    if (!window.accepting) {
      return NextResponse.json(
        {
          error:
            window.reason === "deadline"
              ? `The submission deadline (${formatDeadline(window.deadline)}) has passed. Submissions are no longer accepted.`
              : window.reason === "late_deadline"
                ? `Late submissions closed at ${formatDeadline(window.lateDeadline)}.`
                : window.reason === "late_not_open"
                  ? `The deadline has passed. Late submissions open at ${formatDeadline(window.lateOpensAt)}.`
                : "Submissions are currently closed. Please contact your course administrator.",
          code: "CLOSED",
        },
        { status: 403 },
      );
    }

    // After the deadline, inside the late window: accepted but marked late.
    const late = window.late ? { deadline: window.deadline } : undefined;

    const result = await initUpload({
      fields: parsed.data,
      fileName: String(body.fileName ?? ""),
      fileSize: Number(body.fileSize ?? 0),
      fileType: String(body.fileType ?? ""),
      maxUploadBytes: settings.maxUploadMb * 1024 * 1024,
      replacePrevious: body.replacePrevious === true,
      previousReference: typeof body.previousReference === "string" ? body.previousReference : "",
      late,
    });

    return NextResponse.json({
      token: result.token,
      uploadUrl: result.uploadUrl,
      uploadToken: result.uploadToken,
      storagePath: result.storagePath,
      contentType: result.contentType,
    });
  } catch (err) {
    return submissionErrorResponse(err);
  }
}

function tooMany(retryAfterSeconds: number) {
  return NextResponse.json(
    { error: tooManyMessage(retryAfterSeconds), code: "RATE_LIMIT" },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}
