import Link from "next/link";
import {
  ArrowRight,
  Database,
  Download,
  FileSpreadsheet,
  Globe2,
  Layers,
  MailWarning,
  Scale,
  Users,
  UserCheck,
} from "lucide-react";
import { PageHeader, StatCard } from "@/components/admin/stat-card";
import { SubmissionsTable } from "@/components/admin/submissions-table";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getDashboardStats, getRecentSubmissions } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { CATEGORIES, COURSES } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const [stats, recent, settings] = await Promise.all([
    getDashboardStats(),
    getRecentSubmissions(6),
    getSettings(),
  ]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Dashboard"
        description="Overview of all IA submissions across both courses."
        actions={
          <>
            <a href="/api/admin/download?scope=all">
              <Button variant="outline" size="sm">
                <Download size={15} /> Download all (ZIP)
              </Button>
            </a>
            <a href="/api/admin/export">
              <Button variant="secondary" size="sm">
                <FileSpreadsheet size={15} /> Export to Excel
              </Button>
            </a>
          </>
        }
      />

      {!settings.submissionsOpen && (
        <div className="mb-6">
          <Alert variant="warning" title="Submissions are currently closed">
            Students cannot submit new documents. You can reopen submissions from{" "}
            <Link href="/admin/settings" className="font-medium underline">
              Settings
            </Link>
            .
          </Alert>
        </div>
      )}

      {stats.emailFailed > 0 && (
        <div className="mb-6">
          <Alert variant="error" title={`${stats.emailFailed} confirmation email(s) failed`}>
            <Link href="/admin/emails" className="font-medium underline">
              Review failed deliveries
            </Link>{" "}
            and retry sending them.
          </Alert>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total submissions" value={stats.total} icon={Database} />
        <StatCard label="Public International Law" value={stats.pil} icon={Scale} />
        <StatCard label="International Trade Law" value={stats.itl} icon={Globe2} />
        <StatCard label="Regular students" value={stats.regular} icon={UserCheck} />
        <StatCard label="Post First Degree" value={stats.pfd} icon={Users} />
        <StatCard
          label="Email delivery failures"
          value={stats.emailFailed}
          icon={MailWarning}
          tone={stats.emailFailed > 0 ? "danger" : "neutral"}
        />
      </div>

      <section className="mt-8">
        <h2 className="mb-3 flex items-center gap-2 font-serif text-lg font-semibold text-navy-900">
          <Layers size={18} className="text-gold-500" /> Categories
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link
              key={c.code}
              href={`/admin/submissions/${c.slug}`}
              className="group rounded-xl border border-navy-100 bg-white p-5 shadow-[var(--shadow-card)] transition-all hover:border-navy-300 hover:shadow-[var(--shadow-lift)]"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-600">
                {c.code}
              </p>
              <p className="mt-2 font-medium text-navy-900">{c.shortLabel}</p>
              <p className="mt-3 font-serif text-2xl font-semibold text-navy-900">
                {stats.byCategory[c.code]}
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-navy-500 group-hover:text-navy-800">
                Manage section <ArrowRight size={13} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 flex items-center gap-2 font-serif text-lg font-semibold text-navy-900">
          <Download size={18} className="text-gold-500" /> Bulk downloads by course
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {COURSES.map((course) => {
            const zip = new URLSearchParams({ scope: "course", course: course.value });
            const excel = new URLSearchParams({ course: course.value });
            return (
              <div
                key={course.value}
                className="rounded-xl border border-navy-100 bg-white p-5 shadow-[var(--shadow-card)]"
              >
                <p className="font-medium text-navy-900">{course.value}</p>
                <p className="mt-1 text-xs text-navy-400">
                  {course.short} ·{" "}
                  {Object.entries(stats.byCategory)
                    .filter(([code]) => code.startsWith(course.short))
                    .reduce((sum, [, n]) => sum + n, 0)}{" "}
                  submissions
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={`/api/admin/download?${zip.toString()}`}>
                    <Button variant="outline" size="sm">
                      <Download size={14} /> Download course (ZIP)
                    </Button>
                  </a>
                  <a href={`/api/admin/export?${excel.toString()}`}>
                    <Button variant="ghost" size="sm">
                      <FileSpreadsheet size={14} /> Excel
                    </Button>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-navy-900">Recent submissions</h2>
          <span className="text-xs text-navy-400">
            Updated {formatDateTime(new Date())}
          </span>
        </div>
        <SubmissionsTable rows={recent} />
      </section>
    </div>
  );
}
