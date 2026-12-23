import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildSubmissionsWorkbook } from "../excel";
import type { Submission } from "../types";

function sub(ref: string, late: boolean, created: string): Submission {
  return {
    id: ref,
    reference: ref,
    category_code: "PIL-REG",
    course: "Public International Law",
    student_category: "Regular",
    student_name: `Student ${ref}`,
    student_id: ref,
    student_id_normalized: ref,
    student_email: "s@example.com",
    original_filename: "ia.pdf",
    storage_path: `x/${ref}.pdf`,
    file_size: 2048,
    mime_type: "application/pdf",
    status: "received",
    is_late: late,
    deadline_at: late ? "2026-12-22T17:00:00.000Z" : null,
    email_status: "sent",
    ip_address: null,
    user_agent: null,
    created_at: created,
    updated_at: created,
  };
}

async function read(buf: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  return wb;
}

describe("Excel export", () => {
  it("puts on-time and late submissions on separate sheets", async () => {
    const wb = await read(
      await buildSubmissionsWorkbook([
        sub("PIL-REG-0001", false, "2026-12-20T10:00:00Z"),
        sub("PIL-REG-0002", true, "2026-12-22T20:10:00Z"),
        sub("PIL-REG-0003", false, "2026-12-22T16:59:00Z"),
      ]),
    );
    expect(wb.worksheets.map((w) => w.name)).toEqual(["On time (2)", "Late (1)"]);

    const onTime = wb.worksheets[0]!;
    expect(onTime.getColumn(1).values.slice(2)).toEqual(["PIL-REG-0001", "PIL-REG-0003"]);
    expect(onTime.getRow(1).values).not.toContain("Late By");

    const late = wb.worksheets[1]!;
    expect(late.getColumn(1).values.slice(2)).toEqual(["PIL-REG-0002"]);
    const headers = late.getRow(1).values as string[];
    expect(late.getRow(2).getCell(headers.indexOf("Late By")).value).toBe("3 h 10 min");
  });

  it("keeps an empty Late sheet with a note", async () => {
    const wb = await read(await buildSubmissionsWorkbook([sub("PIL-REG-0001", false, "2026-12-20T10:00:00Z")]));
    expect(wb.worksheets.map((w) => w.name)).toEqual(["On time (1)", "Late (0)"]);
    expect(wb.worksheets[1]!.getRow(2).getCell(1).value).toBe("No late submissions.");
  });
});
