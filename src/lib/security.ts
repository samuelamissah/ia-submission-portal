import { randomUUID } from "node:crypto";
import {
  ALLOWED_EXTENSIONS,
  ALLOWED_FILE_TYPES,
  STORAGE_BUCKET,
  type CategoryDefinition,
} from "./constants";
import { getExtension } from "./utils";

export interface FileMetaValidation {
  ok: boolean;
  error?: string;
  extension?: string;
  mimeType?: string;
}

/**
 * Validate client-declared file metadata (name / size / type) before an upload
 * is authorised. Byte-level validation happens again after the object is stored.
 */
export function validateFileMeta(
  fileName: string,
  fileSize: number,
  fileType: string,
  maxBytes: number,
): FileMetaValidation {
  if (!fileName) return { ok: false, error: "A document is required." };
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    return { ok: false, error: "The selected file is empty." };
  }
  if (fileSize > maxBytes) {
    return {
      ok: false,
      error: `File exceeds the maximum size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }

  const extension = getExtension(fileName);
  if (!extension || !ALLOWED_EXTENSIONS.includes(extension)) {
    return { ok: false, error: "Only PDF, DOC or DOCX documents are accepted." };
  }

  const type = ALLOWED_FILE_TYPES.find((t) => t.extension === extension)!;
  const declared = (fileType || "").toLowerCase();
  const acceptable = [type.mime, "application/octet-stream", ""];
  if (declared && !acceptable.includes(declared)) {
    return { ok: false, error: "The file's reported type does not match its extension." };
  }

  return { ok: true, extension, mimeType: type.mime };
}

/** Validate the raw leading bytes against the expected magic number. */
export function validateMagicBytes(head: Uint8Array, extension: string): boolean {
  const type = ALLOWED_FILE_TYPES.find((t) => t.extension === extension);
  if (!type) return false;
  return type.magic.every((byte, i) => head[i] === byte);
}

/** Build a collision-proof, non-guessable storage path for a submission. */
export function buildStoragePath(category: CategoryDefinition, extension: string): string {
  const safeExt = ALLOWED_EXTENSIONS.includes(extension) ? extension : "pdf";
  return `${category.courseSlug}/${category.categorySlug}/${randomUUID()}.${safeExt}`;
}

// -----------------------------------------------------------------------------
// Simple in-process sliding-window rate limiter.
//
// NOTE: this is per-instance and therefore best-effort on serverless platforms
// (Vercel may run multiple instances). It still stops trivial abuse; for strict
// guarantees, swap in a shared store (Upstash Redis / a Supabase table).
// -----------------------------------------------------------------------------
const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, max: number, windowSeconds: number): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);

  if (hits.length >= max) {
    buckets.set(key, hits);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((windowMs - (now - hits[0])) / 1000),
    };
  }

  hits.push(now);
  buckets.set(key, hits);

  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }

  return { allowed: true, remaining: max - hits.length, retryAfterSeconds: 0 };
}

/** Extract the best-available client IP from proxy headers. */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? headers.get("cf-connecting-ip") ?? "unknown";
}

export const BUCKET_NAME = STORAGE_BUCKET;
