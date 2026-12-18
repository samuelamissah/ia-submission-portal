"use client";

import { useActionState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { updateSettingsAction, type SettingsActionResult } from "./actions";
import type { AppSettings } from "@/lib/settings";
import { formatDeadline, toDateTimeInputValue } from "@/lib/format";

export function SettingsForm({
  settings,
  deadlinePassed,
}: {
  settings: AppSettings;
  deadlinePassed: boolean;
}) {
  const [state, formAction, pending] = useActionState<SettingsActionResult | null, FormData>(
    updateSettingsAction,
    null,
  );
  const deadlineRef = useRef<HTMLInputElement>(null);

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
        <Label htmlFor="submissionDeadline">Deadline (Ghana time, GMT)</Label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            ref={deadlineRef}
            id="submissionDeadline"
            name="submissionDeadline"
            type="datetime-local"
            defaultValue={toDateTimeInputValue(settings.submissionDeadline)}
            className="max-w-[240px]"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              if (deadlineRef.current) deadlineRef.current.value = "";
            }}
          >
            No deadline
          </Button>
        </div>
        <p className="mt-1.5 text-[13px] text-ink-500">
          {settings.submissionDeadline
            ? deadlinePassed
              ? `The deadline (${formatDeadline(settings.submissionDeadline)}) has passed, so submissions are closed. Set a later time to reopen.`
              : `Submissions close automatically at ${formatDeadline(settings.submissionDeadline)}.`
            : "Optional. Submissions close automatically at this time. Leave empty for no deadline."}{" "}
          Students who started uploading before the deadline can still finish.
        </p>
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
