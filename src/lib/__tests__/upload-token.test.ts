import { beforeEach, describe, expect, it } from "vitest";

// The upload token derives its signing key from the service role key, and the
// shared env validator requires the full server config to be present.
beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-1234567890abcdef";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key-1234567890abcdef";
  process.env.SMTP_HOST = "smtp.example.com";
  process.env.SMTP_USER = "assignments@example.com";
  process.env.SMTP_PASSWORD = "super-secret";
  process.env.SMTP_FROM_EMAIL = "assignments@example.com";
});

const payload = {
  categoryCode: "PIL-REG" as const,
  course: "Public International Law",
  studentCategory: "Regular",
  fullName: "Ada Lovelace",
  studentId: "LAW/2024/001",
  studentIdNormalized: "LAW/2024/001",
  email: "ada@example.com",
  originalFilename: "ia.pdf",
  storagePath: "Public_International_Law/Regular/xyz.pdf",
  fileSize: 2048,
  mimeType: "application/pdf",
  extension: "pdf",
};

describe("upload token signing", () => {
  it("round-trips a signed payload", async () => {
    const { signUploadToken, verifyUploadToken } = await import("@/lib/upload-token");
    const token = signUploadToken(payload);
    const decoded = verifyUploadToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.storagePath).toBe(payload.storagePath);
    expect(decoded?.studentIdNormalized).toBe(payload.studentIdNormalized);
    expect(decoded?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("rejects a payload tampered with after signing", async () => {
    const { signUploadToken, verifyUploadToken } = await import("@/lib/upload-token");
    const token = signUploadToken(payload);
    const sig = token.split(".")[1];
    const forged = Buffer.from(
      JSON.stringify({ ...payload, storagePath: "evil/redirect.pdf" }),
    ).toString("base64url");
    expect(verifyUploadToken(`${forged}.${sig}`)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const { signUploadToken, verifyUploadToken } = await import("@/lib/upload-token");
    const token = signUploadToken(payload, -10);
    expect(verifyUploadToken(token)).toBeNull();
  });

  it("rejects malformed tokens", async () => {
    const { verifyUploadToken } = await import("@/lib/upload-token");
    expect(verifyUploadToken("garbage")).toBeNull();
    expect(verifyUploadToken("a.b.c")).toBeNull();
  });
});
