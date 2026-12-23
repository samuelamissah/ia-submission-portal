import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { HomeShell } from "@/components/public/site-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORIES, COURSES } from "@/lib/constants";
import { getSettings, submissionWindow } from "@/lib/settings";
import { isServerConfigured } from "@/lib/env";
import { formatDeadline } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = isServerConfigured() ? await getSettings().catch(() => null) : null;
  const window = settings ? submissionWindow(settings) : null;
  const accepting = window?.accepting ?? false;
  const late = window?.accepting === true && window.late;
  const maxMb = settings?.maxUploadMb ?? 25;

  return (
    <HomeShell>
      {/* Welcome ------------------------------------------------------------ */}
      <section className="border-b border-ink-200 bg-navy-50">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 sm:py-10 md:grid-cols-[minmax(0,1fr)_320px] md:items-center">
          <div>
            <p className="text-sm font-semibold text-navy-700">Faculty of Law</p>
            <h1 className="mt-1 text-[26px] font-bold leading-tight text-navy-900 sm:text-[32px]">
              Interim Assessment Submission
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-700">
              Submit your Interim Assessment (IA) for Public International Law or International
              Trade Law as a PDF or Word document. As soon as it is received you get a reference
              number on screen and by email. Keep it as your proof of submission.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {accepting ? (
                <Link
                  href="/submit"
                  className="inline-flex h-11 items-center rounded bg-navy-900 px-6 text-[15px] font-semibold text-white hover:bg-navy-800"
                >
                  {late ? "Submit late" : "Submit your IA"}
                </Link>
              ) : (
                <span className="inline-flex h-11 items-center rounded bg-ink-300 px-6 text-[15px] font-semibold text-ink-700">
                  Submissions closed
                </span>
              )}
              <a
                href="#how-to-submit"
                className="inline-flex h-11 items-center rounded border border-ink-300 bg-white px-5 font-semibold text-ink-900 hover:bg-ink-50"
              >
                How to submit
              </a>
            </div>
          </div>

          <div className="rounded border border-ink-200 bg-white">
            <p className="rounded-t border-b border-ink-200 bg-navy-900 px-4 py-2.5 text-sm font-bold text-white">
              Submission status
            </p>
            <div className="space-y-1 px-4 py-4">
              {!window ? (
                <p className="text-ink-700">The portal is being set up. Please check back later.</p>
              ) : late ? (
                <>
                  <p className="flex items-center gap-2 font-semibold text-amber-800">
                    <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden /> Deadline passed
                  </p>
                  <p className="pt-2 text-[13px] text-ink-500">Deadline was</p>
                  <p className="text-lg font-bold text-ink-900">{formatDeadline(window.deadline)}</p>
                  <p className="pt-2 text-sm text-ink-700">
                    Late submissions are accepted
                    {window.lateDeadline ? ` until ${formatDeadline(window.lateDeadline)}` : ""}. They
                    are marked as <strong>late</strong>.
                  </p>
                </>
              ) : accepting ? (
                <>
                  <p className="flex items-center gap-2 font-semibold text-emerald-800">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden /> Open
                  </p>
                  {window.deadline ? (
                    <>
                      <p className="pt-2 text-[13px] text-ink-500">Deadline</p>
                      <p className="text-lg font-bold text-ink-900">{formatDeadline(window.deadline)}</p>
                      <p className="text-sm text-ink-600">
                        {formatDistanceToNowStrict(new Date(window.deadline))} remaining
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-ink-600">No deadline has been announced yet.</p>
                  )}
                </>
              ) : (
                <>
                  <p className="flex items-center gap-2 font-semibold text-red-800">
                    <span className="h-2 w-2 rounded-full bg-red-600" aria-hidden /> Closed
                  </p>
                  <p className="text-sm text-ink-600">
                    {!window.accepting && window.reason === "closed"
                      ? "Submissions have been closed by the course administrator."
                      : `The deadline was ${formatDeadline(window.deadline)}.`}
                  </p>
                  {!window.accepting && window.reason === "late_not_open" && (
                    <p className="pt-2 text-sm text-ink-700">
                      Late submissions open <strong>{formatDeadline(window.lateOpensAt)}</strong>
                      {window.lateDeadline ? ` and close ${formatDeadline(window.lateDeadline)}` : ""}.
                      They will be marked as late.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Details ------------------------------------------------------------ */}
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5 px-4 py-8 sm:px-6 lg:grid-cols-3">
        <Card id="how-to-submit" className="scroll-mt-4 lg:col-span-2">
          <CardHeader>
            <CardTitle>How to submit</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              {[
                ["Choose your course", "Public International Law or International Trade Law."],
                ["Choose your category", "Regular Student or Post First Degree (PfD)."],
                ["Enter your details", "Full name, student ID, and an email address you can check."],
                ["Attach your IA", `One PDF, DOC or DOCX file, up to ${maxMb} MB.`],
                ["Submit and keep your reference", "e.g. PIL-REG-0001. A copy is emailed to you."],
              ].map(([title, body], i) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block font-semibold text-ink-900">{title}</span>
                    <span className="block text-ink-600">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <CardTitle>Important</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-2 pl-5 marker:text-ink-400">
              <li>You submit for one course only, not both.</li>
              <li>Made a mistake? Submit again before the deadline and replace your earlier submission. You need its reference number.</li>
              <li>Submit your own work only. Each submission is time-stamped.</li>
              <li>Lost your reference or no email? Contact the Assignments Office.</li>
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Courses and categories</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px]">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs text-ink-600">
                  <th className="px-4 py-2 font-semibold">Course</th>
                  <th className="px-4 py-2 font-semibold">Category</th>
                  <th className="px-4 py-2 font-semibold">Reference format</th>
                </tr>
              </thead>
              <tbody>
                {COURSES.flatMap((course) =>
                  CATEGORIES.filter((c) => c.course === course.value).map((c) => (
                    <tr key={c.code} className="border-b border-ink-100 last:border-0">
                      <td className="px-4 py-2.5 text-ink-900">{course.value}</td>
                      <td className="px-4 py-2.5 text-ink-700">
                        {c.studentCategory === "PfD" ? "Post First Degree (PfD)" : "Regular Student"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-ink-600">{c.code}-0001</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </HomeShell>
  );
}
