import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { FileText, Video, Link2 } from "lucide-react";
import { auth } from "@/lib/auth";
import { getCourseBySlugIncludingHidden } from "@/lib/moodle/catalog";
import { moodleAPI } from "@/lib/moodle/client";
import { coursePath, learnPath, livePath, slugFromParam } from "@/lib/course-links";
import CourseUnavailable from "@/components/CourseUnavailable";
import { rewriteAndSanitize } from "@/lib/moodle/html";
import type { CourseModule } from "@/lib/moodle/types";
import NoContextMenu from "@/components/learn/NoContextMenu";

export const dynamic = "force-dynamic";

const proxy = (fileurl: string) => `/api/course-file?url=${encodeURIComponent(fileurl)}`;

function ytEmbed(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]+)/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vim = url.match(/vimeo\.com\/(\d+)/);
  if (vim) return `https://player.vimeo.com/video/${vim[1]}`;
  return null;
}

function ModuleView({ m }: { m: CourseModule }) {
  if (m.modname === "label" || m.modname === "page") {
    const html = rewriteAndSanitize(m.description);
    return html ? (
      <div className="prose prose-sm prose-slate max-w-none" dangerouslySetInnerHTML={{ __html: html }} />
    ) : null;
  }

  if (m.modname === "resource" && m.contents?.length) {
    return (
      <div className="space-y-3">
        <p className="font-semibold text-slate-800 flex items-center gap-2"><FileText className="w-4 h-4 text-brand" />{m.name}</p>
        {m.contents.filter((c) => c.type === "file" && c.fileurl).map((c, i) => {
          const url = proxy(c.fileurl!);
          if (c.mimetype?.startsWith("video/")) {
            // controlsList/disablePictureInPicture strip the browser's download button.
            return (
              <NoContextMenu key={i}>
                <video
                  controls
                  controlsList="nodownload noplaybackrate noremoteplayback"
                  disablePictureInPicture
                  className="w-full rounded-lg border border-slate-200"
                >
                  <source src={url} type={c.mimetype} />
                </video>
              </NoContextMenu>
            );
          }
          if (c.mimetype?.startsWith("image/")) {
            return (
              <NoContextMenu key={i}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={c.filename} draggable={false} className="max-w-full rounded-lg border border-slate-200 select-none" />
              </NoContextMenu>
            );
          }
          if (c.mimetype === "application/pdf") {
            // #toolbar=0 hides the built-in viewer's download/print controls.
            return <iframe key={i} src={`${url}#toolbar=0&navpanes=0`} title={c.filename} className="w-full h-[70vh] rounded-lg border border-slate-200" />;
          }
          // Office/other formats can't render inline in a browser, so they must be
          // opened as a file (there's no view-without-download for these — convert to
          // PDF to get inline display with downloads disabled).
          return (
            <a key={i} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-brand border border-brand/40 rounded-lg px-3.5 py-2 hover:bg-blue-50 transition-colors">
              <FileText className="w-4 h-4" /> Open {c.filename}
            </a>
          );
        })}
      </div>
    );
  }

  if (m.modname === "url" && m.contents?.[0]?.fileurl) {
    const ext = m.contents[0].fileurl;
    const embed = ytEmbed(ext);
    return (
      <div className="space-y-2">
        <p className="font-semibold text-slate-800 flex items-center gap-2"><Video className="w-4 h-4 text-brand" />{m.name}</p>
        {embed ? (
          <div className="relative aspect-video"><iframe className="absolute inset-0 w-full h-full rounded-lg border border-slate-200" src={embed} title={m.name} allowFullScreen /></div>
        ) : (
          <a href={ext} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-brand hover:underline"><Link2 className="w-4 h-4" /> Open link</a>
        )}
      </div>
    );
  }

  // Any other content-bearing module: show its name only (no external Moodle link —
  // learners stay inside kodeclass.com and never hit Moodle's login wall).
  return (
    <div className="flex items-center gap-2">
      <FileText className="w-4 h-4 text-slate-400" />
      <span className="font-medium text-slate-800">{m.name}</span>
    </div>
  );
}

export default async function LearnPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = slugFromParam((await params).slug);
  const session = await auth();
  if (!session?.user?.moodleId) redirect(`/login?callbackUrl=${encodeURIComponent(learnPath(slug))}`);

  const course = await getCourseBySlugIncludingHidden(slug);
  if (!course?.moodleId) notFound();

  // Gate: enrolled students (or staff) only.
  const staff = session.user.role === "admin" || session.user.role === "instructor";
  let allowed = staff;
  if (!allowed) {
    try {
      const enrolled = await moodleAPI.getEnrolledCourses(session.user.moodleId, { revalidate: 0 });
      allowed = enrolled.some((c) => c.id === course.moodleId);
    } catch { allowed = false; }
  }
  // Hidden in Moodle: staff still get in; enrolled learners are told it's closed; anyone
  // else gets the same 404 as on the course page.
  if (course.hidden && !staff) {
    if (!allowed) notFound();
    return <CourseUnavailable title={course.title} />;
  }
  if (!allowed) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm max-w-md w-full p-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Enrol to access this course</h1>
          <p className="text-slate-500 mb-6">Buy <strong>{course.title}</strong> to start learning.</p>
          <Link href={coursePath(slug)} className="inline-block bg-brand hover:bg-brand-dark text-white font-semibold px-6 py-3 rounded-lg">View course</Link>
        </div>
      </main>
    );
  }

  // Modules that require a Moodle login (quizzes, assignments, forums, etc.) are
  // hidden: this platform doesn't use Moodle for assessment and learners have no
  // Moodle session, so those links would only lead to a dead login wall.
  const MOODLE_ONLY = new Set([
    "forum", "quiz", "assign", "workshop", "choice", "feedback",
    "survey", "chat", "lesson", "scorm", "wiki", "glossary", "data",
  ]);

  // Always fresh — content uploaded in Moodle appears immediately (no cache).
  const sections = (await moodleAPI.getCourseContents(course.moodleId, { revalidate: 0 }).catch(() => []))
    .map((s) => ({
      ...s,
      modules: (s.modules ?? []).filter((m) => !MOODLE_ONLY.has(m.modname)),
    }))
    .filter((s) => s.modules.length > 0 || (s.summary?.trim() ?? "") !== "");

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 bg-white border-b border-slate-100">
        <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/dashboard/student" className="text-sm text-slate-500 hover:text-slate-900">← My dashboard</Link>
          <span className="text-sm font-semibold text-slate-800 truncate px-3">{course.title}</span>
          <Link href={livePath(slug)} className="text-xs font-semibold text-brand hover:underline whitespace-nowrap">Join Live</Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">{course.title}</h1>
        <p className="text-sm text-slate-500 mb-8">Course content · quizzes and assignments open in the learning platform.</p>

        {sections.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-10 text-center text-slate-500">
            No content has been added to this course yet. Check back soon.
          </div>
        ) : (
          <div className="space-y-6">
            {sections.map((s) => (
              <section key={s.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                  <h2 className="font-bold text-slate-900">{s.name || `Section ${s.section}`}</h2>
                </div>
                <div className="p-6 space-y-6">
                  {(s.summary?.trim() ?? "") !== "" && (
                    <div className="prose prose-sm prose-slate max-w-none" dangerouslySetInnerHTML={{ __html: rewriteAndSanitize(s.summary) }} />
                  )}
                  {s.modules.map((m) => (
                    <div key={m.id}><ModuleView m={m} /></div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
