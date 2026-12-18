import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/public/site-shell";
import { COURSES } from "@/lib/constants";
import { getSettings } from "@/lib/settings";
import { isServerConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = isServerConfigured() ? await getSettings().catch(() => null) : null;
  const open = settings?.submissionsOpen ?? true;
  const maxMb = settings?.maxUploadMb ?? 25;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-2xl">
          <h1 className="font-serif text-3xl leading-tight text-ink-900 sm:text-4xl">
            Individual Assignment submission
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-600">
            Submit your Individual Assignment (IA) for Public International Law or International
            Trade Law here. You will receive a submission reference by email once your document has
            been received.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            {open ? (
              <Link
                href="/submit"
                className="inline-flex h-11 items-center rounded-md bg-navy-900 px-5 text-[15px] font-medium text-white hover:bg-navy-800"
              >
                Submit your IA
              </Link>
            ) : (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Submissions are currently closed.
              </p>
            )}
          </div>
        </div>

        <div className="mt-12 grid gap-10 md:grid-cols-2">
          <section>
            <h2 className="text-[15px] font-semibold text-ink-900">Before you submit</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink-700 marker:text-ink-400">
              <li>One submission per course. You cannot replace a document once it is submitted.</li>
              <li>PDF, DOC or DOCX only, up to {maxMb} MB.</li>
              <li>Have your student ID ready and use an email address you can check.</li>
              <li>
                Choose <strong className="font-medium">Regular</strong> or{" "}
                <strong className="font-medium">Post First Degree (PfD)</strong> to match your
                programme.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-ink-900">Courses</h2>
            <table className="mt-3 w-full text-[15px]">
              <tbody className="divide-y divide-ink-200 border-y border-ink-200">
                {COURSES.map((c) => (
                  <tr key={c.value}>
                    <td className="py-2.5 pr-4 text-ink-800">{c.value}</td>
                    <td className="py-2.5 text-right font-mono text-sm text-ink-500">{c.short}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-sm text-ink-500">
              Each course has separate Regular and PfD lists, each with its own reference numbers
              (e.g. <span className="font-mono">PIL-REG-0001</span>).
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
