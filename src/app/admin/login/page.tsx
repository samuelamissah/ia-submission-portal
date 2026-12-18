import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { Alert } from "@/components/ui/alert";
import { PortalHeader } from "@/components/portal/portal-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentAdmin } from "@/lib/auth";
import { isServerConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff login" };

export default async function AdminLoginPage() {
  const configured = isServerConfigured();
  if (configured) {
    const admin = await getCurrentAdmin();
    if (admin) redirect("/admin");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PortalHeader
        siteTabs={[
          { href: "/", label: "IA Submission", selected: false },
          { href: "/admin/login", label: "Staff login", selected: true },
        ]}
        account={null}
      />

      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-sm">
          <Card>
            <CardHeader>
              <CardTitle>Staff login</CardTitle>
            </CardHeader>
            <CardContent>
              {configured ? (
                <>
                  <LoginForm />
                  <p className="mt-4 text-xs text-ink-600">
                    Use your IA Submission Portal staff account. This is separate from your Sakai
                    login.
                  </p>
                </>
              ) : (
                <Alert variant="warning" title="Not configured">
                  Set the Supabase and SMTP environment variables, then restart the app.
                </Alert>
              )}
            </CardContent>
          </Card>
          <Link href="/" className="mt-4 inline-block text-sm text-navy-900 underline-offset-2 hover:underline">
            ← Student portal
          </Link>
        </div>
      </main>
    </div>
  );
}
