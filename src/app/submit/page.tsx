import { StudentShell } from "@/components/public/site-shell";
import { ToolTitle } from "@/components/portal/portal-shell";
import { SubmissionForm } from "@/components/student/submission-form";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSettings, submissionWindow } from "@/lib/settings";
import { isServerConfigured } from "@/lib/env";
import { DEFAULT_MAX_UPLOAD_MB } from "@/lib/constants";
import { formatDeadline } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = { title: "Submit IA" };

export default async function SubmitPage() {
  const configured = isServerConfigured();
  const settings = configured ? await getSettings() : null;
  const window = settings ? submissionWindow(settings) : null;
  const maxMb = settings?.maxUploadMb || DEFAULT_MAX_UPLOAD_MB;

  return (
    <StudentShell>
      <ToolTitle
        title="Submit IA"
        description={
          window?.accepting && window.late ? (
            <span className="font-semibold text-red-800">
              Late submission · the deadline was {formatDeadline(window.deadline)}
            </span>
          ) : window?.deadline && window.accepting ? (
            <>
              <span className="font-semibold text-ink-900">Deadline:</span>{" "}
              {formatDeadline(window.deadline)}
            </>
          ) : (
            "Complete every section, attach your document and select Submit."
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          {!configured ? (
            <Alert variant="warning" title="The portal is not set up yet">
              Submissions are disabled until the administrator finishes configuration. Please try
              again later.
            </Alert>
          ) : window?.accepting ? (
            <SubmissionForm
              maxUploadMb={maxMb}
              late={
                window.late
                  ? { deadline: window.deadline, lateDeadline: window.lateDeadline }
                  : null
              }
            />
          ) : (
            <Alert variant="warning" title="Submissions are closed">
              {window?.reason === "late_not_open"
                ? `The deadline was ${formatDeadline(window.deadline)}. Late submissions open ${formatDeadline(window.lateOpensAt)}${
                    window.lateDeadline ? ` and close ${formatDeadline(window.lateDeadline)}` : ""
                  }. They will be marked as late.`
                : window?.reason === "deadline" || window?.reason === "late_deadline"
                ? `The deadline was ${formatDeadline(window.deadline)}. New submissions are no longer accepted.`
                : "The submission window has been closed. Contact your course administrator if you need help."}
            </Alert>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Rules</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1.5 pl-5 marker:text-ink-400">
                <li>One submission per student, for one course only.</li>
                <li>PDF, DOC or DOCX, up to {maxMb} MB.</li>
                <li>Made a mistake? Submit again with the same Student ID and your earlier reference.</li>
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Privacy</CardTitle>
            </CardHeader>
            <CardContent className="text-ink-700">
              Documents are stored privately and are only available to teaching staff. The time and
              your IP address are recorded with each submission.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Need help?</CardTitle>
            </CardHeader>
            <CardContent className="text-ink-700">
              Contact the Assignments Office with your reference number.
            </CardContent>
          </Card>
        </aside>
      </div>
    </StudentShell>
  );
}
