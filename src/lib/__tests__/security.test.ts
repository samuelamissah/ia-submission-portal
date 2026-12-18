import { describe, expect, it } from "vitest";
import { validateFileMeta, validateMagicBytes } from "@/lib/security";
import { CATEGORY_BY_CODE } from "@/lib/constants";

const MB = 1024 * 1024;

describe("validateFileMeta", () => {
  it("accepts a valid PDF within the size limit", () => {
    const r = validateFileMeta("assignment.pdf", 2 * MB, "application/pdf", 25 * MB);
    expect(r.ok).toBe(true);
    expect(r.extension).toBe("pdf");
  });

  it("rejects disallowed extensions regardless of MIME", () => {
    const r = validateFileMeta("virus.exe", 1000, "application/pdf", 25 * MB);
    expect(r.ok).toBe(false);
  });

  it("rejects files exceeding the maximum size", () => {
    const r = validateFileMeta("big.pdf", 30 * MB, "application/pdf", 25 * MB);
    expect(r.ok).toBe(false);
  });

  it("rejects empty files", () => {
    const r = validateFileMeta("empty.pdf", 0, "application/pdf", 25 * MB);
    expect(r.ok).toBe(false);
  });

  it("rejects a declared MIME that contradicts the extension", () => {
    const r = validateFileMeta("doc.pdf", 1000, "image/png", 25 * MB);
    expect(r.ok).toBe(false);
  });

  it("tolerates an empty or generic declared MIME", () => {
    expect(validateFileMeta("doc.docx", 1000, "", 25 * MB).ok).toBe(true);
    expect(
      validateFileMeta("doc.doc", 1000, "application/octet-stream", 25 * MB).ok,
    ).toBe(true);
  });
});

describe("validateMagicBytes", () => {
  it("detects a genuine PDF header", () => {
    expect(validateMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), "pdf")).toBe(
      true,
    );
  });

  it("detects a DOCX (zip) header", () => {
    expect(validateMagicBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), "docx")).toBe(true);
  });

  it("rejects content whose header does not match the extension", () => {
    expect(validateMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]), "docx")).toBe(false);
  });

  it("rejects content that is too short to match", () => {
    expect(validateMagicBytes(new Uint8Array([0x25, 0x50]), "pdf")).toBe(false);
  });
});

describe("category definitions", () => {
  it("maps codes to storage folders", () => {
    expect(CATEGORY_BY_CODE["PIL-REG"].courseSlug).toBe("Public_International_Law");
    expect(CATEGORY_BY_CODE["PIL-PFD"].categorySlug).toBe("PfDs");
    expect(CATEGORY_BY_CODE["ITL-PFD"].categorySlug).toBe("PfDs");
  });
});
