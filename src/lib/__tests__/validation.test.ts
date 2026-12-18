import { describe, expect, it } from "vitest";
import {
  submissionFieldsSchema,
  studentIdSchema,
  emailSchema,
  fieldErrors,
} from "@/lib/validation";

describe("studentIdSchema", () => {
  it("accepts varied institutional formats (format-agnostic)", () => {
    for (const id of ["12345", "LAW/2024/001", "stu-9981", "A.1234"]) {
      expect(studentIdSchema.safeParse(id).success).toBe(true);
    }
  });

  it("rejects IDs that are too short", () => {
    expect(studentIdSchema.safeParse("ab").success).toBe(false);
  });

  it("rejects IDs starting with a separator or containing symbols", () => {
    expect(studentIdSchema.safeParse("/12345").success).toBe(false);
    expect(studentIdSchema.safeParse("12#45").success).toBe(false);
  });
});

describe("emailSchema", () => {
  it("accepts a valid address", () => {
    expect(emailSchema.safeParse("student@university.edu").success).toBe(true);
  });

  it("rejects an invalid address", () => {
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
  });
});

describe("submissionFieldsSchema", () => {
  const valid = {
    fullName: "Ada Lovelace",
    studentId: "LAW/2024/001",
    email: "ada@university.edu",
    course: "Public International Law",
    studentCategory: "Regular",
  };

  it("accepts a complete valid submission", () => {
    expect(submissionFieldsSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects an unknown course", () => {
    const r = submissionFieldsSchema.safeParse({ ...valid, course: "Underwater Basketry" });
    expect(r.success).toBe(false);
  });

  it("rejects an unknown student category", () => {
    const r = submissionFieldsSchema.safeParse({ ...valid, studentCategory: "Guest" });
    expect(r.success).toBe(false);
  });

  it("flattens issues into per-field messages", () => {
    const r = submissionFieldsSchema.safeParse({ ...valid, email: "bad" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const errors = fieldErrors(r.error);
      expect(errors.email).toBeTruthy();
    }
  });
});
