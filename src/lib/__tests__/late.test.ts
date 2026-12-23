import { describe, expect, it, vi } from "vitest";

vi.mock("../supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));

import { submissionWindow, type AppSettings } from "../settings";
import { formatLateBy } from "../format";

const deadline = "2026-12-22T17:00:00.000Z";
const base: AppSettings = {
  submissionsOpen: true,
  maxUploadMb: 25,
  confirmationEmailNote: "",
  submissionDeadline: deadline,
  lateSubmissionsOpen: false,
  lateOpensAt: null,
  lateDeadline: null,
};
const after = new Date("2026-12-23T09:00:00Z");

describe("late submission window", () => {
  it("is on time before the deadline even when late submissions are allowed", () => {
    const w = submissionWindow({ ...base, lateSubmissionsOpen: true }, new Date("2026-12-22T16:59:59Z"));
    expect(w).toMatchObject({ accepting: true, late: false });
  });
  it("is closed after the deadline when late submissions are off", () => {
    expect(submissionWindow(base, after)).toMatchObject({ accepting: false, reason: "deadline" });
  });
  it("is late after the deadline when late submissions are on", () => {
    expect(submissionWindow({ ...base, lateSubmissionsOpen: true }, after)).toMatchObject({
      accepting: true,
      late: true,
      deadline,
    });
  });
  it("closes at the late cut-off", () => {
    const s = { ...base, lateSubmissionsOpen: true, lateDeadline: "2026-12-23T09:00:00.000Z" };
    expect(submissionWindow(s, new Date("2026-12-23T08:59:59Z"))).toMatchObject({ accepting: true, late: true });
    expect(submissionWindow(s, after)).toMatchObject({ accepting: false, reason: "late_deadline" });
  });
  it("opens and closes automatically on schedule", () => {
    const s = {
      ...base,
      lateSubmissionsOpen: true,
      lateOpensAt: "2026-12-27T08:00:00.000Z",
      lateDeadline: "2026-12-28T17:00:00.000Z",
    };
    expect(submissionWindow(s, new Date("2026-12-22T16:00:00Z"))).toMatchObject({ accepting: true, late: false });
    expect(submissionWindow(s, new Date("2026-12-24T10:00:00Z"))).toMatchObject({
      accepting: false,
      reason: "late_not_open",
      lateOpensAt: "2026-12-27T08:00:00.000Z",
    });
    expect(submissionWindow(s, new Date("2026-12-27T08:00:00Z"))).toMatchObject({ accepting: true, late: true });
    expect(submissionWindow(s, new Date("2026-12-28T16:59:59Z"))).toMatchObject({ accepting: true, late: true });
    expect(submissionWindow(s, new Date("2026-12-28T17:00:00Z"))).toMatchObject({ accepting: false, reason: "late_deadline" });
  });
  it("ignores late times when late submissions are off", () => {
    const s = { ...base, lateOpensAt: "2026-12-22T17:00:00.000Z", lateDeadline: "2026-12-30T00:00:00.000Z" };
    expect(submissionWindow(s, after)).toMatchObject({ accepting: false, reason: "deadline", lateOpensAt: null });
  });
  it("the manual switch still closes everything", () => {
    const w = submissionWindow({ ...base, lateSubmissionsOpen: true, submissionsOpen: false }, after);
    expect(w).toMatchObject({ accepting: false, reason: "closed" });
  });
  it("ignores the late cut-off when late submissions are off", () => {
    const w = submissionWindow({ ...base, lateDeadline: "2026-12-30T00:00:00.000Z" }, after);
    expect(w).toMatchObject({ accepting: false, reason: "deadline", lateDeadline: null });
  });
});

describe("formatLateBy", () => {
  it("formats minutes, hours and days", () => {
    expect(formatLateBy("2026-12-22T17:00:20Z", deadline)).toBe("1 min");
    expect(formatLateBy("2026-12-22T17:45:00Z", deadline)).toBe("45 min");
    expect(formatLateBy("2026-12-22T20:10:00Z", deadline)).toBe("3 h 10 min");
    expect(formatLateBy("2026-12-24T21:00:00Z", deadline)).toBe("2 days 4 h");
    expect(formatLateBy("2026-12-23T17:00:00Z", deadline)).toBe("1 day");
  });
  it("is empty without a deadline", () => {
    expect(formatLateBy("2026-12-22T17:45:00Z", null)).toBe("");
  });
});
