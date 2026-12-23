import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { finalizeUpload } from "@/lib/submission-service";
import { getClientIp } from "@/lib/security";
import { submissionErrorResponse } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    getServerEnv();
    const ip = getClientIp(request.headers);

    const body = (await request.json().catch(() => null)) as { token?: string } | null;
    if (!body?.token || typeof body.token !== "string") {
      return NextResponse.json({ error: "Missing upload session." }, { status: 400 });
    }

    const settings = await getSettings();
    if (!settings.submissionsOpen) {
      return NextResponse.json(
        {
          error: "Submissions are currently closed. Please contact your course administrator.",
          code: "CLOSED",
        },
        { status: 403 },
      );
    }

    const result = await finalizeUpload({
      token: body.token,
      maxUploadBytes: settings.maxUploadMb * 1024 * 1024,
      deadline: settings.submissionDeadline,
      lateOpensAt: settings.lateSubmissionsOpen ? settings.lateOpensAt : null,
      lateDeadline: settings.lateSubmissionsOpen ? settings.lateDeadline : null,
      ip,
      userAgent: request.headers.get("user-agent") ?? "",
    });

    return NextResponse.json(
      {
        submission: {
          reference: result.submission.reference,
          studentName: result.submission.student_name,
          studentId: result.submission.student_id,
          studentEmail: result.submission.student_email,
          course: result.submission.course,
          studentCategory: result.submission.student_category,
          categoryCode: result.submission.category_code,
          originalFilename: result.submission.original_filename,
          createdAt: result.submission.created_at,
        },
        replacedReference: result.replaced?.reference ?? null,
        late: result.submission.is_late === true,
        emailStatus: result.emailStatus,
      },
      { status: 201 },
    );
  } catch (err) {
    return submissionErrorResponse(err);
  }
}
