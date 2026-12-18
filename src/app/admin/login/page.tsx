import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { Alert } from "@/components/ui/alert";
import { getCurrentAdmin } from "@/lib/auth";
import { isServerConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Staff sign in" };

export default async function AdminLoginPage() {
  const configured = isServerConfigured();
  if (configured) {
    const admin = await getCurrentAdmin();
    if (admin) redirect("/admin");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="font-serif text-xl text-ink-900">IA Submissions</p>
        <h1 className="mt-1 text-sm text-ink-500">Staff sign in · Faculty of Law</h1>

        <div className="mt-6 rounded-lg border border-ink-200 bg-white p-6">
          {configured ? (
            <LoginForm />
          ) : (
            <Alert variant="warning" title="Not configured">
              Set the Supabase and SMTP environment variables, then restart the app.
            </Alert>
          )}
        </div>

        <Link href="/" className="mt-6 inline-block text-sm text-ink-500 hover:text-ink-900">
          ← Student portal
        </Link>
      </div>
    </div>
  );
}
