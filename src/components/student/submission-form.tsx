"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError, FieldHint, RequiredMark } from "@/components/ui/input";
import { formatDeadline } from "@/lib/format";
import { Alert } from "@/components/ui/alert";
import {
  ALLOWED_EXTENSIONS,
  COURSES,
  STORAGE_BUCKET,
  STUDENT_CATEGORIES,
} from "@/lib/constants";
import {
  submissionFieldsSchema,
  fieldErrors,
  studentIdSchema,
} from "@/lib/validation";
import { putWithProgress } from "@/lib/client-upload";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { publicEnv } from "@/lib/env";
import { cn, formatBytes, getExtension, normalizeStudentId } from "@/lib/utils";

interface SuccessInfo {
  reference: string;
  studentName: string;
  studentId: string;
  studentEmail: string;
  course: string;
  studentCategory: string;
  originalFilename: string;
  createdAt: string;
  emailStatus: "sent" | "failed";
  replacedReference: string | null;
  late: boolean;
}

type Stage = "idle" | "working" | "success";

export interface LateWindow {
  deadline: string | null;
  lateDeadline: string | null;
}

export function SubmissionForm({
  maxUploadMb,
  late = null,
}: {
  maxUploadMb: number;
  /** Set after the deadline, when late submissions are accepted. */
  late?: LateWindow | null;
}) {
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [course, setCourse] = useState("");
  const [studentCategory, setStudentCategory] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [replacePrevious, setReplacePrevious] = useState(false);
  const [previousReference, setPreviousReference] = useState("");
  // Set when the server says this Student ID has already submitted.
  const [duplicateKey, setDuplicateKey] = useState<string | null>(null);
  const replaceBoxRef = useRef<HTMLDivElement>(null);
  const currentKey = normalizeStudentId(studentId);
  // Set when that earlier submission was on time and the deadline has passed.
  const [lockedKey, setLockedKey] = useState<string | null>(null);
  const showLocked = lockedKey !== null && lockedKey === currentKey;
  const showReplace = !showLocked && duplicateKey !== null && duplicateKey === currentKey;

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");
  const [success, setSuccess] = useState<SuccessInfo | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const maxBytes = maxUploadMb * 1024 * 1024;

  // As soon as the Student ID is filled in, ask whether this student has already
  // submitted (for either course). Only a hint: submitting runs the real check again.
  useEffect(() => {
    if (!studentIdSchema.safeParse(studentId).success) return;
    const key = normalizeStudentId(studentId);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/submissions/check", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ studentId }),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { alreadySubmitted?: boolean; locked?: boolean };
        if (data.locked && !controller.signal.aborted) {
          setLockedKey(key);
        } else if (data.alreadySubmitted && !controller.signal.aborted) {
          setReplacePrevious(false);
          setPreviousReference("");
          setDuplicateKey(key);
        }
      } catch {
        // Offline or cancelled: the check on submit still applies.
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [studentId]);

  function pickFile(selected: File | null) {
    setErrors((e) => ({ ...e, document: "" }));
    if (!selected) {
      setFile(null);
      return;
    }
    const ext = getExtension(selected.name);
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setErrors((e) => ({ ...e, document: "Only PDF, DOC or DOCX documents are accepted." }));
      setFile(null);
      return;
    }
    if (selected.size > maxBytes) {
      setErrors((e) => ({ ...e, document: `File exceeds the maximum size of ${maxUploadMb} MB.` }));
      setFile(null);
      return;
    }
    setFile(selected);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const dropped = event.dataTransfer.files?.[0] ?? null;
    pickFile(dropped);
  }

  async function uploadFile(init: {
    uploadUrl: string;
    uploadToken: string;
    storagePath: string;
    contentType: string;
  }) {
    if (!file) throw new Error("No file selected");
    try {
      await putWithProgress({
        url: init.uploadUrl,
        file,
        contentType: init.contentType,
        anonKey: publicEnv.supabaseAnonKey,
        onProgress: (p) => setProgress(p),
      });
    } catch {
      // Fallback to the official client (multipart) if the raw PUT is rejected.
      setStatusText("Finalising upload…");
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .uploadToSignedUrl(init.storagePath, init.uploadToken, file, {
          contentType: init.contentType,
        });
      if (error) throw new Error(error.message);
      setProgress(100);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setGeneralError(null);

    // Client-side validation (server validates again — never trust the client).
    const parsed = submissionFieldsSchema.safeParse({
      fullName,
      studentId,
      email,
      course,
      studentCategory,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    if (!file) {
      setErrors((e) => ({ ...e, document: "Please attach your IA document." }));
      return;
    }
    if (showLocked) {
      replaceBoxRef.current?.focus();
      return;
    }
    if (showReplace && !replacePrevious) {
      setErrors((e) => ({ ...e, replacePrevious: "required" }));
      replaceBoxRef.current?.focus();
      return;
    }
    if (showReplace && replacePrevious && !previousReference.trim()) {
      setErrors((e) => ({
        ...e,
        previousReference: "Enter the reference from your earlier confirmation email.",
      }));
      document.getElementById("previousReference")?.focus();
      return;
    }
    setErrors({});

    try {
      setStage("working");
      setProgress(0);
      setStatusText("Validating submission…");

      const initRes = await fetch("/api/submissions/init", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          replacePrevious: showReplace && replacePrevious,
          previousReference: showReplace && replacePrevious ? previousReference : "",
        }),
      });
      const initData = await initRes.json();
      if (!initRes.ok) {
        setStage("idle");
        if (initData.code === "LOCKED") {
          setLockedKey(currentKey);
          setGeneralError(null);
          requestAnimationFrame(() => {
            replaceBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
            replaceBoxRef.current?.focus({ preventScroll: true });
          });
          return;
        }
        if (initData.code === "DUPLICATE" || initData.errors?.previousReference) {
          // Not a failure: show the replace option instead of a red error.
          setDuplicateKey(currentKey);
          if (initData.errors) setErrors(initData.errors);
          setGeneralError(null);
          requestAnimationFrame(() => {
            replaceBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
            replaceBoxRef.current?.focus({ preventScroll: true });
          });
          return;
        }
        if (initData.errors) setErrors(initData.errors);
        setGeneralError(initData.error ?? "Your submission could not be started.");
        return;
      }

      setStatusText("Uploading document…");
      await uploadFile(initData);

      setStatusText("Confirming submission…");
      const completeRes = await fetch("/api/submissions/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: initData.token }),
      });
      const completeData = await completeRes.json();
      if (!completeRes.ok) {
        if (completeData.errors) setErrors(completeData.errors);
        setGeneralError(completeData.error ?? "Your submission could not be completed.");
        setStage("idle");
        return;
      }

      setSuccess({
        reference: completeData.submission.reference,
        studentName: completeData.submission.studentName,
        studentId: completeData.submission.studentId,
        studentEmail: completeData.submission.studentEmail,
        course: completeData.submission.course,
        studentCategory: completeData.submission.studentCategory,
        originalFilename: completeData.submission.originalFilename,
        createdAt: completeData.submission.createdAt,
        emailStatus: completeData.emailStatus,
        replacedReference: completeData.replacedReference ?? null,
        late: completeData.late === true,
      });
      setStage("success");
    } catch (err) {
      setGeneralError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred. Please try again.",
      );
      setStage("idle");
    }
  }

  function reset() {
    setFullName("");
    setStudentId("");
    setEmail("");
    setCourse("");
    setStudentCategory("");
    setFile(null);
    setReplacePrevious(false);
    setPreviousReference("");
    setDuplicateKey(null);
    setLockedKey(null);
    setErrors({});
    setGeneralError(null);
    setProgress(0);
    setStatusText("");
    setSuccess(null);
    setStage("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  if (stage === "success" && success) {
    return <SuccessScreen info={success} onReset={reset} />;
  }

  const busy = stage === "working";

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      <p className="text-[13px] text-ink-600">
        All fields are required <RequiredMark />
      </p>
      {late && (
        <Alert variant="warning" title="This is a late submission">
          The deadline was <strong>{formatDeadline(late.deadline)}</strong>. You can still submit,
          but your submission will be <strong>marked as late</strong> and staff will see the time you
          submitted.
          {late.lateDeadline && (
            <> Late submissions close at {formatDeadline(late.lateDeadline)}.</>
          )}
        </Alert>
      )}
      {generalError && (
        <Alert variant="error" title="Your submission was not completed">
          {generalError}
        </Alert>
      )}

      <Choice
        legend="Course"
        name="course"
        value={course}
        onChange={setCourse}
        disabled={busy}
        error={errors.course}
        options={COURSES.map((c) => ({ value: c.value, label: c.value }))}
      />

      <Choice
        legend="Student category"
        name="studentCategory"
        value={studentCategory}
        onChange={setStudentCategory}
        disabled={busy}
        error={errors.studentCategory}
        options={STUDENT_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
      />

      <fieldset className="space-y-4">
        <legend className="mb-3 text-base font-bold text-ink-900">Your details</legend>
        <div>
          <Label htmlFor="fullName" required>Full name</Label>
          <Input
            id="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            autoComplete="name"
            required
            aria-invalid={Boolean(errors.fullName)}
            disabled={busy}
          />
          <FieldError>{errors.fullName}</FieldError>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="studentId" required>Student ID</Label>
            <Input
              id="studentId"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              autoComplete="off"
              required
              aria-invalid={Boolean(errors.studentId)}
              disabled={busy}
            />
            <FieldHint>Exactly as on your student card.</FieldHint>
            <FieldError>{errors.studentId}</FieldError>
          </div>
          <div>
            <Label htmlFor="email" required>Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              required
              aria-invalid={Boolean(errors.email)}
              disabled={busy}
            />
            <FieldHint>Your reference will be sent here.</FieldHint>
            <FieldError>{errors.email}</FieldError>
          </div>
        </div>
      </fieldset>

      <div aria-live="polite">
      {showLocked && (
        <div
          ref={replaceBoxRef}
          tabIndex={-1}
          className="rounded border border-l-4 border-navy-800 bg-navy-50 px-4 py-4 outline-none"
          role="group"
          aria-labelledby="locked-heading"
        >
          <p id="locked-heading" className="font-bold text-ink-900">
            You have already submitted on time
          </p>
          <p className="mt-1 text-[13px] text-ink-700">
            Student ID <strong>{studentId.trim()}</strong> submitted before the deadline. Submissions
            made on time cannot be changed after the deadline, so your on-time submission stands and
            will be marked. You do not need to submit again.
          </p>
          <p className="mt-2 text-[13px] text-ink-700">
            If this is not your Student ID, correct it above. For anything else, contact the
            Assignments Office.
          </p>
        </div>
      )}

      {showReplace && (
        <div
          ref={replaceBoxRef}
          tabIndex={-1}
          className="rounded border border-l-4 border-amber-500 bg-amber-50 px-4 py-4 outline-none"
          role="group"
          aria-labelledby="replace-heading"
        >
          <p id="replace-heading" className="font-bold text-ink-900">
            You have already submitted
          </p>
          <p className="mt-1 text-[13px] text-ink-700">
            Student ID <strong>{studentId.trim()}</strong> already has a submission.
            You can submit for one course only. To correct a mistake, including the wrong course,
            replace it with this one. Only your newest submission will be marked.
          </p>

          <label className="mt-3 flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={replacePrevious}
              onChange={(e) => {
                setReplacePrevious(e.target.checked);
                setErrors((er) => ({ ...er, replacePrevious: "" }));
              }}
              disabled={busy}
              className="mt-0.5 h-4 w-4 shrink-0 accent-navy-800"
            />
            <span className="font-semibold text-ink-900">
              Replace my earlier submission. The earlier one will be ignored.
            </span>
          </label>
          {errors.replacePrevious && !replacePrevious && (
            <p className="mt-2 text-[13px] font-semibold text-amber-900">
              Tick the box to replace your earlier submission, or correct the Student ID.
            </p>
          )}

          {replacePrevious && (
            <div className="mt-3 max-w-xs">
              <Label htmlFor="previousReference" required>
                Reference of your earlier submission
              </Label>
              <Input
                id="previousReference"
                value={previousReference}
                onChange={(e) => {
                  setPreviousReference(e.target.value);
                  setErrors((er) => ({ ...er, previousReference: "" }));
                }}
                placeholder="e.g. PIL-REG-0012"
                autoComplete="off"
                spellCheck={false}
                required
                aria-invalid={Boolean(errors.previousReference)}
                disabled={busy}
              />
              <FieldHint>It is in the confirmation email you received.</FieldHint>
              <FieldError>{errors.previousReference}</FieldError>
            </div>
          )}
        </div>
      )}
      </div>

      <fieldset>
        <legend className="mb-3 text-base font-bold text-ink-900">
          Document <RequiredMark />
        </legend>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "block cursor-pointer rounded border border-dashed px-4 py-6 text-center transition-colors sm:py-8",
            dragging
              ? "border-navy-500 bg-navy-50"
              : errors.document
                ? "border-red-400 bg-red-50/50"
                : "border-ink-300 bg-ink-50 hover:border-ink-400",
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="sr-only"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            disabled={busy}
            required
            aria-invalid={Boolean(errors.document)}
          />
          {file ? (
            <span className="flex items-center justify-between gap-3 text-left">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink-900">{file.name}</span>
                <span className="block text-[13px] text-ink-500">{formatBytes(file.size)}</span>
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  pickFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="shrink-0 rounded px-2 py-1 text-sm text-ink-600 hover:bg-ink-200 hover:text-ink-900"
                disabled={busy}
              >
                Remove
              </button>
            </span>
          ) : (
            <span className="text-sm text-ink-700">
              <span className="font-semibold text-navy-900 underline underline-offset-2">Choose a file</span>{" "}
              <span className="hidden sm:inline">or drag it here</span>
              <span className="mt-1 block text-[13px] text-ink-500">
                PDF, DOC or DOCX · max {maxUploadMb} MB
              </span>
            </span>
          )}
        </label>
        <FieldError>{errors.document}</FieldError>
      </fieldset>

      {busy && (
        <div aria-live="polite">
          <div className="flex items-center justify-between text-sm text-ink-700">
            <span>{statusText || "Working…"}</span>
            <span className="tabular-nums text-ink-500">{progress}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-200">
            <div
              className="h-full bg-navy-800 transition-[width] duration-300"
              style={{ width: `${Math.max(4, progress)}%` }}
            />
          </div>
        </div>
      )}

      <div className="border-t border-ink-200 pt-6">
        <Button type="submit" size="lg" disabled={busy || showLocked} className="w-full sm:w-auto">
          {busy ? "Submitting…" : "Submit"}
        </Button>
      </div>
    </form>
  );
}

