"use client";

import { useActionState } from "react";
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
    <form action={formAction} className="divide-y divide-ink-100">
      <div className="flex items-start justify-between gap-6 pb-5">
        <div>
          <label htmlFor="submissionsOpen" className="text-sm font-medium text-ink-900">
            Accept new submissions
          </label>
          <p className="mt-0.5 text-sm text-ink-500">
            Turn off to close the portal. Existing submissions stay available.
          </p>
        </div>
        <label className="inline-flex shrink-0 cursor-pointer items-center">
          <input
            id="submissionsOpen"
            name="submissionsOpen"
            type="checkbox"
            value="true"
            defaultChecked={settings.submissionsOpen}
            className="peer sr-only"
          />
          <span className="relative h-6 w-11 rounded-full bg-ink-300 transition-colors peer-checked:bg-navy-800 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy-500 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
        </label>
      </div>

      <div className="py-5">
        <Label htmlFor="maxUploadMb">Maximum file size (MB)</Label>
        <Input
          id="maxUploadMb"
          name="maxUploadMb"
          type="number"
          min={1}
          max={200}
          defaultValue={settings.maxUploadMb}
          className="max-w-[120px]"
        />
      </div>

      <div className="py-5">
        <Label htmlFor="confirmationEmailNote">Internal note (optional)</Label>
        <Textarea
          id="confirmationEmailNote"
          name="confirmationEmailNote"
          defaultValue={settings.confirmationEmailNote}
          placeholder="Only visible to staff."
          rows={3}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        {state && (
          <span className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
