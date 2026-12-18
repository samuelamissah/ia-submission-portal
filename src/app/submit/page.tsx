import { SiteHeader, SiteFooter } from "@/components/public/site-shell";
import { SubmissionForm } from "@/components/student/submission-form";
import { Alert } from "@/components/ui/alert";
import { getSettings } from "@/lib/settings";
import { isServerConfigured } from "@/lib/env";
import { DEFAULT_MAX_UPLOAD_MB } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = { title: "Submit IA" };

export default async function SubmitPage() {
  const configured = isServerConfigured();
  const settings = configured ? await getSettings() : null;
  const maxMb = settings?.maxUploadMb || DEFAULT_MAX_UPLOAD_MB;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="font-serif text-2xl text-ink-900 sm:text-3xl">Submit your IA</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-ink-600">
          Fill in every section, attach your document and press Submit. Keep the reference you are
          given.
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-10">
          <div className="rounded-lg border border-ink-200 bg-white p-5 sm:p-7">
            {!configured ? (
              <Alert variant="warning" title="The portal is not set up yet">
                Submissions are disabled until the administrator finishes configuration. Please try
                again later.
              </Alert>
            ) : settings?.submissionsOpen ? (
              <SubmissionForm maxUploadMb={maxMb} />
            ) : (
              <Alert variant="warning" title="Submissions are closed">
                The submission window has been closed. Contact your course administrator if you
                need help.
              </Alert>
            )}
          </div>

          <aside className="space-y-6 text-sm leading-relaxed text-ink-600 lg:pt-1">
            <section>
              <h2 className="font-semibold text-ink-900">Rules</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 marker:text-ink-400">
                <li>One submission per course.</li>
                <li>PDF, DOC or DOCX, up to {maxMb} MB.</li>
                <li>Submitted files cannot be replaced, so upload your final version.</li>
              </ul>
            </section>
            <section>
              <h2 className="font-semibold text-ink-900">Privacy</h2>
              <p className="mt-2">
                Documents are stored privately and are only available to teaching staff. The time
                and your IP address are recorded with each submission.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-ink-900">Problems?</h2>
              <p className="mt-2">
                If you made a mistake or did not receive your email, contact the Assignments Office
                with your reference.
              </p>
            </section>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
