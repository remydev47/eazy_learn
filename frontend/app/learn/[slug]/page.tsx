import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, FileText, Link2 } from "lucide-react";
import { auth } from "@/lib/auth";
import { getCourseBySlugIncludingHidden } from "@/lib/moodle/catalog";
import { moodleAPI } from "@/lib/moodle/client";
import { coursePath, learnPath, lessonPath, livePath, slugFromParam } from "@/lib/course-links";
import CourseUnavailable from "@/components/CourseUnavailable";
import { rewriteAndSanitize } from "@/lib/moodle/html";
import type { CourseModule } from "@/lib/moodle/types";
import { buildLessons, getPageBody, hasContent, learnerSections, videoEmbedUrl } from "@/lib/moodle/contents";
import NoContextMenu from "@/components/learn/NoContextMenu";
import LessonNav from "@/components/learn/LessonNav";
import ResumePrompt from "@/components/learn/ResumePrompt";

export const dynamic = "force-dynamic";

const proxy = (fileurl: string) => `/api/course-file?url=${encodeURIComponent(fileurl)}`;

/** Moodle HTML (labels, page bodies, summaries), sanitised, with its files proxied. */
function Html({ html }: { html: string | null | undefined }) {
  const clean = rewriteAndSanitize(html);
  if (!clean) return null;
  return (
    <div
      className="prose prose-slate max-w-none prose-img:rounded-lg prose-img:h-auto [&_iframe]:max-w-full [&_table]:block [&_table]:overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
}

/** One file of a File or Folder activity: played or shown inline where a browser can. */
function FileView({ name, fileurl, mimetype }: { name: string; fileurl: string; mimetype?: string }) {
  const url = proxy(fileurl);
  if (mimetype?.startsWith("video/")) {
    // controlsList/disablePictureInPicture strip the browser's download button.
    return (
      <NoContextMenu>
        <video
          controls
          controlsList="nodownload noplaybackrate noremoteplayback"
          disablePictureInPicture
          playsInline
          className="w-full rounded-lg border border-slate-200 bg-black"
        >
          <source src={url} type={mimetype} />
        </video>
      </NoContextMenu>
    );
  }
  if (mimetype?.startsWith("image/")) {
    return (
      <NoContextMenu>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={name} draggable={false} className="max-w-full h-auto rounded-lg border border-slate-200 select-none" />
      </NoContextMenu>
    );
  }
  if (mimetype === "application/pdf") {
    // #toolbar=0 hides the built-in viewer's download/print controls. Many phone
    // browsers can't show a PDF inside a page, so there's also a link to open it.
    return (
      <div className="space-y-2">
        <iframe src={`${url}#toolbar=0&navpanes=0`} title={name} className="w-full h-[70vh] rounded-lg border border-slate-200" />
        <a href={url} target="_blank" rel="noreferrer" className="inline-block text-xs text-slate-500 hover:text-brand">
          Document not showing? Open it in a new tab
        </a>
      </div>
    );
  }
  // Office and other formats can't be shown inside a page, so they open as a file
  // (convert to PDF to show them inline with downloads disabled).
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 text-sm font-medium text-brand border border-brand/40 rounded-lg px-3.5 py-2 hover:bg-brand-light transition-colors break-all"
    >
      <FileText className="w-4 h-4 shrink-0" aria-hidden /> Open {name}
    </a>
  );
}

function ActivityView({ m, body, bodyFailed }: { m: CourseModule; body: string | null; bodyFailed: boolean }) {
  // An activity's description shows only when Moodle is set to show it on the course page.
  const intro = hasContent(m.description) ? <Html html={m.description} /> : null;

  if (m.modname === "page") {
    if (bodyFailed) {
      return (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          This lesson couldn&apos;t be loaded just now. Refresh the page to try again.
        </p>
      );
    }
    if (!intro && !hasContent(body)) return <p className="text-sm text-slate-500">Nothing has been added to this lesson yet.</p>;
    return (
      <>
        {intro}
        <Html html={body} />
      </>
    );
  }

  if (m.modname === "resource" || m.modname === "folder") {
    const files = (m.contents ?? []).filter((c) => c.type === "file" && c.fileurl);
    return (
      <>
        {intro}
        {files.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing has been added to this lesson yet.</p>
        ) : (
          files.map((c, i) => <FileView key={i} name={c.filename} fileurl={c.fileurl!} mimetype={c.mimetype} />)
        )}
      </>
    );
  }

  if (m.modname === "url" && m.contents?.[0]?.fileurl) {
    const link = m.contents[0].fileurl;
    const embed = videoEmbedUrl(link);
    return (
      <>
        {intro}
        {embed ? (
          <div className="relative aspect-video">
            <iframe className="absolute inset-0 w-full h-full rounded-lg border border-slate-200" src={embed} title={m.name} allowFullScreen />
          </div>
        ) : (
          <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline break-all">
            <Link2 className="w-4 h-4 shrink-0" aria-hidden /> Open the link
          </a>
        )}
      </>
    );
  }

  return intro;
}

