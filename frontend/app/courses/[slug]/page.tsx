import { formatMoney } from "@/lib/brand";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getCatalog, getCatalogCourseBySlug } from "@/lib/moodle/catalog";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CourseOutline from "@/components/CourseOutline";
import CourseCard from "@/components/CourseCard";
import TierCheckoutButton from "@/components/TierCheckoutButton";
import CourseCheckoutButton from "@/components/CourseCheckoutButton";
import FreeEnrollButton from "@/components/FreeEnrollButton";
import { getTierByLevel } from "@/lib/tiers";
import { getPricing, tierPrice } from "@/lib/pricing";
import JsonLd from "@/components/JsonLd";
import { courseDescription, courseJsonLd, pageMetadata } from "@/lib/seo";
import { coursePath, slugFromParam } from "@/lib/course-links";
import { getCourseOutline } from "@/lib/moodle/contents";
import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen, Building2, CreditCard, Infinity as InfinityIcon, Layers, PlayCircle, Smartphone, Video,
} from "lucide-react";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ISR: detail pages refresh hourly. New courses added to Moodle after deploy
// render on demand (dynamicParams defaults to true).
export const revalidate = 3600;

export async function generateStaticParams() {
  // Pre-render slugs that exist at build time. New courses added in Moodle
  // after deploy will still render on-demand thanks to dynamic params.
  try {
    const catalog = await getCatalog();
    return catalog.map((c) => ({ slug: c.slug }));
  } catch {
    return [];
  }
}

interface Props {
  params: Promise<{ slug: string }>;
}

// Shares the page's Moodle lookup (getCatalogCourseBySlug is memoised per request).
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = slugFromParam((await params).slug);
  const course = await getCatalogCourseBySlug(slug);
  if (!course) return { title: "Course not found", robots: { index: false } };
  return pageMetadata({
    title: course.title,
    description: courseDescription(course),
    path: coursePath(course.slug),
    image: { url: course.image, alt: course.title },
  });
}

