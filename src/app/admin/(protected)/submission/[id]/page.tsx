import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Eye,
  FileText,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RetryEmailButton } from "@/components/admin/retry-email-button";
import { getSubmission, getSubmissionEmailLogs } from "@/lib/queries";
import { CATEGORY_BY_CODE } from "@/lib/constants";
import { formatBytes, getExtension } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const submission = await getSubmission(id);
  if (!submission) notFound();

  const logs = await getSubmissionEmailLogs(submission.id);
  const isPdf = getExtension(submission.original_filename) === "pdf";
  const category = CATEGORY_BY_CODE[submission.category_code];

  return (
    <div className="animate-fade-in">
      <Link
        href={category ? `/admin/submissions/${category.slug}` : "/admin"}
        className="inline-flex items-center gap-1.5 text-sm text-navy-500 transition-colors hover:text-navy-900"
      >
        <ArrowLeft size={15} /> Back to {category?.shortLabel ?? "dashboard"}
      </Link>

      <div className="mt-4 mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-sm font-semibold text-gold-600">{submission.reference}</p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-navy-900 sm:text-3xl">
            {submission.student_name}
          </h1>
          <p className="mt-1 text-sm text-navy-500">{category?.label}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isPdf && (
            <a
              href={`/api/admin/submissions/${submission.id}/preview`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" size="sm">
                <Eye size={15} /> Preview
              </Button>
            </a>
          )}
          <a href={`/api/admin/submissions/${submission.id}/download`}>
            <Button size="sm">
              <Download size={15} /> Download document
            </Button>
          </a>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User size={17} className="text-gold-500" /> Student details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Full name" value={submission.student_name} />
              <Detail label="Student ID" value={submission.student_id} />
              <Detail label="Email address" value={submission.student_email} />
              <Detail
                label="Student category"
                value={submission.student_category === "PfD" ? "Post First Degree (PfD)" : "Regular Student"}
              />
              <Detail label="Course" value={submission.course} />
              <Detail label="Category code" value={submission.category_code} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText size={17} className="text-gold-500" /> Document
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg border border-navy-100 bg-cream-50 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-gold-400">
                <FileText size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-navy-900" title={submission.original_filename}>
                  {submission.original_filename}
                </p>
                <p className="text-xs text-navy-400">
                  {submission.mime_type} · {formatBytes(submission.file_size)}
                </p>
              </div>
            </div>
            <p className="break-all text-xs text-navy-400">
              <span className="font-medium text-navy-500">Stored privately as:</span>{" "}
              {submission.storage_path}
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck size={17} className="text-gold-500" /> Submission record
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Reference" value={submission.reference} mono />
              <Detail label="Status" value={submission.status} />
              <Detail label="Submitted at (UTC)" value={formatDateTime(submission.created_at)} />
              <Detail label="Last updated (UTC)" value={formatDateTime(submission.updated_at)} />
              <Detail label="IP address" value={submission.ip_address ?? "—"} mono />
              <Detail
                label="User agent"
                value={submission.user_agent ? truncate(submission.user_agent, 60) : "—"}
              />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail size={17} className="text-gold-500" /> Email delivery
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-navy-500">Status</span>
              {submission.email_status === "sent" ? (
                <Badge tone="success">Sent</Badge>
              ) : submission.email_status === "failed" ? (
                <Badge tone="danger">Failed</Badge>
              ) : (
                <Badge tone="warning">Pending</Badge>
              )}
            </div>

            {logs.length > 0 && (
              <ul className="space-y-2">
                {logs.map((log) => (
                  <li key={log.id} className="rounded-lg border border-navy-100 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-navy-800">
                        {log.status === "sent" ? "Delivered" : log.status === "failed" ? "Failed" : "Pending"}
                      </span>
                      <span className="text-navy-400">{formatDateTime(log.last_attempt_at ?? log.created_at)}</span>
                    </div>
                    <p className="mt-1 text-navy-400">
                      Attempts: {log.attempts} · To: {log.recipient}
                    </p>
                    {log.error_message && (
                      <p className="mt-1 break-words text-red-600">{log.error_message}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <RetryEmailButton submissionId={submission.id} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Detail({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-navy-400">{label}</dt>
      <dd className={`mt-0.5 text-sm text-navy-900 ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}
