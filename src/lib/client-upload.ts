/** Browser-only helper: upload a file to a Supabase signed upload URL with progress. */

export interface UploadProgressOptions {
  url: string;
  file: File;
  contentType: string;
  anonKey: string;
  onProgress?: (percent: number) => void;
}

/**
 * PUT the file to a signed upload URL using XHR so we get real upload progress.
 * Resolves on success, rejects with a readable Error otherwise.
 */
export function putWithProgress(opts: UploadProgressOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", opts.url, true);
    xhr.setRequestHeader("apikey", opts.anonKey);
    xhr.setRequestHeader("authorization", `Bearer ${opts.anonKey}`);
    xhr.setRequestHeader("content-type", opts.contentType);
    xhr.setRequestHeader("cache-control", "max-age=0");
    xhr.setRequestHeader("x-upsert", "false");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && opts.onProgress) {
        opts.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        opts.onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.onabort = () => reject(new Error("Upload aborted"));

    xhr.send(opts.file);
  });
}
