import { describe, expect, it, vi } from "vitest";

vi.mock("../supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("../email-service", () => ({ deliverConfirmationEmail: vi.fn() }));

import { normalizeReference, referencesMatch } from "../submission-service";

describe("replacement reference check", () => {
  it("accepts the exact reference", () => {
    expect(referencesMatch("PIL-REG-0012", "PIL-REG-0012")).toBe(true);
  });
  it("ignores case, spaces and leading zeros", () => {
    expect(referencesMatch(" pil-reg-12 ", "PIL-REG-0012")).toBe(true);
    expect(referencesMatch("itl-pfd-0001", "ITL-PFD-0001")).toBe(true);
  });
  it("rejects a different reference", () => {
    expect(referencesMatch("PIL-REG-0013", "PIL-REG-0012")).toBe(false);
    expect(referencesMatch("ITL-REG-0012", "PIL-REG-0012")).toBe(false);
    expect(referencesMatch("PIL-REG-120", "PIL-REG-0012")).toBe(false);
  });
  it("rejects an empty reference", () => {
    expect(referencesMatch("", "PIL-REG-0012")).toBe(false);
    expect(referencesMatch("   ", "PIL-REG-0012")).toBe(false);
  });
  it("normalises typed references", () => {
    expect(normalizeReference(" pil - reg-1 ")).toBe("PIL-REG-1");
  });
});
