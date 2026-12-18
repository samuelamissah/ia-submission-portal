import Link from "next/link";
import {
  ArrowRight,
  FileText,
  Layers,
  Mail,
} from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/public/site-shell";
import { CATEGORIES, COURSES } from "@/lib/constants";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      {/* Hero ----------------------------------------------------------------- */}
      <section className="border-b border-navy-800 bg-navy-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-gold-300">
              Faculty of Law
            </p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight sm:text-5xl">
              Individual Assignment Submission
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-navy-200">
              Submit your IA for Public International Law or International Trade Law. A
              confirmation email with a submission reference is sent after the document is received.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/submit"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-gold-500 px-6 font-semibold text-navy-950 shadow-sm transition-colors hover:bg-gold-400"
              >
                Start a submission
                <ArrowRight size={18} />
              </Link>
              <Link
                href="#how-it-works"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/20 px-6 font-medium text-white transition-colors hover:bg-white/10"
              >
                Submission requirements
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Categories ----------------------------------------------------------- */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-serif text-2xl font-semibold text-navy-900 sm:text-3xl">
            Four submission categories
          </h2>
          <p className="mt-3 text-navy-500">
            Choose your course and student category, then upload a single IA document. Each
            category issues its own sequential reference.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {COURSES.map((course) => (
            <div
              key={course.value}
              className="rounded-xl border border-navy-100 bg-white p-6 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-navy-900 px-2 py-1 text-xs font-semibold tracking-wider text-gold-400">
                  {course.short}
                </span>
                <h3 className="font-serif text-lg font-semibold text-navy-900">{course.value}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-navy-500">{course.description}</p>
              <div className="mt-5 space-y-2.5">
                {CATEGORIES.filter((c) => c.course === course.value).map((c) => (
                  <div
                    key={c.code}
                    className="flex items-center justify-between rounded-lg border border-navy-100 bg-cream-50 px-3.5 py-2.5"
                  >
                    <span className="text-sm text-navy-700">
                      {c.studentCategory === "PfD"
                        ? "Post First Degree (PfD)"
                        : "Regular Students"}
                    </span>
                    <code className="rounded bg-white px-2 py-0.5 text-xs font-semibold text-navy-600 ring-1 ring-navy-100">
                      {c.code}
                    </code>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works --------------------------------------------------------- */}
      <section id="how-it-works" className="border-y border-navy-100 bg-cream-50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-serif text-2xl font-semibold text-navy-900 sm:text-3xl">
            Submission requirements
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Layers,
                title: "Document",
                body: "One PDF, DOC or DOCX file.",
              },
              {
                icon: FileText,
                title: "Student details",
                body: "Your student ID and a usable email address.",
              },
              {
                icon: Mail,
                title: "Course category",
                body: "Select Regular or Post First Degree (PfD) for your course.",
              },
            ].map(({ icon: Icon, title, body }) => (
              <li
                key={title}
                className="rounded-xl border border-navy-100 bg-white p-5"
              >
                <Icon size={20} className="text-navy-700" />
                <h3 className="mt-3 font-semibold text-navy-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-navy-500">{body}</p>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <Link
              href="/submit"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-navy-900 px-5 text-sm font-medium text-white transition-colors hover:bg-navy-800"
            >
              Continue to submission
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
