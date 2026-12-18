import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/admin/login-form";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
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
    <div className="relative flex min-h-screen items-center justify-center bg-navy-900 px-4 py-12">
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-gold-400">
            <ShieldCheck size={24} />
          </span>
          <h1 className="mt-4 font-serif text-2xl font-semibold text-white">
            Staff administration
          </h1>
          <p className="mt-1.5 text-sm text-navy-300">
            Sign in to manage IA submissions and documents.
          </p>
        </div>

        <Card className="animate-fade-up border-0 shadow-[var(--shadow-lift)]">
          <CardContent className="pt-7">
            {configured ? (
              <LoginForm />
            ) : (
              <Alert variant="warning" title="Environment not configured">
                Set the Supabase and SMTP environment variables before signing in. See the README for
                details.
              </Alert>
            )}
          </CardContent>
        </Card>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-navy-300 transition-colors hover:text-white"
          >
            <ArrowLeft size={14} /> Back to student portal
          </Link>
        </div>
      </div>
    </div>
  );
}