export default async function CourseDetailPage({ params }: Props) {
  const slug = slugFromParam((await params).slug);
  // Hidden in Moodle counts as not found (getCatalogCourseBySlug), as in the catalog.
  const course = await getCatalogCourseBySlug(slug);

  if (!course) notFound();

  const tier = getTierByLevel(course.level);
  // getCatalog is cached; the outline is the course's real sections and lesson titles.
  const [pricing, catalog, outline] = await Promise.all([
    getPricing(),
    getCatalog(),
    getCourseOutline(course.moodleId),
  ]);
  const free = course.isFree;
  const tierAmount = tierPrice(pricing, course.level);
  const lessonCount = outline?.reduce((n, s) => n + s.items.length, 0) ?? 0;
  const videoCount = outline?.reduce((n, s) => n + s.items.filter((i) => i.kind === "video").length, 0) ?? 0;

  // "More courses in this category": two others from the same Moodle category.
  const related = catalog
    .filter((c) => c.id !== course.id && c.category === course.category)
    .slice(0, 2);

  // Only what the platform does for every course; counts come from the outline.
  const courseIncludes: { Icon: LucideIcon; label: string }[] = [
    ...(lessonCount > 0 && outline
      ? [{ Icon: BookOpen, label: `${plural(lessonCount, "lesson")} in ${plural(outline.length, "section")}` }]
      : []),
    ...(videoCount > 0 ? [{ Icon: PlayCircle, label: plural(videoCount, "video") }] : []),
    { Icon: Video, label: "A live class room for enrolled learners" },
    { Icon: Smartphone, label: "Learn on your phone or computer" },
    { Icon: InfinityIcon, label: "Your access doesn't expire" },
  ];

  return (
    <>
      <Navbar />
      <main>
        <JsonLd data={courseJsonLd(course)} />
        {/* ── Hero header ── */}
        <div className="bg-[#1c1c1e] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="grid lg:grid-cols-[1fr_360px] gap-10 items-start">
              {/* Left */}
              <div>
                <div className="inline-flex items-center gap-2 bg-brand/20 text-brand text-xs font-semibold px-3 py-1.5 rounded-full mb-5">
                  {course.category}
                </div>

                <h1 className="text-3xl lg:text-4xl font-bold leading-tight mb-4">
                  {course.title}
                </h1>
                <p className="text-slate-300 text-sm leading-relaxed mb-6 max-w-2xl">
                  {course.shortDescription}
                </p>

                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
                  <span className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-slate-400" aria-hidden />
                    {course.level}
                  </span>
                  {lessonCount > 0 && (
                    <span className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-slate-400" aria-hidden />
                      {plural(lessonCount, "lesson")}
                    </span>
                  )}
                  <span className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-slate-400" aria-hidden />
                    {free ? "Free to enrol" : "Pay with M-Pesa or card"}
                  </span>
                </div>
              </div>

              {/* Right: course thumbnail */}
              <div className="hidden lg:block relative h-52 rounded-xl overflow-hidden">
                <Image
                  src={course.image}
                  alt={course.title}
                  fill
                  className="object-cover"
                  sizes="360px"
                  priority
                  unoptimized={course.image.startsWith('/api/')}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Body ── */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid lg:grid-cols-[1fr_340px] gap-10 items-start">

            {/* ── LEFT column ── */}
            <div className="space-y-10">

              {/* Course Overview */}
              <section>
                <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-3">
                  <span className="w-1 h-6 bg-brand rounded-full inline-block"></span>
                  Course Overview
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">{course.overview}</p>
              </section>

              {/* Course Curriculum: left out when the outline couldn't load during a build */}
              {outline && (
                <section>
                  <h2 className="text-xl font-bold text-slate-900 mb-5 flex items-center gap-3">
                    <span className="w-1 h-6 bg-brand rounded-full inline-block"></span>
                    Course Curriculum
                  </h2>
                  {outline.length > 0 ? (
                    <CourseOutline outline={outline} />
                  ) : (
                    <p className="text-sm text-slate-500">
                      The lesson list appears here once the course content has been added.
                    </p>
                  )}
                </section>
              )}

              {/* No instructor section (client request). To bring one back, course.teachers
                  holds the course's teachers from Moodle (course contacts). */}
            </div>

            {/* ── RIGHT column: Sticky pricing card ── */}
            <div className="lg:sticky lg:top-20">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-lg">
                <div className="p-6 border-b border-slate-100">
                  {free ? (
                    <>
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-3xl font-bold text-emerald-600">Free</span>
                      </div>
                      <p className="text-xs text-slate-500 mb-5">
                        This course is free — enrol and start learning right away.
                      </p>
                      <FreeEnrollButton slug={course.slug} />
                    </>
                  ) : tier ? (
                    <>
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">This course</p>
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-3xl font-bold text-slate-900">{formatMoney(course.price)}</span>
                      </div>
                      <p className="text-xs text-slate-500 mb-4">One-time payment for this single course.</p>
                      <CourseCheckoutButton
                        slug={course.slug}
                        label="Buy this course"
                        className="block w-full bg-brand text-white text-sm font-bold text-center py-3.5 rounded-lg hover:bg-brand-dark transition-colors disabled:opacity-60"
                      />

                      <div className="mt-4 pt-4 border-t border-slate-100">
                        <p className="text-xs text-slate-500 mb-2">
                          Or get <strong>all {tier.name} courses</strong> for <strong>{formatMoney(tierAmount)}</strong>:
                        </p>
                        <TierCheckoutButton
                          tier={tier.id}
                          label={`Get all ${tier.name} courses`}
                          className="block w-full border border-brand text-brand text-sm font-bold text-center py-2.5 rounded-lg hover:bg-blue-50 transition-colors disabled:opacity-60"
                        />
                      </div>
                    </>
                  ) : (
                    <a href="/pricing" className="block w-full bg-brand text-white text-sm font-bold text-center py-3.5 rounded-lg hover:bg-brand-dark transition-colors">
                      View Pricing
                    </a>
                  )}
                </div>

                <div className="p-6">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">
                    This Course Includes
                  </p>
                  <ul className="space-y-3">
                    {courseIncludes.map(({ Icon, label }) => (
                      <li key={label} className="flex items-center gap-3 text-xs text-slate-600">
                        <Icon className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
                        {label}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Team purchases go through the contact form. */}
                <div className="mx-4 mb-4 bg-slate-50 rounded-lg p-4 flex items-center gap-3">
                  <div className="w-9 h-9 bg-slate-200 rounded-lg flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-slate-500" aria-hidden />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">Buying for a team?</p>
                    <Link href="/contact" className="text-xs text-brand font-medium hover:underline">
                      Talk to us
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Related courses ── */}
        {related.length > 0 && (
          <div className="bg-slate-50 border-t border-slate-100 py-14">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex items-end justify-between mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Continue your learning journey</h2>
                  <p className="text-slate-500 text-sm mt-1">More courses in {course.category}.</p>
                </div>
                <Link
                  href="/courses"
                  className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 bg-slate-900 text-white px-4 py-2.5 rounded-lg hover:bg-slate-700 transition-colors"
                >
                  Browse Catalog
                </Link>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {related.map((c) => (
                  <CourseCard key={c.id} course={c} />
                ))}

                {/* Level bundles (the tiers on /pricing) */}
                <div className="bg-brand rounded-xl p-7 flex flex-col justify-between text-white">
                  <div>
                    <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center mb-5">
                      <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                      </svg>
                    </div>
                    <h3 className="text-xl font-bold mb-2">Buy a whole level</h3>
                    <p className="text-white/80 text-sm leading-relaxed">
                      One payment enrols you in every Beginner, Intermediate or Advanced course.
                    </p>
                  </div>
                  <Link
                    href="/pricing"
                    className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white hover:gap-3 transition-all"
                  >
                    See level prices
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
