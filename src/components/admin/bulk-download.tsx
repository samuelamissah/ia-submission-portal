"use client";

import { useEffect, useState } from "react";
import { Download, FolderDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Bulk download that writes documents straight into a folder on the admin's
 * computer, already organised as <Course>/<Category>/<REF_Name.ext>.
 *
 * Uses the File System Access API (Chrome, Edge, Opera). The chosen parent
 * folder is remembered, so later downloads only need a one-click permission
 * confirmation. Browsers without the API (Firefox, Safari) get the ZIP.
 */

// Minimal typings — the File System Access API is not in TypeScript's DOM lib yet.
type PermissionMode = { mode: "readwrite" };
interface DirHandle {
  name: string;
  getDirectoryHandle(name: string, opts?: { create?: boolean }): Promise<DirHandle>;
  getFileHandle(name: string, opts?: { create?: boolean }): Promise<FileHandle>;
  queryPermission?(opts: PermissionMode): Promise<PermissionState>;
  requestPermission?(opts: PermissionMode): Promise<PermissionState>;
}
interface FileHandle {
  createWritable(): Promise<{ write(data: Blob | string): Promise<void>; close(): Promise<void> }>;
}
type DirectoryPicker = (opts?: {
  id?: string;
  mode?: "readwrite";
  startIn?: string;
}) => Promise<DirHandle>;

interface Manifest {
  folderName: string;
  manifestCsv: string;
  files: { path: string[]; url: string }[];
}

const DB_NAME = "ia-portal";
const STORE = "handles";
const KEY = "download-root";

function idb<T>(run: (store: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}
const loadRoot = () => idb<DirHandle | undefined>((s) => s.get(KEY), "readonly").catch(() => undefined);
const saveRoot = (h: DirHandle) => idb((s) => s.put(h, KEY), "readwrite").catch(() => undefined);

function picker(): DirectoryPicker | undefined {
  return (window as unknown as { showDirectoryPicker?: DirectoryPicker }).showDirectoryPicker;
}

async function chooseRoot(): Promise<DirHandle> {
  const handle = await picker()!({ id: "ia-downloads", mode: "readwrite", startIn: "downloads" });
  await saveRoot(handle);
  return handle;
}

async function getRoot(forceChoose: boolean): Promise<DirHandle> {
  if (!forceChoose) {
    const saved = await loadRoot();
    if (saved?.queryPermission && saved.requestPermission) {
      const mode = { mode: "readwrite" } as const;
      if ((await saved.queryPermission(mode)) === "granted") return saved;
      if ((await saved.requestPermission(mode)) === "granted") return saved;
    }
  }
  return chooseRoot();
}

async function writeFile(dir: DirHandle, name: string, data: Blob | string) {
  const file = await dir.getFileHandle(name, { create: true });
  const out = await file.createWritable();
  await out.write(data);
  await out.close();
}

export function BulkDownload({
  params,
  label,
  zipLabel = "ZIP",
  variant = "outline",
}: {
  /** Query string for the download scope, e.g. { scope: "all" }. */
  params: Record<string, string>;
  label: string;
  zipLabel?: string;
  variant?: "outline" | "primary";
}) {
  const [supported, setSupported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  useEffect(() => setSupported(typeof picker() === "function"), []);

  const qs = new URLSearchParams(params).toString();
  const zipHref = `/api/admin/download?${qs}`;

  async function run(forceChoose = false) {
    setStatus(null);
    let root: DirHandle;
    try {
      root = await getRoot(forceChoose);
    } catch {
      return; // picker cancelled
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/admin/download/manifest?${qs}`, { cache: "no-store" });
      const data = (await res.json()) as Manifest & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not prepare the download.");

      const top = await root.getDirectoryHandle(data.folderName, { create: true });
      await writeFile(top, "_manifest.csv", data.manifestCsv);

      const dirCache = new Map<string, Promise<DirHandle>>();
      const dirFor = (parts: string[]) => {
        const key = parts.join("/");
        if (!dirCache.has(key)) {
          dirCache.set(
            key,
            parts.reduce<Promise<DirHandle>>(
              (p, name) => p.then((d) => d.getDirectoryHandle(name, { create: true })),
              Promise.resolve(top),
            ),
          );
        }
        return dirCache.get(key)!;
      };

      let done = 0;
      let failed = 0;
      setProgress({ done, total: data.files.length });

      const queue = [...data.files];
      const worker = async () => {
        for (let f = queue.shift(); f; f = queue.shift()) {
          try {
            const r = await fetch(f.url);
            if (!r.ok) throw new Error(String(r.status));
            const dir = await dirFor(f.path.slice(0, -1));
            await writeFile(dir, f.path[f.path.length - 1], await r.blob());
          } catch {
            failed++;
          }
          setProgress({ done: ++done, total: data.files.length });
        }
      };
      await Promise.all(Array.from({ length: 4 }, worker));

      const saved = data.files.length - failed;
      setStatus(
        failed === 0
          ? { ok: true, text: `Saved ${saved} file${saved === 1 ? "" : "s"} to ${root.name}/${data.folderName}` }
          : { ok: false, text: `Saved ${saved} of ${data.files.length}. ${failed} failed — try again.` },
      );
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : "Download failed." });
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  if (!supported) {
    return (
      <a href={zipHref}>
        <Button variant={variant} size="sm">
          <Download size={15} /> {label} ({zipLabel})
        </Button>
      </a>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button variant={variant} size="sm" onClick={() => run()} disabled={busy}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <FolderDown size={15} />}
          {busy && progress ? `Saving ${progress.done}/${progress.total}…` : label}
        </Button>
        {!busy && (
          <span className="text-xs text-ink-500">
            <button type="button" onClick={() => run(true)} className="underline-offset-2 hover:underline">
              Change folder
            </button>
            {" · "}
            <a href={zipHref} className="underline-offset-2 hover:underline">
              {zipLabel}
            </a>
          </span>
        )}
      </div>
      {status && (
        <p className={`text-xs ${status.ok ? "text-emerald-700" : "text-red-700"}`}>{status.text}</p>
      )}
    </div>
  );
}
