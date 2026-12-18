"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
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
        setMessage({ ok: true, text: "Confirmation email sent successfully." });
      } else {
        setMessage({ ok: false, text: data.error ?? "The email could not be sent." });
      }
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "The email could not be sent." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" size="sm" onClick={retry} disabled={loading}>
        {loading ? <Loader2 className="animate-spin" size={15} /> : <Send size={15} />}
        {loading ? "Retrying…" : "Retry confirmation email"}
      </Button>
      {message && (
        <span
          className={`text-xs font-medium ${message.ok ? "text-emerald-600" : "text-red-600"}`}
        >
          {message.text}
        </span>
      )}
    </div>
  );
}
