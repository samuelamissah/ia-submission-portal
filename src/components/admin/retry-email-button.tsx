"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function RetryEmailButton({ submissionId }: { submissionId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function retry() {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/retry-email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ submissionId }),
      });
      const data = await res.json();
      if (res.ok && data.status === "sent") {
        setMessage({ ok: true, text: "Sent." });
      } else {
        setMessage({ ok: false, text: data.error ?? "Could not send." });
      }
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "Could not send." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" size="sm" onClick={retry} disabled={loading}>
        {loading ? "Sending…" : "Resend email"}
      </Button>
      {message && (
        <span className={`text-[13px] ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </span>
      )}
    </div>
  );
}
