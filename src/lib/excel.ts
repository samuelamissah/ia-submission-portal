import ExcelJS from "exceljs";
import { CATEGORY_BY_CODE } from "./constants";
import type { Submission } from "./types";
import { formatLateBy } from "./format";

/** Build a formatted Excel workbook of submission records. */
export async function buildSubmissionsWorkbook(
  submissions: Submission[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "IA Submission Portal";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Submissions", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Reference", key: "reference", width: 16 },
    { header: "Student Name", key: "student_name", width: 26 },
    { header: "Student ID", key: "student_id", width: 18 },
    { header: "Email", key: "student_email", width: 30 },
    { header: "Course", key: "course", width: 26 },
    { header: "Student Category", key: "student_category", width: 16 },
    { header: "Category Code", key: "category_code", width: 14 },
    { header: "Submitted At (UTC)", key: "created_at", width: 22 },
    { header: "Document", key: "original_filename", width: 32 },
    { header: "Size (KB)", key: "size_kb", width: 12 },
    { header: "Email Status", key: "email_status", width: 14 },
    { header: "Late", key: "late", width: 8 },
    { header: "Late By", key: "late_by", width: 14 },
  ];

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2545" } };
  header.alignment = { vertical: "middle" };
  header.height = 22;

  for (const s of submissions) {
    const cat = CATEGORY_BY_CODE[s.category_code];
    const row = sheet.addRow({
      reference: s.reference,
      student_name: s.student_name,
      student_id: s.student_id,
      student_email: s.student_email,
      course: s.course,
      student_category: s.student_category === "PfD" ? "Post First Degree" : "Regular",
      category_code: cat?.code ?? s.category_code,
      created_at: new Date(s.created_at).toISOString().replace("T", " ").slice(0, 19),
      original_filename: s.original_filename,
      size_kb: Math.round(s.file_size / 1024),
      email_status: s.email_status,
      late: s.is_late ? "Yes" : "No",
      late_by: s.is_late ? formatLateBy(s.created_at, s.deadline_at) : "",
    });
    if (s.is_late) row.getCell("late").font = { bold: true, color: { argb: "FFB91C1C" } };
  }

  sheet.autoFilter = { from: "A1", to: `M${Math.max(1, submissions.length + 1)}` };

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
