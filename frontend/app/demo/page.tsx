import { BRAND } from "@/lib/brand";
import Link from "next/link";
import {
  GraduationCap,
  BookOpen,
  ShieldCheck,
  ArrowRight,
  LayoutDashboard,
  Users,
  BarChart2,
  CreditCard,
  ClipboardList,
  Award,
  MessageSquare,
  Settings,
  BookMarked,
} from "lucide-react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Dashboard preview",
  description: `A preview of the ${BRAND.name} student, instructor and admin dashboards.`,
  path: "/demo",
  noIndex: true,
});

const dashboards = [
  {
    role: "Student",
    description: "The learner experience: enrolled courses and progress, the schedule and live classes, assignments and due dates, completed courses.",
    href: "/dashboard/student",
    icon: GraduationCap,
    color: "bg-brand",
    textColor: "text-brand",
    borderColor: "border-blue-200",
    bgLight: "bg-blue-50",
    pages: [
      { label: "Dashboard overview",   href: "/dashboard/student",              icon: LayoutDashboard },
      { label: "My Courses",           href: "/dashboard/student/courses",      icon: BookMarked },
      { label: "Schedule",             href: "/dashboard/student/schedule",     icon: ClipboardList },
      { label: "Assignments",          href: "/dashboard/student/assignments",  icon: ClipboardList },
      { label: "Completed courses",    href: "/dashboard/student/certificates", icon: Award },
      { label: "Settings",             href: "/dashboard/student/settings",     icon: Settings, sample: true },
    ],
  },
  {
    role: "Instructor",
    description: "The teaching experience: the courses you teach and their students. The other pages show sample data until they're connected to Moodle.",
    href: "/dashboard/instructor",
    icon: BookOpen,
    color: "bg-slate-800",
    textColor: "text-slate-800",
    borderColor: "border-slate-200",
    bgLight: "bg-slate-50",
    pages: [
      { label: "Dashboard overview",   href: "/dashboard/instructor",           icon: LayoutDashboard },
      { label: "My Courses",           href: "/dashboard/instructor/courses",   icon: BookMarked, sample: true },
      { label: "Students",             href: "/dashboard/instructor/students",  icon: Users, sample: true },
      { label: "Analytics",            href: "/dashboard/instructor/analytics", icon: BarChart2, sample: true },
      { label: "Revenue",              href: "/dashboard/instructor/revenue",   icon: CreditCard, sample: true },
      { label: "Schedule",             href: "/dashboard/instructor/schedule",  icon: ClipboardList, sample: true },
      { label: "Messages",             href: "/dashboard/instructor/messages",  icon: MessageSquare, sample: true },
    ],
  },
  {
    role: "Admin",
    description: "The platform console: users, courses, revenue and prices. Analytics, settings and logs show sample data until they're connected to Moodle.",
    href: "/dashboard/admin",
    icon: ShieldCheck,
    color: "bg-violet-600",
    textColor: "text-violet-600",
    borderColor: "border-violet-200",
    bgLight: "bg-violet-50",
    pages: [
      { label: "Console overview",     href: "/dashboard/admin",            icon: LayoutDashboard },
      { label: "User Directory",       href: "/dashboard/admin/users",      icon: Users },
      { label: "Course Management",    href: "/dashboard/admin/courses",    icon: BookMarked },
      { label: "Financial Oversight",  href: "/dashboard/admin/revenue",    icon: CreditCard },
      { label: "Platform Analytics",   href: "/dashboard/admin/analytics",  icon: BarChart2, sample: true },
      { label: "System Settings",      href: "/dashboard/admin/settings",   icon: Settings, sample: true },
      { label: "Activity Logs",        href: "/dashboard/admin/logs",       icon: ClipboardList, sample: true },
    ],
  },
];

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-slate-900">{BRAND.wordmark[0]}</span>
            <span className="text-xl font-bold text-brand">{BRAND.wordmark[1]}</span>
            <span className="ml-2 text-xs font-semibold bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full">
              Preview Mode
            </span>
          </div>
          <Link href="/" className="text-sm text-slate-500 hover:text-slate-900 transition-colors font-medium">
            ← Back to website
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-14">
        {/* Intro */}
        <div className="text-center mb-14">
          <h1 className="text-4xl font-bold text-slate-900 mb-4">
            Dashboard Preview
          </h1>
          <p className="text-slate-500 text-lg max-w-2xl mx-auto">
            The student, instructor and admin dashboards, page by page. Each one needs you to be
            signed in with that role.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-700 text-sm font-medium px-4 py-2 rounded-full">
            <span className="w-2 h-2 bg-amber-400 rounded-full" />
            Pages marked Sample show made-up data: they aren&apos;t connected to Moodle yet
          </div>
        </div>

        {/* Dashboard cards */}
        <div className="grid gap-8">
          {dashboards.map((dash) => {
            const Icon = dash.icon;
            return (
              <div key={dash.role} className={`bg-white rounded-3xl border ${dash.borderColor} overflow-hidden shadow-sm`}>
                {/* Card header */}
                <div className={`${dash.bgLight} px-8 py-6 flex items-center justify-between border-b ${dash.borderColor}`}>
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 ${dash.color} rounded-2xl flex items-center justify-center`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-0.5">Role</p>
                      <h2 className="text-2xl font-bold text-slate-900">{dash.role}</h2>
                    </div>
                  </div>
                  <Link
                    href={dash.href}
                    className={`inline-flex items-center gap-2 ${dash.color} hover:opacity-90 text-white font-semibold text-sm px-6 py-3 rounded-xl transition-opacity`}
                  >
                    Open {dash.role} Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                {/* Description + sub-pages */}
                <div className="px-8 py-6">
                  <p className="text-slate-600 text-sm mb-6 max-w-2xl">{dash.description}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {dash.pages.map((page) => {
                      const PageIcon = page.icon;
                      return (
                        <Link
                          key={page.href}
                          href={page.href}
                          className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors group"
                        >
                          <PageIcon className={`w-4 h-4 ${dash.textColor} shrink-0`} />
                          <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900 truncate">
                            {page.label}
                          </span>
                          {"sample" in page && page.sample && (
                            <span className="ml-auto shrink-0 text-[10px] font-semibold uppercase text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                              Sample
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Marketing site links */}
        <div className="mt-10 bg-white rounded-3xl border border-slate-200 px-8 py-6">
          <h3 className="text-base font-bold text-slate-900 mb-4">Marketing Website Pages</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: "Home",        href: "/" },
              { label: "Courses",     href: "/courses" },
              { label: "Instructors", href: "/instructors" },
              { label: "Pricing",     href: "/pricing" },
              { label: "About",       href: "/about" },
              { label: "Contact",     href: "/contact" },
              { label: "404 Page",    href: "/this-does-not-exist" },
            ].map((p) => (
              <Link key={p.href} href={p.href}
                className="flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors text-sm font-medium text-slate-700">
                {p.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-slate-400 mt-10">
          This page is accessible at <span className="font-mono text-slate-600">/demo</span> · Remove or password-protect it before public launch
        </p>
      </div>
    </div>
  );
}
