import { MailCheck, MailX, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/admin/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { getSettings } from "@/lib/settings";
import { verifySmtp } from "@/lib/email";
import { SettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [settings, smtp] = await Promise.all([getSettings(), verifySmtp()]);

  return (
    <div className="animate-fade-in max-w-3xl">
      <PageHeader
        title="Settings"
        description="Control whether submissions are open and tune portal limits."
      />

      <div className="mb-6">
        {settings.submissionsOpen ? (
          <Alert variant="success" title="Submissions are open">
            Students can submit IA documents right now.
          </Alert>
        ) : (
          <Alert variant="warning" title="Submissions are closed">
            The public submission portal is disabled. Re-enable it below to accept new documents.
          </Alert>
        )}
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <SlidersHorizontal size={17} className="text-gold-500" /> Portal configuration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <SettingsForm settings={settings} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {smtp.ok ? (
              <MailCheck size={17} className="text-emerald-500" />
            ) : (
              <MailX size={17} className="text-red-500" />
            )}
            SMTP connection
          </CardTitle>
        </CardHeader>
        <CardContent>
          {smtp.ok ? (
            <p className="text-sm text-navy-600">
              The SMTP server is reachable and credentials are valid. Confirmation emails are being
              delivered from the configured mailbox.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-navy-600">
                The SMTP connection could not be verified. Check the <code>SMTP_*</code> environment
                variables and redeploy.
              </p>
              {smtp.error && (
                <p className="break-words rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-700">
                  {smtp.error}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
