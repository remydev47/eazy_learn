import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { getCatalog } from "@/lib/moodle/catalog";
import { coursePath } from "@/lib/course-links";
import { pageMetadata } from "@/lib/seo";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export const metadata = pageMetadata({
  title: "Instructors",
  description: `The people who teach ${BRAND.name} courses, and the courses they teach.`,
  path: "/instructors",
});

// ISR, like the catalog this page is built from.
export const revalidate = 60;

interface Teacher {
  name: string;
  courses: { slug: string; title: string }[];
}

/** The first letter of the first two words: "Tea Cher" → "TC". */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w.match(/\p{L}/u)?.[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Each course's teachers in Moodle (its course contacts), with the courses they teach. */
function teachersFrom(catalog: Awaited<ReturnType<typeof getCatalog>>): Teacher[] {
  const byName = new Map<string, Teacher>();
  for (const course of catalog) {
    for (const name of course.teachers) {
      const t = byName.get(name) ?? { name, courses: [] };
      t.courses.push({ slug: course.slug, title: course.title });
      byName.set(name, t);
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, BRAND.locale));
}

export default async function InstructorsPage() {
  const teachers = teachersFrom(await getCatalog());

  return (
    <>
      <Navbar />
      <main className="bg-white">
        <section className="bg-slate-50 border-b border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <p className="text-xs font-semibold tracking-widest text-brand uppercase mb-4">
                  Instructors
                </p>
                <h1 className="text-4xl lg:text-5xl font-bold text-slate-900 leading-tight mb-5">
                  Who Teaches Our Courses
                </h1>
                <p className="text-slate-500 text-base leading-relaxed max-w-lg">
                  The instructors on each {BRAND.name} course, and what they teach.

                </p>
              </div>
              <div className="hidden lg:block relative h-64 rounded-2xl overflow-hidden">
                <Image src="/assets/less3.webp" alt="" fill className="object-cover" sizes="560px" priority />
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {teachers.length === 0 ? (
            <p className="text-center py-16 text-slate-500">
              Instructors are listed here once they&apos;re assigned to a course.
            </p>
          ) : (
            <div className="grid md:grid-cols-3 gap-6">
              {teachers.map((t) => (
                <div key={t.name} className="bg-white border border-slate-100 rounded-xl p-6 flex flex-col">
                  <div className="w-14 h-14 bg-brand rounded-full flex items-center justify-center text-white text-lg font-bold mb-4">
                    {initials(t.name)}
                  </div>
                  <h2 className="font-bold text-slate-900 text-base mb-3">{t.name}</h2>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Teaches</p>
                  <ul className="space-y-1.5">
                    {t.courses.map((c) => (
                      <li key={c.slug}>
                        <Link href={coursePath(c.slug)} className="text-sm text-brand hover:underline">
                          {c.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="bg-[#1c1c1e] rounded-2xl px-10 py-14">
            <div className="max-w-md">
              <h2 className="text-3xl font-bold text-white mb-4">Want to Teach?</h2>
              <p className="text-slate-400 text-sm leading-relaxed mb-8">
                Tell us about yourself and the course you&apos;d like to teach, and we&apos;ll get back to you.
              </p>
              <Link
                href="/contact"
                className="inline-block bg-brand text-white text-sm font-semibold px-6 py-3 rounded-lg hover:bg-brand-dark transition-colors"
              >
                Get in touch
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
