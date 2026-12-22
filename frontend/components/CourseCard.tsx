import { formatMoney } from "@/lib/brand";
import Image from "next/image";
import type { CourseData } from "@/lib/courses";
import { coursePath } from "@/lib/course-links";

const levelColors: Record<string, string> = {
  Beginner: "bg-emerald-500",
  Intermediate: "bg-blue-500",
  Advanced: "bg-brand",
};

interface Props {
  course: CourseData;
  moodleUrl?: string;
  variant?: "grid" | "listing";
}

export default function CourseCard({ course, variant = "grid" }: Props) {
  // Headless: cards always link to our own detail page, never Moodle.
  const courseUrl = coursePath(course.slug);
  void variant;

  return (
    <div className="bg-white border border-slate-100 rounded-xl overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col">
      {/* Thumbnail */}
      <div className="relative h-44 overflow-hidden">
        <Image
          src={course.image}
          alt={course.title}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 33vw"
          unoptimized={course.image.startsWith('/api/')}
        />
        <span
          className={`absolute top-3 left-3 ${levelColors[course.level]} text-white text-xs font-semibold px-2.5 py-1 rounded-md`}
        >
          {course.level}
        </span>
      </div>

      <div className="p-5 flex flex-col flex-1">
        <span className="text-[11px] font-semibold text-brand uppercase tracking-wide mb-2">{course.category}</span>
        <h3 className="font-bold text-slate-900 text-sm leading-snug mb-4 line-clamp-2">{course.title}</h3>

        {/* Price + CTA */}
        <div className="mt-auto flex items-center justify-between">
          <span className="text-sm font-bold text-slate-900">
            {course.isFree
              ? <span className="text-emerald-600">Free</span>
              : formatMoney(course.priceKes ?? course.price)}
          </span>
          <a
            href={courseUrl}
            className="text-xs font-semibold bg-slate-900 text-white px-4 py-2 rounded-lg hover:bg-brand transition-colors"
          >
            Learn More
          </a>
        </div>
      </div>
    </div>
  );
}
