"use client";

import { useActionState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { updateSettingsAction, type SettingsActionResult } from "./actions";
import type { AppSettings, SubmissionWindow } from "@/lib/settings";
import { formatDeadline, toDateTimeInputValue } from "@/lib/format";

export function SettingsForm({
  settings,
  deadlinePassed,
  window,
}: {
  settings: AppSettings;
  deadlinePassed: boolean;
  window: SubmissionWindow;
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
              ? `The deadline (${formatDeadline(settings.submissionDeadline)}) has passed. ${
                  window.accepting ? "Late submissions are open (below)." : "Submissions are closed unless you allow late submissions below."
                }`
              : `Submissions close automatically at ${formatDeadline(settings.submissionDeadline)}.`
            : "Optional. Submissions close automatically at this time. Leave empty for no deadline."}{" "}
          Students who started uploading before the deadline can still finish.
        </p>
      </div>

      <div className="py-5">
        <div className="flex items-start justify-between gap-6">
          <div>
            <label htmlFor="lateSubmissionsOpen" className="text-sm font-medium text-ink-900">
              Accept late submissions
            </label>
            <p className="mt-0.5 text-sm text-ink-500">
              After the deadline, students can still submit. Every late submission is marked{" "}
              <strong>Late</strong> with how late it was, and downloads put it in a separate{" "}
              <strong>Late</strong> folder.
            </p>
          </div>
          <label className="inline-flex shrink-0 cursor-pointer items-center">
            <input
              id="lateSubmissionsOpen"
              name="lateSubmissionsOpen"
              type="checkbox"
              value="true"
              defaultChecked={settings.lateSubmissionsOpen}
              className="peer sr-only"
            />
            <span className="relative h-6 w-11 rounded-full bg-ink-300 transition-colors peer-checked:bg-navy-800 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy-500 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
          </label>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TimeField
            id="lateOpensAt"
            label="Late submissions open"
            value={settings.lateOpensAt}
            clearLabel="Right after deadline"
          />
          <TimeField
            id="lateDeadline"
            label="Late submissions close"
            value={settings.lateDeadline}
            clearLabel="No end time"
          />
        </div>
        <p className="mt-2 text-[13px] text-ink-500">
          Ghana time (GMT). The portal opens and closes late submissions by itself at these times.
          Leave the open time empty to open them straight after the deadline, and the close time
          empty to keep them open until you turn this off.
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

function TimeField({
  id,
  label,
  value,
  clearLabel,
}: {
  id: string;
  label: string;
  value: string | null;
  clearLabel: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        ref={ref}
        id={id}
        name={id}
        type="datetime-local"
        defaultValue={toDateTimeInputValue(value)}
        className="max-w-[240px]"
      />
      <button
        type="button"
        onClick={() => {
          if (ref.current) ref.current.value = "";
        }}
        className="mt-1 text-[13px] text-navy-700 underline-offset-2 hover:underline"
      >
        Clear ({clearLabel.toLowerCase()})
      </button>
    </div>
  );
}
