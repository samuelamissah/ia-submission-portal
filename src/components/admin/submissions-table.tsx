import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatBytes, getExtension } from "@/lib/utils";
import { formatDateTime, formatLateBy } from "@/lib/format";
import type { Submission } from "@/lib/types";

function EmailBadge({ status }: { status: Submission["email_status"] }) {
  if (status === "sent") return <Badge tone="success">Sent</Badge>;
  if (status === "failed") return <Badge tone="danger">Failed</Badge>;
  return <Badge tone="warning">Pending</Badge>;
}

function LateBadge({ row }: { row: Submission }) {
  if (!row.is_late) return null;
  const by = formatLateBy(row.created_at, row.deadline_at);
  return (
    <Badge tone="danger" className="ml-2 align-middle" title={by ? `${by} after the deadline` : "After the deadline"}>
      Late{by ? ` · ${by}` : ""}
    </Badge>
  );
}

const actionLink = "text-sm text-navy-700 underline-offset-2 hover:text-navy-900 hover:underline";

function Actions({ row }: { row: Submission }) {
  const isPdf = getExtension(row.original_filename) === "pdf";
  return (
    <>
      {isPdf && (
        <a
          href={`/api/admin/submissions/${row.id}/preview`}
          target="_blank"
          rel="noopener noreferrer"
          className={actionLink}
        >
          View
        </a>
      )}
      <a href={`/api/admin/submissions/${row.id}/download`} className={actionLink}>
        Download
      </a>
    </>
  );
}

export function SubmissionsTable({ rows }: { rows: Submission[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded border border-ink-200 bg-white px-6 py-12 text-center">
        <p className="text-ink-800">No submissions found.</p>
        <p className="mt-1 text-sm text-ink-500">Try a different search or date range.</p>
      </div>
    );
  }

  return (
    <div className="rounded border border-ink-200 bg-white">
      {/* Phones and small tablets: stacked rows */}
      <ul className="divide-y divide-ink-100 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <Link href={`/admin/submission/${row.id}`} className="min-w-0">
                <p className="truncate font-medium text-ink-900">
                  {row.student_name}
                  {row.status === "replaced" && <span className="ml-2 text-xs text-ink-500">(replaced)</span>}
                  <LateBadge row={row} />
                </p>
                <p className="font-mono text-xs text-ink-500">{row.reference}</p>
              </Link>
              <EmailBadge status={row.email_status} />
            </div>
            <p className="mt-2 text-sm text-ink-600">
              {row.student_id} · {formatDateTime(row.created_at)}
            </p>
            <p className="truncate text-sm text-ink-500" title={row.original_filename}>
              {row.original_filename} · {formatBytes(row.file_size)}
            </p>
            <div className="mt-2 flex gap-4">
              <Actions row={row} />
              <Link href={`/admin/submission/${row.id}`} className={actionLink}>
                Details
              </Link>
            </div>
          </li>
        ))}
      </ul>

      {/* Tablet and up: table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-ink-200 text-left">
              <Th>Reference</Th>
              <Th>Student</Th>
              <Th className="hidden lg:table-cell">Email</Th>
              <Th>Submitted</Th>
              <Th className="hidden xl:table-cell">Document</Th>
              <Th>Email</Th>
              <Th className="text-right">
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={`border-b border-ink-100 last:border-0 hover:bg-ink-50 ${row.status === "replaced" ? "opacity-60" : ""}`}
              >
                <td className="whitespace-nowrap px-4 py-2.5">
                  <Link
                    href={`/admin/submission/${row.id}`}
                    className="font-mono text-xs text-navy-700 hover:underline"
                  >
                    {row.reference}
                  </Link>
                </td>
                <td className="px-4 py-2.5">
                  <p className="text-ink-900">
                    {row.student_name}
                    {row.status === "replaced" && (
                      <Badge tone="neutral" className="ml-2 align-middle">
                        Replaced
                      </Badge>
                    )}
                    <LateBadge row={row} />
                  </p>
                  <p className="text-xs text-ink-500">
                    {row.student_id}
                    {row.student_category === "PfD" ? " · PfD" : ""}
                  </p>
                </td>
                <td className="hidden max-w-[220px] truncate px-4 py-2.5 text-ink-600 lg:table-cell">
                  <a href={`mailto:${row.student_email}`} className="hover:underline">
                    {row.student_email}
                  </a>
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-ink-600">
                  {formatDateTime(row.created_at)}
                </td>
                <td className="hidden px-4 py-2.5 xl:table-cell">
                  <p className="max-w-[200px] truncate text-ink-800" title={row.original_filename}>
                    {row.original_filename}
                  </p>
                  <p className="text-xs text-ink-500">{formatBytes(row.file_size)}</p>
                </td>
                <td className="px-4 py-2.5">
                  <EmailBadge status={row.email_status} />
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-3 whitespace-nowrap">
                    <Actions row={row} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th className={`px-4 py-2.5 text-xs font-medium text-ink-500 ${className ?? ""}`}>{children}</th>
  );
}
