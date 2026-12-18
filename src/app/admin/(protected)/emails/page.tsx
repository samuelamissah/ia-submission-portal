import Link from "next/link";
import { MailCheck, MailWarning, TriangleAlert } from "lucide-react";
import { PageHeader, StatCard } from "@/components/admin/stat-card";
import { RetryEmailButton } from "@/components/admin/retry-email-button";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { CATEGORY_BY_CODE } from "@/lib/constants";
import { listEmailFailures, getDashboardStats } from "@/lib/queries";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Email delivery" };

export default async function EmailDeliveryPage() {
  const [failures, stats] = await Promise.all([listEmailFailures(100), getDashboardStats()]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Email delivery"
        description="Monitor confirmation emails and retry any that failed to send."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Failed deliveries"
          value={stats.emailFailed}
          icon={MailWarning}
          tone={stats.emailFailed > 0 ? "danger" : "neutral"}
        />
        <StatCard label="Total submissions" value={stats.total} icon={MailCheck} />
        <StatCard
          label="Delivered"
          value={Math.max(0, stats.total - stats.emailFailed)}
          icon={MailCheck}
          tone="gold"
        />
      </div>

      <div className="mt-8">
        {failures.length === 0 ? (
          <Alert variant="success" title="All confirmation emails delivered">
            There are currently no failed email deliveries. Every submission has been confirmed
            by email.
          </Alert>
        ) : (
          <>
            <div className="mb-4">
              <Alert variant="error" title={`${failures.length} failed delivery record(s)`}>
                The submissions below were stored successfully but their confirmation email could
                not be delivered. Use <span className="font-medium">Retry</span> to attempt sending
                again — the submission itself is never affected.
              </Alert>
            </div>

            <div className="space-y-3">
              {failures.map((log) => {
                const submission = log.submissions;
                const category = submission
                  ? CATEGORY_BY_CODE[submission.category_code]
                  : undefined;
                return (
                  <Card key={log.id}>
                    <CardContent className="pt-6">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {submission ? (
                              <Link
                                href={`/admin/submission/${log.submission_id}`}
                                className="font-mono text-sm font-semibold text-navy-900 hover:text-gold-600"
                              >
                                {submission.reference}
                              </Link>
                            ) : (
                              <span className="font-mono text-sm text-navy-500">
                                {log.submission_id.slice(0, 8)}…
                              </span>
                            )}
                            {category && (
                              <span className="text-xs text-navy-400">· {category.shortLabel}</span>
                            )}
                          </div>
                          <p className="text-sm font-medium text-navy-900">
                            {submission?.student_name ?? "Unknown student"}
                            {submission?.course ? ` — ${submission.course}` : ""}
                          </p>
                          <p className="break-all text-xs text-navy-500">To: {log.recipient}</p>
                          <p className="text-xs text-navy-400">
                            Attempts: {log.attempts} · Last attempt:{" "}
                            {formatDateTime(log.last_attempt_at ?? log.created_at)}
                          </p>
                          {log.error_message && (
                            <div className="mt-2 flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 p-2.5">
                              <TriangleAlert size={14} className="mt-0.5 shrink-0 text-red-500" />
                              <p className="break-words text-xs text-red-700">
                                {log.error_message}
                              </p>
                            </div>
                          )}
                        </div>
                        <div className="shrink-0">
                          <RetryEmailButton submissionId={log.submission_id} />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
