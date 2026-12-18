"use client";

import { useActionState } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { updateSettingsAction, type SettingsActionResult } from "./actions";
import type { AppSettings } from "@/lib/settings";

export function SettingsForm({ settings }: { settings: AppSettings }) {
  const [state, formAction, pending] = useActionState<SettingsActionResult | null, FormData>(
    updateSettingsAction,
    null,
  );

  return (
    <form action={formAction} className="space-y-6">
      <div className="rounded-lg border border-navy-100 bg-white p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="submissionsOpen" className="mb-1">
              Accept new submissions
            </Label>
            <p className="text-sm text-navy-500">
              When enabled, students can submit IA documents. Disable to close the portal —
              existing submissions remain available for download.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              id="submissionsOpen"
              name="submissionsOpen"
              type="checkbox"
              value="true"
              defaultChecked={settings.submissionsOpen}
              className="peer sr-only"
            />
            <span className="relative h-6 w-11 rounded-full bg-navy-200 transition-colors peer-checked:bg-emerald-500">
              <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
            </span>
            <span className="text-sm font-medium text-navy-700">
              {settings.submissionsOpen ? "Open" : "Closed"}
            </span>
          </label>
        </div>
      </div>

      <div className="rounded-lg border border-navy-100 bg-white p-5">
        <Label htmlFor="maxUploadMb" className="mb-1">
          Maximum upload size (MB)
        </Label>
        <p className="mb-3 text-sm text-navy-500">
          Applied to both the portal validation and the storage bucket policy.
        </p>
        <Input
          id="maxUploadMb"
          name="maxUploadMb"
          type="number"
          min={1}
          max={200}
          defaultValue={settings.maxUploadMb}
          className="max-w-[160px]"
        />
      </div>

      <div className="rounded-lg border border-navy-100 bg-white p-5">
        <Label htmlFor="confirmationEmailNote" className="mb-1">
          Confirmation email note (optional)
        </Label>
        <p className="mb-3 text-sm text-navy-500">
          Internal note shown to administrators alongside confirmation settings.
        </p>
        <Textarea
          id="confirmationEmailNote"
          name="confirmationEmailNote"
          defaultValue={settings.confirmationEmailNote}
          placeholder="e.g. Confirmations are sent from the Assignments Office mailbox."
          rows={3}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
          {pending ? "Saving…" : "Save settings"}
        </Button>
        {state && (
          <span
            className={`inline-flex items-center gap-1.5 text-sm font-medium ${
              state.ok ? "text-emerald-600" : "text-red-600"
            }`}
          >
            {state.ok && <CheckCircle2 size={15} />}
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
