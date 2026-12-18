import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { getSettings, submissionWindow } from "@/lib/settings";
import { formatDeadline } from "@/lib/format";
import { submissionFieldsSchema, fieldErrors } from "@/lib/validation";
import { initUpload } from "@/lib/submission-service";
import { getClientIp, rateLimit } from "@/lib/security";
import { submissionErrorResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const env = getServerEnv();
    const ip = getClientIp(request.headers);

    const limit = rateLimit(
      `submit:${ip}`,
      env.RATE_LIMIT_MAX_SUBMISSIONS,
      env.RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many submission attempts. Please try again in ${limit.retryAfterSeconds} seconds.`,
        },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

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

    const settings = await getSettings();
    const window = submissionWindow(settings);
    if (!window.accepting) {
      return NextResponse.json(
        {
          error:
            window.reason === "deadline"
              ? `The submission deadline (${formatDeadline(window.deadline)}) has passed. Submissions are no longer accepted.`
              : "Submissions are currently closed. Please contact your course administrator.",
          code: "CLOSED",
        },
        { status: 403 },
      );
    }

    const result = await initUpload({
      fields: parsed.data,
      fileName: String(body.fileName ?? ""),
      fileSize: Number(body.fileSize ?? 0),
      fileType: String(body.fileType ?? ""),
      maxUploadBytes: settings.maxUploadMb * 1024 * 1024,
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
