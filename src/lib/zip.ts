import archiver from "archiver";
import { PassThrough, Readable } from "node:stream";
import { createSupabaseAdminClient } from "./supabase/admin";
import { CATEGORY_BY_CODE, STORAGE_BUCKET } from "./constants";
import { slugifyName, getExtension } from "./utils";
import { formatLateBy } from "./format";
import type { Submission } from "./types";

const ROOT = "IA_Submissions";

/** Deterministic, collision-proof path inside the archive. */
export function zipEntryName(submission: Submission): string {
  const cat = CATEGORY_BY_CODE[submission.category_code];
  const course = cat?.courseSlug ?? "Uncategorised";
  const categorySlug = cat?.categorySlug ?? "Other";
  const ext = getExtension(submission.original_filename) || "pdf";
  const who = slugifyName(submission.student_name);
  const filename = `${submission.reference}_${who}.${ext}`;
  // Late submissions go in their own folder so they are never mixed up.
  return submission.is_late
    ? `${ROOT}/${course}/${categorySlug}/Late/${filename}`
    : `${ROOT}/${course}/${categorySlug}/${filename}`;
}

export function manifestCsv(rows: Submission[]): string {
  const header = [
    "Reference",
    "Student Name",
    "Student ID",
    "Email",
    "Course",
    "Student Category",
    "Original Filename",
    "Submitted At (UTC)",
    "Email Status",
    "Late",
    "Late By",
    "Deadline (UTC)",
  ];
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = rows.map((s) =>
    [
      s.reference,
      s.student_name,
      s.student_id,
      s.student_email,
      s.course,
      s.student_category,
      s.original_filename,
      s.created_at,
      s.email_status,
      s.is_late ? "Yes" : "No",
      s.is_late ? formatLateBy(s.created_at, s.deadline_at) : "",
      s.is_late ? (s.deadline_at ?? "") : "",
    ]
      .map((v) => escape(String(v)))
      .join(","),
  );
  return [header.join(","), ...lines].join("\r\n");
}

/**
 * Stream a ZIP archive of the given submissions. Files are fetched server-side
 * from private storage — nothing is exposed publicly.
 */
export function createSubmissionsZipResponse(
  submissions: Submission[],
  filename: string,
): Response {
  const pass = new PassThrough();
  const archive = archiver("zip", { zlib: { level: 6 } });

  archive.on("error", () => pass.destroy());
  archive.pipe(pass);

  const supabase = createSupabaseAdminClient();

  void (async () => {
    try {
      archive.append(manifestCsv(submissions), { name: `${ROOT}/_manifest.csv` });
      for (const submission of submissions) {
        const { data } = await supabase.storage
          .from(STORAGE_BUCKET)
          .download(submission.storage_path);
        if (!data) continue;
        const buffer = Buffer.from(await data.arrayBuffer());
        archive.append(buffer, { name: zipEntryName(submission) });
      }
      await archive.finalize();
    } catch {
      archive.abort();
      pass.destroy();
    }
  })();

  const webStream = Readable.toWeb(pass) as ReadableStream<Uint8Array>;

  return new Response(webStream, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
