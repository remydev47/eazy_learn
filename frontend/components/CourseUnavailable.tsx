import Link from "next/link";
import { BRAND } from "@/lib/brand";

/**
 * For an enrolled learner opening a course that's hidden in Moodle. Moodle keeps hidden
 * courses from students (staff still get in), and the course player and live room do
 * the same. The enrolment itself stays, so they get back in when it's shown again.
 */
export default function CourseUnavailable({ title }: { title: string }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm max-w-md w-full p-8 text-center">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">This course isn&apos;t available right now</h1>
        <p className="text-slate-500 mb-6">
          <strong>{title}</strong> is closed for the moment. You&apos;re still enrolled and can come back when
          it reopens. Questions? Write to{" "}
          <a href={`mailto:${BRAND.supportEmail}`} className="text-brand hover:underline">
            {BRAND.supportEmail}
          </a>
          .
        </p>
        <Link href="/dashboard" className="inline-block bg-brand hover:bg-brand-dark text-white font-semibold px-6 py-3 rounded-lg">
          Back to your dashboard
        </Link>
      </div>
    </main>
  );
}
