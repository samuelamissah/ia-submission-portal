import { PageHeader } from "@/components/admin/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getSettings, submissionWindow } from "@/lib/settings";
import { verifySmtp } from "@/lib/email";
import { SettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [settings, smtp] = await Promise.all([getSettings(), verifySmtp()]);

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Submissions</CardTitle>
        </CardHeader>
        <CardContent>
          <SettingsForm
            settings={settings}
            deadlinePassed={
              !!settings.submissionDeadline &&
              new Date(settings.submissionDeadline).getTime() <= Date.now()
            }
            window={submissionWindow(settings)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between gap-3">
          <CardTitle>Outgoing email</CardTitle>
          {smtp.ok ? <Badge tone="success">Connected</Badge> : <Badge tone="danger">Not connected</Badge>}
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-ink-600">
          {smtp.ok ? (
            <p>The mail server accepted the login. Confirmation emails will be sent.</p>
          ) : (
            <>
              <p>
                The mail server could not be reached or rejected the login. Check the{" "}
                <code className="text-ink-800">SMTP_*</code> values in the environment and restart the app.
              </p>
              {smtp.error && (
                <p className="wrap-break-word rounded bg-red-50 px-3 py-2 font-mono text-xs text-red-800">
                  {smtp.error}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
