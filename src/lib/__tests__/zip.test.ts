import { describe, expect, it } from "vitest";
import { zipEntryName } from "@/lib/zip";
import type { Submission } from "@/lib/types";

function make(overrides: Partial<Submission>): Submission {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    reference: "PIL-REG-0001",
    category_code: "PIL-REG",
    course: "Public International Law",
    student_category: "Regular",
    student_name: "John Doe",
    student_id: "12345",
    student_id_normalized: "12345",
    student_email: "john@example.com",
    original_filename: "My IA.pdf",
    storage_path: "Public_International_Law/Regular/abc.pdf",
    file_size: 1234,
    mime_type: "application/pdf",
    status: "received",
    email_status: "sent",
    ip_address: null,
    user_agent: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe("zipEntryName", () => {
  it("organises files into course/category folders with a collision-proof name", () => {
    expect(zipEntryName(make({}))).toBe(
      "IA_Submissions/Public_International_Law/Regular/PIL-REG-0001_John_Doe.pdf",
    );
  });

  it("routes PfD submissions to the PfDs folder and preserves the document extension", () => {
    expect(
      zipEntryName(
        make({
          category_code: "ITL-PFD",
          course: "International Trade Law",
          student_category: "PfD",
          reference: "ITL-PFD-0003",
          student_name: "María José",
          original_filename: "essay.docx",
        }),
      ),
    ).toBe("IA_Submissions/International_Trade_Law/PfDs/ITL-PFD-0003_Maria_Jose.docx");
  });
});
