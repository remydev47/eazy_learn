import Link from "next/link";
import Image from "next/image";
import { Check, CreditCard, Layers } from "lucide-react";

// Only what the platform does for every course. Put ratings, learner counts or
// testimonials here only once they're real and can be checked.
const features = [
  "Lessons, files and videos in the course player",
  "Live classes in your browser, nothing to install",
  "Your progress on your own dashboard",
];

export default function HeroSection() {
  return (
    <section className="bg-gradient-to-br from-slate-50 via-white to-brand-light pt-16 pb-24 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          {/* Left */}
          <div>
            <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-full px-4 py-2 text-sm mb-8 shadow-sm">
              <Layers className="w-4 h-4 text-brand" aria-hidden />
              <span className="text-slate-600">Beginner, Intermediate and Advanced courses</span>
            </div>

            <h1 className="text-5xl lg:text-6xl font-bold text-slate-900 leading-[1.1] tracking-tight mb-6">
              Real Tech Skills,<br />
              From <span className="text-brand">Beginner</span>
              <br />
              to Advanced
            </h1>

            <p className="text-lg text-slate-500 leading-relaxed mb-10 max-w-lg">
              Structured courses at three levels, with lessons online and live classes in your
              browser. Buy one course or a whole level, and pay with M-Pesa or card.
            </p>

            <div className="flex flex-wrap gap-4">
              <Link
                href="/courses"
                className="inline-flex items-center bg-brand text-white font-semibold px-6 py-3.5 rounded-lg hover:bg-brand-dark transition-colors text-sm"
              >
                Explore Courses
              </Link>
              <Link
                href="/demo"
                className="inline-flex items-center gap-3 font-semibold px-6 py-3.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors text-sm"
              >
                <span className="w-7 h-7 bg-brand rounded-full flex items-center justify-center shrink-0">
                  <svg className="w-3 h-3 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
                Take a Tour
              </Link>
            </div>
          </div>

          {/* Right: what a course gives you */}
          <div className="relative hidden lg:flex justify-center">
            <div className="relative">
              <div className="bg-white rounded-2xl shadow-2xl shadow-slate-200 p-5 w-80 border border-slate-100">
                <Image src="/assets/hero.png" alt="" width={300} height={300} />

                <h2 className="font-bold text-slate-900 text-sm mt-2 mb-3">Every course includes</h2>
                <ul className="space-y-2">
                  {features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <span className="w-4 h-4 mt-px rounded-full shrink-0 flex items-center justify-center bg-brand">
                        <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} aria-hidden />
                      </span>
                      <span className="text-xs text-slate-700">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="absolute -top-5 -right-6 bg-white rounded-xl shadow-lg border border-slate-100 px-4 py-3 flex items-center gap-2.5">
                <CreditCard className="w-5 h-5 text-brand" aria-hidden />
                <p className="text-xs font-semibold text-slate-900">M-Pesa or card</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
