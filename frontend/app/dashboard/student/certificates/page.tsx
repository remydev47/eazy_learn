import Link from "next/link";
import { redirect } from "next/navigation";
import { Award } from "lucide-react";
import { auth } from "@/lib/auth";
import { moodleAPI } from "@/lib/moodle/client";
import { learnPath } from "@/lib/course-links";
import StudentSidebar from "@/components/dashboard/StudentSidebar";
import { htmlToText } from "@/lib/text";

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const enrolled = await moodleAPI.getEnrolledCourses(session.user.moodleId).catch(() => []);
  const completed = enrolled.filter((c) => typeof c.progress === "number" && c.progress >= 100);

  return (
    <div className="min-h-screen flex bg-gray-50">
      <StudentSidebar active="certificates" />
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-6 py-8">
          {/* The route keeps its old name; certificates themselves aren't built yet. */}
          <h1 className="text-3xl font-bold text-slate-900">Completed courses</h1>
          <p className="text-slate-500 mt-1 mb-8">
            The courses you&apos;ve finished. Certificates aren&apos;t available yet.
          </p>

          {completed.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-10 text-center text-slate-500">
              <Award className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              No completed courses yet. Finish one and it shows up here.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-5">
              {completed.map((c) => (
                <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-6">
                  <Award className="w-8 h-8 text-amber-500 mb-3" />
                  <h3 className="font-bold text-slate-900 mb-1">{htmlToText(c.fullname)}</h3>
                  <p className="text-xs text-emerald-600 font-semibold mb-4">Completed</p>
                  <Link href={learnPath(c.shortname)} className="text-sm font-semibold text-brand hover:underline">
                    Review the course →
                  </Link>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-400 mt-6">
            <Link href="/dashboard/student" className="hover:underline">← Back to dashboard</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
