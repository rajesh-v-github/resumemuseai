import type { Metadata } from "next";
import Link from "next/link";
import { LandingFooter, LandingNav } from "@/components/landing";
import { Logo } from "@/components/brand";

export const metadata: Metadata = {
  title: "Privacy & Data",
  description:
    "How ResumeMuseAI handles your resume data: local processing, no accounts, transparent AI disclosure.",
};

export default function PrivacyPage() {
  return (
    <>
      <LandingNav />
      <main className="mx-auto max-w-3xl flex-1 px-4 py-14 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2">
          <Logo size={26} />
        </Link>
        <h1 className="mt-8 text-3xl font-extrabold tracking-tight text-ink">
          Privacy & data handling
        </h1>
        <p className="mt-3 text-slate-600">
          ResumeMuseAI is built privacy-first. Resumes contain some of the most personal
          professional information you have — here is exactly what happens to it.
        </p>

        <div className="mt-8 space-y-8 text-[15px] leading-relaxed text-slate-700">
          <section>
            <h2 className="text-lg font-semibold text-ink">1. No accounts, no tracking</h2>
            <p className="mt-2">
              ResumeMuseAI has no registration, login, email capture or phone verification. There are
              no analytics or advertising trackers on this site. We do not build profiles of
              visitors.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">2. Document processing is local</h2>
            <p className="mt-2">
              When you upload a DOCX or ODT file, it is parsed <strong>inside your browser</strong>.
              The file is never transmitted to our servers — we do not have an upload endpoint.
              Extracted content is stored only in your browser&apos;s local storage so you can
              continue editing across reloads on this device.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">3. What the AI receives</h2>
            <p className="mt-2">
              AI features (enhancement, natural-language editing, job-description tailoring) send
              the <strong>professional content</strong> of your resume — summary, experience,
              education, skills, projects and section structure — to the configured AI provider
              (currently Groq, or whichever provider the operator configures).
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-6">
              <li>
                <strong>Never sent:</strong> your name, email address, phone number, physical
                address, or the raw uploaded file.
              </li>
              <li>Job descriptions you paste are sent only when you press “Tailor”.</li>
              <li>
                Nothing is stored server-side. AI requests are processed in memory and discarded.
              </li>
              <li>
                API keys are server-side environment variables and are never exposed to the
                browser.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">4. Factual integrity</h2>
            <p className="mt-2">
              The AI is instructed never to invent employers, dates, degrees, certifications,
              metrics or achievements. Every AI-proposed change is shown to you as a before/after
              diff and is applied only when you approve it.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">5. Exports</h2>
            <p className="mt-2">
              PDF export uses your browser&apos;s own print engine — the document never leaves
              your device. DOCX generation happens locally as well.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">6. Deleting your data</h2>
            <p className="mt-2">
              Use the <strong>“Clear my data”</strong> button (footer of the homepage or the
              editor toolbar) to permanently delete everything ResumeMuseAI has stored in this
              browser. Clearing your browser&apos;s site data achieves the same result.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ink">7. Third parties</h2>
            <p className="mt-2">
              The only third party that ever receives resume content is the configured AI
              provider, and only as described in section 3. Hosting (Vercel) serves static assets
              and the AI proxy endpoint; it does not receive resume documents.
            </p>
          </section>
        </div>

        <div className="mt-10 rounded-xl border border-brand-200 bg-brand-50 p-5 text-sm text-brand-900">
          Questions about this policy? The source code is open (MIT) — inspect exactly how your
          data flows.
        </div>

        <Link
          href="/"
          className="mt-8 inline-block text-sm font-medium text-brand-700 hover:underline"
        >
          ← Back to ResumeMuseAI
        </Link>
      </main>
      <LandingFooter />
    </>
  );
}
