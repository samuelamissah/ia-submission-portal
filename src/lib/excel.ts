import ExcelJS from "exceljs";
import { CATEGORY_BY_CODE } from "./constants";
import type { Submission } from "./types";
import { formatLateBy } from "./format";

const BASE_COLUMNS: Partial<ExcelJS.Column>[] = [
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
];

const LATE_COLUMNS: Partial<ExcelJS.Column>[] = [
  { header: "Late By", key: "late_by", width: 16 },
  { header: "Deadline (UTC)", key: "deadline_at", width: 22 },
];

const utc = (iso: string) => new Date(iso).toISOString().replace("T", " ").slice(0, 19);

/**
 * Build a formatted Excel workbook of submission records, with on-time and
 * late submissions on separate sheets so they are never marked together:
 *   "On time"  everything received by the deadline
 *   "Late"     everything received in the late window, with how late it was
 */
export async function buildSubmissionsWorkbook(submissions: Submission[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "IA Submission Portal";
  workbook.created = new Date();

  const onTime = submissions.filter((s) => !s.is_late);
  const late = submissions.filter((s) => s.is_late);

  addSheet(workbook, `On time (${onTime.length})`, onTime, false);
  addSheet(workbook, `Late (${late.length})`, late, true);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function addSheet(workbook: ExcelJS.Workbook, name: string, rows: Submission[], late: boolean) {
  const sheet = workbook.addWorksheet(name, {
    views: [{ state: "frozen", ySplit: 1 }],
    properties: late ? { tabColor: { argb: "FFB91C1C" } } : {},
  });
  sheet.columns = late ? [...BASE_COLUMNS, ...LATE_COLUMNS] : BASE_COLUMNS;

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: late ? "FFB91C1C" : "FF0F2545" },
  };
  header.alignment = { vertical: "middle" };
  header.height = 22;

  for (const s of rows) {
    const cat = CATEGORY_BY_CODE[s.category_code];
    sheet.addRow({
      reference: s.reference,
      student_name: s.student_name,
      student_id: s.student_id,
      student_email: s.student_email,
      course: s.course,
      student_category: s.student_category === "PfD" ? "Post First Degree" : "Regular",
      category_code: cat?.code ?? s.category_code,
      created_at: utc(s.created_at),
      original_filename: s.original_filename,
      size_kb: Math.round(s.file_size / 1024),
      email_status: s.email_status,
      ...(late
        ? {
            late_by: formatLateBy(s.created_at, s.deadline_at),
            deadline_at: s.deadline_at ? utc(s.deadline_at) : "",
          }
        : {}),
    });
  }

  if (rows.length === 0) {
    sheet.addRow({ reference: late ? "No late submissions." : "No on-time submissions." });
    sheet.getRow(2).font = { italic: true, color: { argb: "FF6B6D70" } };
  } else {
    const lastCol = sheet.getColumn(sheet.columnCount).letter;
    sheet.autoFilter = { from: "A1", to: `${lastCol}${rows.length + 1}` };
  }
}
