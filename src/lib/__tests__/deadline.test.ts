import { describe, expect, it, vi } from "vitest";

vi.mock("../supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));

import { submissionWindow, type AppSettings } from "../settings";
import { formatDeadline, toDateTimeInputValue } from "../format";

const base: AppSettings = {
  submissionsOpen: true,
  maxUploadMb: 25,
  confirmationEmailNote: "",
  submissionDeadline: null,
  lateSubmissionsOpen: false,
  lateOpensAt: null,
  lateDeadline: null,
};

describe("submissionWindow", () => {
  const deadline = "2026-12-19T17:00:00.000Z";

  it("is open with no deadline", () => {
    expect(submissionWindow(base)).toEqual({ accepting: true, late: false, deadline: null, lateOpensAt: null, lateDeadline: null });
  });

  it("is open before the deadline", () => {
    const w = submissionWindow({ ...base, submissionDeadline: deadline }, new Date("2026-12-19T16:59:59Z"));
    expect(w.accepting).toBe(true);
  });

  it("closes exactly at the deadline", () => {
    const w = submissionWindow({ ...base, submissionDeadline: deadline }, new Date(deadline));
    expect(w).toEqual({ accepting: false, reason: "deadline", deadline, lateOpensAt: null, lateDeadline: null });
  });

  it("reports a manual close even before the deadline", () => {
    const w = submissionWindow(
      { ...base, submissionsOpen: false, submissionDeadline: deadline },
      new Date("2026-12-01T00:00:00Z"),
    );
    expect(w).toMatchObject({ accepting: false, reason: "closed" });
  });
});

describe("deadline formatting (Ghana time = GMT)", () => {
  it("formats in GMT", () => {
    expect(formatDeadline("2026-12-19T17:00:00.000Z")).toBe("Sat, 19 Dec 2026, 17:00 GMT");
  });

  it("round-trips through the datetime-local input value", () => {
    const value = toDateTimeInputValue("2026-12-19T17:00:00.000Z");
    expect(value).toBe("2026-12-19T17:00");
    expect(new Date(`${value}:00Z`).toISOString()).toBe("2026-12-19T17:00:00.000Z");
  });
});