function Choice({
  legend,
  name,
  value,
  onChange,
  options,
  disabled,
  error,
}: {
  legend: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-3 text-base font-bold text-ink-900">
        {legend} <RequiredMark />
      </legend>
      <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-required="true">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded border px-3.5 py-3 text-sm transition-colors",
              value === o.value
                ? "border-navy-900 bg-navy-50 font-semibold text-navy-900"
                : "border-ink-300 text-ink-800 hover:border-ink-400",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              disabled={disabled}
              required
              className="h-4 w-4 accent-navy-800"
            />
            {o.label}
          </label>
        ))}
      </div>
      <FieldError>{error}</FieldError>
    </fieldset>
  );
}

function SuccessScreen({ info, onReset }: { info: SuccessInfo; onReset: () => void }) {
  return (
    <div>
      <h2 className="text-xl font-bold text-ink-900">Submission received</h2>
      <p className="mt-2 text-[15px] text-ink-600">
        Thank you, {info.studentName}. Keep this reference for your records.
      </p>

      <div className="mt-6 rounded border border-ink-200 bg-ink-50 px-5 py-4">
        <p className="text-[13px] text-ink-500">Your reference</p>
        <p className="mt-1 select-all font-mono text-2xl font-semibold tracking-wide text-ink-900 sm:text-3xl">
          {info.reference}
        </p>
      </div>

      <dl className="mt-6 divide-y divide-ink-100 border-y border-ink-200 text-sm">
        <DetailRow label="Student ID" value={info.studentId} />
        <DetailRow label="Email" value={info.studentEmail} />
        <DetailRow label="Course" value={info.course} />
        <DetailRow
          label="Category"
          value={info.studentCategory === "PfD" ? "Post First Degree (PfD)" : "Regular"}
        />
        <DetailRow label="Document" value={info.originalFilename} />
        <DetailRow label="Received" value={new Date(info.createdAt).toUTCString()} />
      </dl>

      {info.late && (
        <Alert variant="warning" className="mt-6">
          This submission was received <strong>after the deadline</strong> and is marked as late.
        </Alert>
      )}

      {info.replacedReference && (
        <Alert variant="info" className="mt-6">
          This replaces your earlier submission <strong>{info.replacedReference}</strong>, which
          will no longer be marked.
        </Alert>
      )}

      <div className="mt-6">
        {info.emailStatus === "sent" ? (
          <Alert variant="success" title={`A confirmation has been emailed to ${info.studentEmail}.`}>
            Not in your inbox within 10 minutes? Check your <strong>Junk</strong> or{" "}
            <strong>Spam</strong> folder and mark the email as <strong>Not junk</strong>.
          </Alert>
        ) : (
          <Alert variant="warning">
            Your submission is saved, but we could not send the confirmation email yet. Staff can
            see this and will resend it. Your reference is <strong>{info.reference}</strong>.
          </Alert>
        )}
      </div>

      <Button type="button" variant="outline" onClick={onReset} className="mt-6">
        Start a new submission
      </Button>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5 py-2.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
      <dt className="text-ink-500">{label}</dt>
      <dd className="wrap-break-word text-ink-900">{value}</dd>
    </div>
  );
}
