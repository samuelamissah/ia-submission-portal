import Link from "next/link";
import { Download, Eye, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatBytes, getExtension } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import type { Submission } from "@/lib/types";

function EmailBadge({ status }: { status: Submission["email_status"] }) {
  if (status === "sent") return <Badge tone="success">Sent</Badge>;
  if (status === "failed") return <Badge tone="danger">Failed</Badge>;
  return <Badge tone="warning">Pending</Badge>;
}

export function SubmissionsTable({ rows }: { rows: Submission[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-navy-200 bg-white px-6 py-16 text-center">
        <p className="font-medium text-navy-800">No submissions found</p>
        <p className="mt-1 text-sm text-navy-400">
          Try adjusting your search or filters, or check another category.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-navy-100 bg-white shadow-[var(--shadow-card)]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-navy-100 bg-cream-50 text-left">
              <Th>Reference</Th>
              <Th>Student</Th>
              <Th>Student ID</Th>
              <Th>Email</Th>
              <Th>Submitted</Th>
              <Th>Document</Th>
              <Th>Email</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isPdf = getExtension(row.original_filename) === "pdf";
              return (
                <tr
                  key={row.id}
                  className="border-b border-navy-50 transition-colors last:border-0 hover:bg-navy-50/50"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/submission/${row.id}`}
                      className="font-mono text-xs font-semibold text-navy-900 hover:text-gold-600"
                    >
                      {row.reference}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-navy-900">{row.student_name}</span>
                    <span className="block text-xs text-navy-400">
                      {row.student_category === "PfD" ? "PfD" : "Regular"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-navy-700">{row.student_id}</td>
                  <td className="px-4 py-3">
                    <a
                      href={`mailto:${row.student_email}`}
                      className="text-navy-600 hover:text-navy-900 hover:underline"
                    >
                      {row.student_email}
                    </a>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-navy-600">
                    {formatDateTime(row.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="block max-w-[200px] truncate text-navy-800" title={row.original_filename}>
                      {row.original_filename}
                    </span>
                    <span className="text-xs text-navy-400">{formatBytes(row.file_size)}</span>
                  </td>
                  <td className="px-4 py-3">
                    <EmailBadge status={row.email_status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {isPdf && (
                        <a
                          href={`/api/admin/submissions/${row.id}/preview`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-900"
                          title="Preview document"
                        >
                          <Eye size={15} />
                        </a>
                      )}
                      <a
                        href={`/api/admin/submissions/${row.id}/download`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-900"
                        title="Download document"
                      >
                        <Download size={15} />
                      </a>
                      <Link
                        href={`/admin/submission/${row.id}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-900"
                        title="View record"
                      >
                        <ExternalLink size={15} />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Th({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-navy-500 ${className ?? ""}`}
    >
      {children}
    </th>
  );
}
