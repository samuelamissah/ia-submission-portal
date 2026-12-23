import { createHmac, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "./env";
import type { CategoryCode } from "./constants";

/**
 * A short-lived, tamper-proof token binding a validated submission to a specific
 * storage object. Created at /init and verified at /complete so the client can
 * never alter names, IDs, paths or sizes between the two steps.
 */
export interface UploadTokenPayload {
  categoryCode: CategoryCode;
  course: string;
  studentCategory: string;
  fullName: string;
  studentId: string;
  studentIdNormalized: string;
  email: string;
  originalFilename: string;
  storagePath: string;
  fileSize: number;
  mimeType: string;
  extension: string;
  /** Student ticked "replace my earlier submission". */
  replacePrevious?: boolean;
  /** Submitted in the late window, and the deadline that was missed. */
  late?: boolean;
  deadlineAt?: string | null;
  iat?: number; // unix seconds, issue time
  exp: number; // unix seconds
}

function signingKey(): string {
  return `ia-upload:${getServerEnv().SUPABASE_SERVICE_ROLE_KEY}`;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

export function signUploadToken(
  payload: Omit<UploadTokenPayload, "exp" | "iat">,
  ttlSeconds = 1800,
): string {
  const now = Math.floor(Date.now() / 1000);
  const body: UploadTokenPayload = { ...payload, iat: now, exp: now + ttlSeconds };
  const data = b64url(JSON.stringify(body));
  const sig = createHmac("sha256", signingKey()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyUploadToken(token: string): UploadTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = createHmac("sha256", signingKey()).update(data).digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString()) as UploadTokenPayload;
    if (typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
