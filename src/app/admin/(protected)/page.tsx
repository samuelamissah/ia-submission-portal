import Link from "next/link";
import { PageHeader, SectionTitle, StatCard, StatGroup } from "@/components/admin/stat-card";
import { SubmissionsTable } from "@/components/admin/submissions-table";
import { BulkDownload } from "@/components/admin/bulk-download";
import { Alert } from "@/components/ui/alert";
import { getDashboardStats, getRecentSubmissions } from "@/lib/queries";
import { getSettings, submissionWindow } from "@/lib/settings";
import { CATEGORIES, COURSES } from "@/lib/constants";
import { formatDateTime, formatDeadline } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Overview" };

export default async function AdminDashboardPage() {
  const [stats, recent, settings] = await Promise.all([
    getDashboardStats(),
    getRecentSubmissions(8),
    getSettings(),
  ]);
  const window = submissionWindow(settings);

  return (
    <div>
      <PageHeader
        title="Overview"
        description={
          window.accepting && window.late
            ? `Late submissions open · deadline passed ${formatDeadline(window.deadline)}${
                window.lateDeadline ? ` · late cut-off ${formatDeadline(window.lateDeadline)}` : ""
              }`
            : window.accepting
            ? window.deadline
              ? `Open · deadline ${formatDeadline(window.deadline)}`
              : "Open · no deadline set"
            : window.reason === "late_not_open"
              ? `Closed · late submissions open ${formatDeadline(window.lateOpensAt)}`
              : window.reason === "deadline" || window.reason === "late_deadline"
              ? `Closed · deadline passed ${formatDeadline(window.deadline)}`
              : "Closed by staff"
        }
        actions={
          <>
            <BulkDownload params={{ scope: "all" }} label="Download all" variant="primary" />
            <a
              href="/api/admin/export"
              className="inline-flex h-9 items-center rounded border border-ink-300 bg-ink-50 px-3 text-sm font-semibold text-ink-900 hover:bg-ink-100"
            >
              Export to Excel
            </a>
          </>
        }
      />

      {!window.accepting && (
        <Alert variant="warning" className="mb-6">
          Students cannot submit right now.{" "}
          <Link href="/admin/settings" className="font-medium underline">
            {window.reason === "closed" ? "Reopen in Settings" : "Allow late submissions in Settings"}
          </Link>
          .
        </Alert>
      )}

      {window.accepting && window.late && (
        <Alert variant="warning" className="mb-6">
          The deadline has passed. Late submissions are open and marked <strong>Late</strong>.{" "}
          <Link href="/admin/settings" className="font-medium underline">
            Change in Settings
          </Link>
          .
        </Alert>
      )}

      {stats.emailFailed > 0 && (
        <Alert variant="error" className="mb-6">
          {stats.emailFailed} confirmation email{stats.emailFailed === 1 ? "" : "s"} failed to send.{" "}
          <Link href="/admin/emails" className="font-medium underline">
            Review and resend
          </Link>
          .
        </Alert>
      )}

      <StatGroup>
        <StatCard label="Total submissions" value={stats.total} />
        <StatCard label="Public International Law" value={stats.pil} />
        <StatCard label="International Trade Law" value={stats.itl} />
        <StatCard label="Regular" value={stats.regular} />
        <StatCard label="Post First Degree" value={stats.pfd} />
        <StatCard label="Late submissions" value={stats.late} tone="danger" />
        <StatCard
          label="Emails failed"
          value={stats.emailFailed}
          tone="danger"
          href="/admin/emails"
        />
      </StatGroup>

      <section className="mt-10">
        <SectionTitle>By course</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          {COURSES.map((course) => {
            const cats = CATEGORIES.filter((c) => c.course === course.value);
            const total = cats.reduce((n, c) => n + stats.byCategory[c.code], 0);
            return (
              <div key={course.value} className="rounded border border-ink-200 bg-white">
                <div className="flex items-baseline justify-between gap-3 border-b border-ink-200 px-4 py-3">
                  <p className="font-medium text-ink-900">{course.value}</p>
                  <p className="text-sm tabular-nums text-ink-500">{total} total</p>
                </div>
                <ul className="divide-y divide-ink-100">
                  {cats.map((c) => (
                    <li key={c.code}>
                      <Link
                        href={`/admin/submissions/${c.slug}`}
                        className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-ink-50"
                      >
                        <span className="text-ink-800">
                          {c.studentCategory === "PfD" ? "Post First Degree" : "Regular"}
                          <span className="ml-2 font-mono text-xs text-ink-400">{c.code}</span>
                        </span>
                        <span className="tabular-nums text-ink-900">{stats.byCategory[c.code]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-start gap-x-4 gap-y-2 border-t border-ink-200 px-4 py-3">
                  <BulkDownload
                    params={{ scope: "course", course: course.value }}
                    label="Download course"
                  />
                  <a
                    href={`/api/admin/export?${new URLSearchParams({ course: course.value })}`}
                    className="inline-flex h-9 items-center text-sm text-ink-600 underline-offset-2 hover:text-ink-900 hover:underline"
                  >
                    Excel
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle aside={`As of ${formatDateTime(new Date())}`}>Latest submissions</SectionTitle>
        <SubmissionsTable rows={recent} />
      </section>
    </div>
  );
}
