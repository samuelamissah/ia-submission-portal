import { beforeEach, describe, expect, it, vi } from "vitest";

// One active submission in the database for the test student (or none).
let active: Record<string, unknown> | null = null;
const createSignedUploadUrl = vi.fn(async () => ({ data: { signedUrl: "https://x/upload", token: "t" }, error: null }));

vi.mock("../supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        limit: () => q,
        maybeSingle: async () => ({ data: active, error: null }),
      };
      return q;
    },
    storage: { from: () => ({ createSignedUploadUrl }) },
  }),
}));
vi.mock("../email-service", () => ({ deliverConfirmationEmail: vi.fn() }));

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-1234567890abcdef";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key-1234567890abcdef";
process.env.SMTP_HOST = "smtp.example.com";
process.env.SMTP_USER = "a@example.com";
process.env.SMTP_PASSWORD = "super-secret";
process.env.SMTP_FROM_EMAIL = "a@example.com";

import { initUpload, SubmissionError } from "../submission-service";

const base = {
  fields: {
    fullName: "Ama Mensah",
    studentId: "10901234",
    email: "ama@example.com",
    course: "Public International Law",
    studentCategory: "Regular",
  },
  fileName: "ia.pdf",
  fileSize: 1024,
  fileType: "application/pdf",
  maxUploadBytes: 25 * 1024 * 1024,
};
const late = { deadline: "2026-12-22T17:00:00.000Z" };
const code = (p: Promise<unknown>) =>
  p.then(() => "OK", (e) => (e instanceof SubmissionError ? e.code : String(e)));

describe("on-time submissions are locked after the deadline", () => {
  beforeEach(() => {
    active = null;
  });

  it("a late first submission is allowed", async () => {
    expect(await code(initUpload({ ...base, late }))).toBe("OK");
  });

  it("a late submission cannot replace an on-time one, even with the right reference", async () => {
    active = { id: "1", reference: "PIL-REG-0001", is_late: false };
    expect(await code(initUpload({ ...base, late }))).toBe("LOCKED");
    expect(
      await code(initUpload({ ...base, late, replacePrevious: true, previousReference: "PIL-REG-0001" })),
    ).toBe("LOCKED");
  });

  it("a late submission can replace the student's own late one", async () => {
    active = { id: "1", reference: "PIL-REG-0400", is_late: true };
    expect(await code(initUpload({ ...base, late }))).toBe("DUPLICATE");
    expect(
      await code(initUpload({ ...base, late, replacePrevious: true, previousReference: "PIL-REG-0400" })),
    ).toBe("OK");
  });

  it("before the deadline, replacing still works as before", async () => {
    active = { id: "1", reference: "PIL-REG-0001", is_late: false };
    expect(await code(initUpload({ ...base }))).toBe("DUPLICATE");
    expect(
      await code(initUpload({ ...base, replacePrevious: true, previousReference: "PIL-REG-0001" })),
    ).toBe("OK");
  });
});
