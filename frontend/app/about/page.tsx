import { BRAND } from "@/lib/brand";
import Link from "next/link";
import Image from "next/image";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "About us",
  description: `${BRAND.name} is an online school for tech skills: courses at three levels, live classes in the browser, and payment by M-Pesa or card.`,
  path: "/about",
});

// Only what's true of the platform today. The company's own story, team and figures
// go here once the owner provides them.
const values = [
  {
    title: "Clear Levels",
    body: "Every course sits at one level: Beginner, Intermediate or Advanced. You can see where to start, buy a single course, or buy a level to get all of its courses at once.",
    bg: "bg-brand-light",
    accent: "bg-brand",
  },
  {
    title: "Live Classes",
    body: `Each course has its own live class room for enrolled learners. It runs in the browser, on a phone or a computer, so there's nothing to install.`,
    bg: "bg-slate-50",
    accent: "bg-slate-800",
  },
  {
    title: "Local Payments",
    body: "Prices are in Kenyan shillings, and you pay with M-Pesa or card. Payments are one-off: there's no subscription, and your access doesn't expire.",
    bg: "bg-brand-light",
    accent: "bg-brand",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />

      {/* Hero */}
      <section className="bg-slate-900 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-block bg-brand/10 text-brand text-sm font-semibold px-4 py-1.5 rounded-full mb-6">
            About us
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight max-w-3xl mx-auto mb-6">
            Tech skills, taught in clear steps
          </h1>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto">
            {BRAND.name} is an online school for tech skills. Courses come in three levels, with
            lessons online and live classes in the browser, and you pay in Kenyan shillings with
            M-Pesa or card.
          </p>
        </div>
      </section>

      {/* Mission */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="text-xs font-bold text-brand uppercase tracking-widest">How it works</span>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-3 mb-6 leading-snug">
                Online lessons, plus a live class room
              </h2>
              <p className="text-slate-600 leading-relaxed mb-4">
                Each course is a set of sections and lessons: readings, files and videos you open in
                the course player, at your own pace. Every course page lists them before you pay.
              </p>
              <p className="text-slate-600 leading-relaxed mb-8">
                Alongside the lessons, each course has a live class room where your class meets
                online. Your dashboard keeps your courses, schedule and progress in one place.
              </p>
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 bg-brand hover:bg-brand-dark text-white font-semibold px-6 py-3 rounded-xl transition-colors"
              >
                Explore our courses
              </Link>
            </div>
            <div className="relative h-80 rounded-3xl overflow-hidden bg-slate-100">
              <Image
                src="/assets/less4.webp"
                alt="Learning in action"
                fill
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/40 to-transparent" />
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="text-xs font-bold text-brand uppercase tracking-widest">What to expect</span>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-3">Learning with {BRAND.name}</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-6">
            {values.map((v) => (
              <div key={v.title} className={`${v.bg} rounded-3xl p-8`}>
                <div className={`w-3 h-3 rounded-full ${v.accent} mb-5`} />
                <h3 className="text-lg font-bold text-slate-900 mb-3">{v.title}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">{v.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA banner */}
      <section className="py-20 bg-brand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Ready to start learning?
          </h2>
          <p className="text-white/80 mb-8 max-w-xl mx-auto">
            Browse the catalog, or get in touch if you have a question first.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/courses"
              className="inline-flex items-center justify-center gap-2 bg-white text-brand font-bold px-8 py-3.5 rounded-xl hover:bg-brand-light transition-colors"
            >
              Browse Courses
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center gap-2 border-2 border-white/50 text-white font-semibold px-8 py-3.5 rounded-xl hover:border-white transition-colors"
            >
              Talk to us
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
