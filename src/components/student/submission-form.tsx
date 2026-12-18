"use client";

import { useRef, useState, type DragEvent } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  CloudUpload,
  FileText,
  Loader2,
  Mail,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError, FieldHint } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import {
  ALLOWED_EXTENSIONS,
  COURSES,
  STORAGE_BUCKET,
  STUDENT_CATEGORIES,
} from "@/lib/constants";
import { submissionFieldsSchema, fieldErrors } from "@/lib/validation";
import { putWithProgress } from "@/lib/client-upload";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { publicEnv } from "@/lib/env";
import { cn, formatBytes, getExtension } from "@/lib/utils";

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
}

type Stage = "idle" | "working" | "success";

export function SubmissionForm({ maxUploadMb }: { maxUploadMb: number }) {
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [course, setCourse] = useState("");
  const [studentCategory, setStudentCategory] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");
  const [success, setSuccess] = useState<SuccessInfo | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const maxBytes = maxUploadMb * 1024 * 1024;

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
        }),
      });
      const initData = await initRes.json();
      if (!initRes.ok) {
        if (initData.errors) setErrors(initData.errors);
        if (initData.errors?.studentId) setGeneralError(initData.error ?? null);
        else setGeneralError(initData.error ?? "Your submission could not be started.");
        setStage("idle");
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
      {generalError && (
        <Alert variant="error" title="We couldn’t complete your submission">
          {generalError}
        </Alert>
      )}

      {/* 1. Course ------------------------------------------------------------ */}
      <section>
        <SectionHeading step="1" title="Select your course" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {COURSES.map((c) => {
            const selected = course === c.value;
            return (
              <button
                type="button"
                key={c.value}
                onClick={() => setCourse(c.value)}
                aria-pressed={selected}
                className={cn(
                  "rounded-xl border p-4 text-left transition-all duration-200",
                  selected
                    ? "border-navy-900 bg-navy-50 ring-1 ring-navy-900"
                    : "border-navy-200 bg-white hover:border-navy-300",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-navy-900 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-gold-400">
                    {c.short}
                  </span>
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full border",
                      selected ? "border-navy-900 bg-navy-900 text-white" : "border-navy-300",
                    )}
                  >
                    {selected && <CheckCircle2 size={13} />}
                  </span>
                </div>
                <p className="mt-2.5 font-medium text-navy-900">{c.value}</p>
              </button>
            );
          })}
        </div>
        <FieldError>{errors.course}</FieldError>
      </section>

      {/* 2. Student category -------------------------------------------------- */}
      <section>
        <SectionHeading step="2" title="Student category" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {STUDENT_CATEGORIES.map((c) => {
            const selected = studentCategory === c.value;
            return (
              <button
                type="button"
                key={c.value}
                onClick={() => setStudentCategory(c.value)}
                aria-pressed={selected}
                className={cn(
                  "rounded-xl border p-4 text-left transition-all duration-200",
                  selected
                    ? "border-navy-900 bg-navy-50 ring-1 ring-navy-900"
                    : "border-navy-200 bg-white hover:border-navy-300",
                )}
              >
                <p className="font-medium text-navy-900">{c.label}</p>
                <p className="mt-1 text-xs text-navy-500">{c.description}</p>
              </button>
            );
          })}
        </div>
        <FieldError>{errors.studentCategory}</FieldError>
      </section>

      {/* 3. Details ----------------------------------------------------------- */}
      <section>
        <SectionHeading step="3" title="Your details" />
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Amina Yusuf Bello"
              autoComplete="name"
              aria-invalid={Boolean(errors.fullName)}
              disabled={busy}
            />
            <FieldError>{errors.fullName}</FieldError>
          </div>
          <div>
            <Label htmlFor="studentId">Student ID</Label>
            <Input
              id="studentId"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="e.g. LAW/2024/0193"
              autoComplete="off"
              aria-invalid={Boolean(errors.studentId)}
              disabled={busy}
            />
            <FieldHint>Enter your own student ID exactly as issued by the faculty.</FieldHint>
            <FieldError>{errors.studentId}</FieldError>
          </div>
          <div>
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              autoComplete="email"
              inputMode="email"
              aria-invalid={Boolean(errors.email)}
              disabled={busy}
            />
            <FieldHint>Your confirmation will be sent to this address.</FieldHint>
            <FieldError>{errors.email}</FieldError>
          </div>
        </div>
      </section>

      {/* 4. Document ---------------------------------------------------------- */}
      <section>
        <SectionHeading step="4" title="Upload your IA document" />
        <div className="mt-4">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
              dragging
                ? "border-gold-400 bg-gold-50"
                : errors.document
                  ? "border-red-300 bg-red-50/40"
                  : "border-navy-200 bg-cream-50 hover:border-navy-300",
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="sr-only"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              disabled={busy}
            />
            {file ? (
              <div className="flex w-full max-w-md items-center gap-3 rounded-lg border border-navy-100 bg-white px-4 py-3 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-gold-400">
                  <FileText size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-navy-900">{file.name}</p>
                  <p className="text-xs text-navy-400">{formatBytes(file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    pickFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="rounded-md p-1.5 text-navy-400 transition-colors hover:bg-navy-50 hover:text-red-600"
                  aria-label="Remove file"
                  disabled={busy}
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <>
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 text-gold-400">
                  <CloudUpload size={22} />
                </span>
                <p className="mt-4 text-sm font-medium text-navy-900">
                  Drag &amp; drop your document here, or{" "}
                  <span className="text-gold-600 underline">browse</span>
                </p>
                <p className="mt-1 text-xs text-navy-400">
                  PDF, DOC or DOCX · up to {maxUploadMb} MB · one document per submission
                </p>
              </>
            )}
          </label>
          <FieldError>{errors.document}</FieldError>
        </div>
      </section>

      {/* Upload progress ------------------------------------------------------ */}
      {busy && (
        <div className="rounded-xl border border-navy-100 bg-white p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-medium text-navy-800">
              <Loader2 className="animate-spin" size={16} />
              {statusText || "Working…"}
            </span>
            <span className="tabular-nums text-navy-500">{progress}%</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-navy-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-navy-900 to-gold-500 transition-[width] duration-300"
              style={{ width: `${Math.max(6, progress)}%` }}
            />
          </div>
        </div>
      )}

      {/* Submit --------------------------------------------------------------- */}
      <div className="flex flex-col gap-3 border-t border-navy-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-xs text-navy-400">
          <ShieldCheck size={15} className="text-gold-500" />
          Your document is stored privately and only accessible to authorised staff.
        </p>
        <Button type="submit" size="lg" disabled={busy} className="sm:w-auto w-full">
          {busy ? (
            <>
              <Loader2 className="animate-spin" size={18} />
              Submitting…
            </>
          ) : (
            <>
              <ClipboardCheck size={18} />
              Submit IA
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

function SectionHeading({ step, title }: { step: string; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-gold-400">
        {step}
      </span>
      <h2 className="font-serif text-lg font-semibold text-navy-900">{title}</h2>
    </div>
  );
}

function SuccessScreen({ info, onReset }: { info: SuccessInfo; onReset: () => void }) {
  return (
    <div className="animate-fade-up">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
          <CheckCircle2 size={28} />
        </span>
        <h2 className="mt-4 font-serif text-2xl font-semibold text-navy-900">
          Submission recorded
        </h2>
        <p className="mt-2 text-sm text-navy-600">
          {info.studentName}, your IA document has been received.
        </p>
      </div>

      <div className="mt-6 rounded-xl border border-gold-200 bg-gold-50 p-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-gold-700">
          Your submission reference
        </p>
        <p className="mt-2 font-mono text-3xl font-bold tracking-wider text-navy-900">
          {info.reference}
        </p>
        <p className="mt-2 text-xs text-gold-800">
          Quote this reference when contacting the Assignments Office.
        </p>
      </div>

      <dl className="mt-6 divide-y divide-navy-100 overflow-hidden rounded-xl border border-navy-100 bg-white">
        <DetailRow label="Full name" value={info.studentName} />
        <DetailRow label="Student ID" value={info.studentId} />
        <DetailRow label="Email" value={info.studentEmail} />
        <DetailRow label="Course" value={info.course} />
        <DetailRow
          label="Student category"
          value={info.studentCategory === "PfD" ? "Post First Degree (PfD)" : "Regular Student"}
        />
        <DetailRow label="Document" value={info.originalFilename} />
        <DetailRow label="Received" value={new Date(info.createdAt).toUTCString()} />
      </dl>

      <div className="mt-6">
        {info.emailStatus === "sent" ? (
          <Alert variant="success" title="Confirmation email sent">
            <span className="flex items-center gap-1.5">
              <Mail size={14} /> A confirmation has been sent to {info.studentEmail}.
            </span>
          </Alert>
        ) : (
          <Alert variant="warning" title="Confirmation email pending">
            Your submission was saved successfully, but the confirmation email could not be sent
            automatically. The administrator has been notified and can resend it. Your reference is{" "}
            <strong>{info.reference}</strong>.
          </Alert>
        )}
      </div>

      <div className="mt-6 flex justify-center">
        <Button type="button" variant="outline" onClick={onReset}>
          <RotateCcw size={16} />
          Make another submission
        </Button>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <dt className="text-sm text-navy-500">{label}</dt>
      <dd className="text-sm font-medium text-navy-900 sm:text-right">{value}</dd>
    </div>
  );
}
