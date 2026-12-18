/** Build a safe Content-Disposition header preserving the original filename. */
export function contentDisposition(filename: string, type: "attachment" | "inline" = "attachment"): string {
  const asciiFallback = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(filename);
  return `${type}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

/** Sanitise a value for use inside a download filename. */
export function safeFileToken(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, "_");
}

export function timestampToken(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
