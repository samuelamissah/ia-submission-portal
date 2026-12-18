import { describe, expect, it } from "vitest";
import { normalizeStudentId, slugifyName, getExtension, formatBytes } from "@/lib/utils";

describe("normalizeStudentId", () => {
  it("trims, uppercases and removes internal whitespace", () => {
    expect(normalizeStudentId("  ab 12 cd ")).toBe("AB12CD");
  });

  it("is case- and whitespace-insensitive for duplicate detection", () => {
    expect(normalizeStudentId("Law/2024/001")).toBe(
      normalizeStudentId("law/2024/001 "),
    );
  });
});

describe("slugifyName", () => {
  it("makes a filesystem-safe name", () => {
    expect(slugifyName("John O'Brien")).toBe("John_OBrien");
  });

  it("falls back when nothing usable remains", () => {
    expect(slugifyName("!!!")).toBe("student");
  });
});

describe("getExtension", () => {
  it("returns a lowercase extension without the dot", () => {
    expect(getExtension("Assignment.PDF")).toBe("pdf");
    expect(getExtension("no-extension")).toBe("");
  });
});

describe("formatBytes", () => {
  it("formats human-readable sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1024 * 1024)).toBe("1.0 MB");
    expect(formatBytes(15 * 1024 * 1024)).toBe("15 MB");
  });
});
