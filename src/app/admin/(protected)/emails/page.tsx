import Link from "next/link";
import { PageHeader, StatCard, StatGroup } from "@/components/admin/stat-card";
import { RetryEmailButton } from "@/components/admin/retry-email-button";
import { CATEGORY_BY_CODE } from "@/lib/constants";
import { listEmailFailures, getDashboardStats } from "@/lib/queries";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Email delivery" };

export default async function EmailDeliveryPage() {
  const [failures, stats] = await Promise.all([listEmailFailures(100), getDashboardStats()]);

  return (
    <div>
      <PageHeader
        title="Email delivery"
        description="Confirmation emails that could not be sent. The submissions themselves are safe."
      />

      <StatGroup>
        <StatCard label="Submissions" value={stats.total} />
        <StatCard label="Confirmed by email" value={Math.max(0, stats.total - stats.emailFailed)} />
        <StatCard label="Failed" value={stats.emailFailed} tone="danger" />
      </StatGroup>

      <div className="mt-8">
        {failures.length === 0 ? (
          <p className="rounded-lg border border-ink-200 bg-white px-5 py-8 text-center text-sm text-ink-600">
            Nothing to resend — every confirmation email has been delivered.
          </p>
        ) : (
          <ul className="divide-y divide-ink-100 rounded-lg border border-ink-200 bg-white">
            {failures.map((log) => {
              const submission = log.submissions;
              const category = submission ? CATEGORY_BY_CODE[submission.category_code] : undefined;
              return (
                <li
                  key={log.id}
                  className="flex flex-col gap-3 px-4 py-4 sm:px-5 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-ink-900">
                      {submission?.student_name ?? "Unknown student"}
                      {submission ? (
                        <Link
                          href={`/admin/submission/${log.submission_id}`}
                          className="ml-2 font-mono text-xs text-navy-700 hover:underline"
                        >
                          {submission.reference}
                        </Link>
                      ) : null}
                    </p>
                    <p className="break-all text-sm text-ink-600">
                      {log.recipient}
                      {category ? ` · ${category.shortLabel}` : ""}
                    </p>
                    <p className="text-[13px] text-ink-500">
                      {log.attempts} attempt{log.attempts === 1 ? "" : "s"} · last{" "}
                      {formatDateTime(log.last_attempt_at ?? log.created_at)}
                    </p>
                    {log.error_message && (
                      <p className="break-words font-mono text-xs text-red-700">{log.error_message}</p>
                    )}
                  </div>
                  <div className="shrink-0">
                    <RetryEmailButton submissionId={log.submission_id} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