export default async function LearnPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string | string[] }>;
}) {
  const slug = slugFromParam((await params).slug);
  const { lesson: requested } = await searchParams;
  const session = await auth();
  if (!session?.user?.moodleId) {
    const back = typeof requested === "string" ? lessonPath(slug, requested) : learnPath(slug);
    redirect(`/login?callbackUrl=${encodeURIComponent(back)}`);
  }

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

  // What learners may see (lib/moodle/contents.ts): nothing hidden in Moodle, and only
  // what the player can show, one lesson at a time. Always fresh, so content added in
  // Moodle shows at once. An outage shows the error page rather than an empty course.
  const sections = buildLessons(learnerSections(await moodleAPI.getCourseContents(course.moodleId, { revalidate: 0 })));
  const all = sections.flatMap((s) => s.lessons.map((lesson) => ({ lesson, section: s.title })));

  const header = (
    <header className="sticky top-0 z-20 bg-white border-b border-slate-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-3">
        <Link href="/dashboard" className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 shrink-0">
          <ArrowLeft className="w-4 h-4" aria-hidden />
          <span className="hidden sm:inline">My dashboard</span>
          <span className="sr-only sm:hidden">My dashboard</span>
        </Link>
        <span className="flex-1 min-w-0 text-center text-sm font-semibold text-slate-800 truncate">{course.title}</span>
        <Link href={livePath(slug)} className="text-xs font-semibold text-brand hover:underline whitespace-nowrap shrink-0">Join Live</Link>
      </div>
    </header>
  );

  if (all.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50">
        {header}
        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
          <h1 className="text-2xl font-bold text-slate-900 mb-6">{course.title}</h1>
          <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-10 text-center text-slate-500">
            No content has been added to this course yet. Check back soon.
          </div>
        </main>
      </div>
    );
  }

  // ?lesson= names the lesson; without it, or for one that's gone, the first.
  const found = all.findIndex((x) => x.lesson.key === requested);
  const chosen = found !== -1;
  const index = chosen ? found : 0;
  const { lesson, section } = all[index];
  const prev = all[index - 1]?.lesson;
  const next = all[index + 1]?.lesson;

  // A page's body isn't in the contents list: it's fetched for the lesson on screen.
  let body: string | null = null;
  let bodyFailed = false;
  if (lesson.module?.modname === "page") {
    try {
      body = await getPageBody(lesson.module);
    } catch (err) {
      console.error("[learn] page lesson unavailable:", err, { courseId: course.moodleId, cmid: lesson.module.id });
      bodyFailed = true;
    }
  }

  const nav = sections.map((s) => ({
    title: s.title,
    lessons: s.lessons.map((l) => ({ key: l.key, title: l.title, kind: l.kind })),
  }));

  return (
    <div className="min-h-screen bg-slate-50">
      {header}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-8 grid gap-4 lg:gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <LessonNav courseId={course.moodleId} slug={slug} sections={nav} current={lesson.key} chosen={chosen} />

        <main className="min-w-0">
          {!chosen && (
            <ResumePrompt courseId={course.moodleId} slug={slug} lessons={nav.flatMap((s) => s.lessons)} current={lesson.key} />
          )}

          <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {section} · Lesson {index + 1} of {all.length}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 break-words">{lesson.title}</h1>

            <div className="mt-6 space-y-6">
              {hasContent(lesson.summary) && <Html html={lesson.summary} />}
              {lesson.before.map((m) => <Html key={m.id} html={m.description} />)}
              {lesson.module && <ActivityView m={lesson.module} body={body} bodyFailed={bodyFailed} />}
              {lesson.after.map((m) => <Html key={m.id} html={m.description} />)}
            </div>
          </article>

          <nav aria-label="Lessons" className="mt-4 sm:mt-6 grid gap-3 sm:grid-cols-2">
            {prev ? (
              <Link
                href={lessonPath(slug, prev.key)}
                className="order-2 sm:order-1 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 hover:border-brand transition-colors"
              >
                <ArrowLeft className="w-4 h-4 shrink-0 text-slate-400" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-xs text-slate-500">Previous</span>
                  <span className="block text-sm font-semibold text-slate-800 truncate">{prev.title}</span>
                </span>
              </Link>
            ) : (
              <span className="hidden sm:block sm:order-1" />
            )}
            {next ? (
              <Link
                href={lessonPath(slug, next.key)}
                className="order-1 sm:order-2 flex items-center justify-end gap-3 rounded-xl bg-brand hover:bg-brand-dark px-4 py-3 text-right text-white transition-colors"
              >
                <span className="min-w-0">
                  <span className="block text-xs text-white/80">Next</span>
                  <span className="block text-sm font-semibold truncate">{next.title}</span>
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden />
              </Link>
            ) : (
              <p className="order-1 sm:order-2 rounded-xl border border-dashed border-slate-200 px-4 py-3 text-sm text-slate-500 sm:text-right">
                That&apos;s the last lesson in this course.
              </p>
            )}
          </nav>
        </main>
      </div>
    </div>
  );
}
