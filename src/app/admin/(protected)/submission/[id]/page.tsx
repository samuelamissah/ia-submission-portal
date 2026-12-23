import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RetryEmailButton } from "@/components/admin/retry-email-button";
import { getReplacementLinks, getSubmission, getSubmissionEmailLogs } from "@/lib/queries";
import { Alert } from "@/components/ui/alert";
import { CATEGORY_BY_CODE } from "@/lib/constants";
import { formatBytes, getExtension } from "@/lib/utils";
import { formatDateTime, formatLateBy } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const submission = await getSubmission(id);
  if (!submission) notFound();

  const [logs, links] = await Promise.all([
    getSubmissionEmailLogs(submission.id),
    getReplacementLinks(submission),
  ]);
  const isPdf = getExtension(submission.original_filename) === "pdf";
  const category = CATEGORY_BY_CODE[submission.category_code];

  return (
    <div>
      <Link
        href={category ? `/admin/submissions/${category.slug}` : "/admin"}
        className="text-sm text-navy-900 underline-offset-2 hover:underline"
      >
        ← {category?.label ?? "Overview"}
      </Link>

      <div className="mb-5 mt-3 flex flex-col gap-4 border-b border-ink-200 pb-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight text-ink-900">
            {submission.student_name}
          </h1>
          <p className="mt-1 font-mono text-sm text-ink-500">{submission.reference}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isPdf && (
            <a
              href={`/api/admin/submissions/${submission.id}/preview`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center rounded border border-ink-300 bg-white px-3 text-sm font-medium text-ink-800 hover:bg-ink-50"
            >
              View PDF
            </a>
          )}
          <a
            href={`/api/admin/submissions/${submission.id}/download`}
            className="inline-flex h-9 items-center rounded bg-navy-900 px-3 text-sm font-medium text-white hover:bg-navy-800"
          >
            Download
          </a>
        </div>
      </div>

      {submission.is_late && (
        <Alert variant="error" title="Late submission" className="mb-5">
          <p>
            Submitted {formatDateTime(submission.created_at)} (GMT)
            {submission.deadline_at && (
              <>
                , <strong>{formatLateBy(submission.created_at, submission.deadline_at)}</strong> after
                the deadline of {formatDateTime(submission.deadline_at)}
              </>
            )}
            .
          </p>
        </Alert>
      )}

      {submission.status === "replaced" && (
        <Alert variant="warning" title="Replaced by the student" className="mb-5">
          {links.replacedBy ? (
            <>
              Replaced by{" "}
              <Link href={`/admin/submission/${links.replacedBy.id}`} className="font-semibold underline">
                {links.replacedBy.reference}
              </Link>{" "}
              on {formatDateTime(submission.replaced_at ?? links.replacedBy.created_at)} (GMT).
            </>
          ) : (
            "A later submission replaced this one."
          )}{" "}
          It is not included in downloads, exports or statistics.
        </Alert>
      )}
      {links.replaces.length > 0 && (
        <Alert variant="info" className="mb-5">
          This submission replaces{" "}
          {links.replaces.map((r, i) => (
            <span key={r.id}>
              {i > 0 && ", "}
              <Link href={`/admin/submission/${r.id}`} className="font-semibold underline">
                {r.reference}
              </Link>
            </span>
          ))}
          .
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Student</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <Detail label="Full name" value={submission.student_name} />
                <Detail label="Student ID" value={submission.student_id} />
                <Detail label="Email" value={submission.student_email} />
                <Detail
                  label="Category"
                  value={submission.student_category === "PfD" ? "Post First Degree (PfD)" : "Regular"}
                />
                <Detail label="Course" value={submission.course} />
                <Detail label="Submitted (UTC)" value={formatDateTime(submission.created_at)} />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Document</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <Detail label="File name" value={submission.original_filename} />
                <Detail
                  label="Type and size"
                  value={`${getExtension(submission.original_filename).toUpperCase()} · ${formatBytes(submission.file_size)}`}
                />
              </dl>
            </CardContent>
          </Card>

          <details className="rounded border border-ink-200 bg-white">
            <summary className="cursor-pointer rounded-t bg-navy-50 px-4 py-2.5 text-sm font-bold text-ink-900">
              Audit details
            </summary>
            <dl className="grid gap-x-8 gap-y-4 border-t border-ink-200 p-5 sm:grid-cols-2">
              <Detail label="Status" value={submission.status} />
              <Detail label="Last updated (UTC)" value={formatDateTime(submission.updated_at)} />
              <Detail label="IP address" value={submission.ip_address ?? "—"} mono />
              <Detail label="Browser" value={submission.user_agent ?? "—"} />
              <Detail label="Storage path" value={submission.storage_path} mono />
            </dl>
          </details>
        </div>

        <Card className="self-start">
          <CardHeader className="flex items-center justify-between gap-3">
            <CardTitle>Confirmation email</CardTitle>
            {submission.email_status === "sent" ? (
              <Badge tone="success">Sent</Badge>
            ) : submission.email_status === "failed" ? (
              <Badge tone="danger">Failed</Badge>
            ) : (
              <Badge tone="warning">Pending</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {logs.length > 0 && (
              <ol className="space-y-3 text-[13px]">
                {logs.map((log) => (
                  <li key={log.id}>
                    <p className="text-ink-800">
                      {log.status === "sent" ? "Delivered" : log.status === "failed" ? "Failed" : "Pending"}
                      <span className="text-ink-500">
                        {" "}
                        · {formatDateTime(log.last_attempt_at ?? log.created_at)}
                      </span>
                    </p>
                    <p className="break-all text-ink-500">
                      To {log.recipient} · {log.attempts} attempt{log.attempts === 1 ? "" : "s"}
                    </p>
                    {log.error_message && (
                      <p className="mt-0.5 wrap-break-word font-mono text-xs text-red-700">{log.error_message}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
            <RetryEmailButton submissionId={submission.id} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-ink-500">{label}</dt>
      <dd className={`mt-0.5 wrap-break-word text-sm text-ink-900 ${mono ? "font-mono text-xs" : ""}`}>
        {value}
      </dd>
    </div>
  );
}
