import { Info, Lock, AlertTriangle } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/public/site-shell";
import { SubmissionForm } from "@/components/student/submission-form";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSettings } from "@/lib/settings";
import { isServerConfigured } from "@/lib/env";
import { DEFAULT_MAX_UPLOAD_MB } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = { title: "Submit IA" };

export default async function SubmitPage() {
  if (!isServerConfigured()) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 sm:px-6">
          <Alert variant="warning" title="The portal is not fully configured">
            The application environment variables are missing or invalid. An administrator must set
            <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-xs ring-1 ring-amber-200">
              NEXT_PUBLIC_SUPABASE_URL
            </code>
            ,
            <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-xs ring-1 ring-amber-200">
              SUPABASE_SERVICE_ROLE_KEY
            </code>
            and the SMTP settings (see the README). Submissions are disabled until then.
          </Alert>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const settings = await getSettings();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-2xl">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">
            Individual Assignment submission
          </h1>
          <p className="mt-3 text-navy-500">
            Complete the form below to submit your IA document. You will receive an emailed
            confirmation with a unique submission reference.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
          <Card className="animate-fade-up">
            <CardContent className="pt-8">
              {settings.submissionsOpen ? (
                <SubmissionForm maxUploadMb={settings.maxUploadMb || DEFAULT_MAX_UPLOAD_MB} />
              ) : (
                <Alert variant="error" title="Submissions are currently closed">
                  The submission window has been closed by the course administrator. Please check
                  back later or contact your course administrator for guidance.
                </Alert>
              )}
            </CardContent>
          </Card>

          <aside className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Info size={17} className="text-gold-500" />
                  Before you submit
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-navy-600">
                <Bullet>One submission per course — you cannot submit the same course twice.</Bullet>
                <Bullet>Accepted formats: PDF, DOC and DOCX.</Bullet>
                <Bullet>Maximum file size: {settings.maxUploadMb} MB.</Bullet>
                <Bullet>Ensure the document is final before uploading — files cannot be overwritten.</Bullet>
                <Bullet>Use an email address you can access; your confirmation is sent there.</Bullet>
              </CardContent>
            </Card>

            <Card className="border-navy-100 bg-cream-50">
              <CardContent className="flex gap-3 pt-6 text-sm text-navy-600">
                <Lock size={18} className="mt-0.5 shrink-0 text-navy-700" />
                <p>
                  Documents are stored in a private bucket. Access is restricted to authorised staff
                  and never exposed through public URLs.
                </p>
              </CardContent>
            </Card>

            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <p>
                Do not submit another student’s work. Submissions are recorded with a timestamp and
                the submitting IP address for audit purposes.
              </p>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2">
      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" />
      <span>{children}</span>
    </p>
  );
}
