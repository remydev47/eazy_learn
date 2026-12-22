"use client";
import { BRAND } from "@/lib/brand";
import { useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard, BookOpen, Calendar, ClipboardList, Award, HelpCircle, ChevronDown, ChevronUp,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";

const nav = [
  { label: "Dashboard",    href: "/dashboard/student",              icon: LayoutDashboard },
  { label: "My Courses",   href: "/dashboard/student/courses",      icon: BookOpen },
  { label: "Schedule",     href: "/dashboard/student/schedule",     icon: Calendar },
  { label: "Assignments",  href: "/dashboard/student/assignments",  icon: ClipboardList },
  { label: "Completed",    href: "/dashboard/student/certificates", icon: Award },
  { label: "Help",         href: "/dashboard/student/help",         icon: HelpCircle, active: true },
];

const faqs = [
  { q: "How do I open a course I bought?",          a: "It's under My Courses as soon as the payment goes through. Open it to start the lessons in the course player." },
  { q: "How do I join a live class?",              a: "Click Join Live in the course player, or use the link on your Schedule page. The class opens in your browser: allow your camera and microphone when it asks." },
  { q: "Where do I do quizzes and assignments?",   a: "Not on this site yet. Your Assignments page lists them with their due dates." },
  { q: "Can I download course videos?",            a: "No. Videos and PDFs play in the course player, which has no download button." },
  { q: "Do I get a certificate?",                  a: "Not yet: certificates aren't available. The courses you finish are listed under Completed." },
  { q: "What is the refund policy?",               a: `We offer a 14-day money-back guarantee. Contact ${BRAND.supportEmail} within 14 days of purchase with your order details.` },
  { q: "How do I reach my instructor or support?", a: `Ask your instructor in a live class, or email ${BRAND.supportEmail}.` },
  { q: "My video is not playing — what do I do?", a: "Try refreshing the page or clearing your browser cache. If the problem persists, try a different browser or contact our support team." },
];

export default function StudentHelpPage() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="w-52 shrink-0 bg-white border-r border-slate-100 flex flex-col">
        <div className="px-5 pt-5 pb-4 border-b border-slate-100">
          <Link href="/"><span className="text-xl font-bold text-brand">{BRAND.name}</span></Link>
          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mt-0.5">Academic Portal</p>
        </div>
        <nav className="flex-1 py-4 px-3 space-y-0.5">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  item.active ? "bg-brand text-white" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />{item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mx-4 mb-4 p-3 bg-slate-50 rounded-xl border border-slate-100">
          <p className="text-xs font-semibold text-slate-700 mb-2">System Health</p>
          <Progress value={100} className="h-1.5 [&>div]:bg-emerald-500" />
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-white border-b border-slate-100 px-6 py-4 sticky top-0 z-10">
          <h1 className="text-xl font-bold text-slate-900">Help Centre</h1>
          <p className="text-xs text-slate-500 mt-0.5">Frequently asked questions and support</p>
        </div>

        <div className="flex-1 overflow-y-auto px-8 py-7">
          <div className="max-w-2xl">
            <h2 className="text-base font-bold text-slate-900 mb-4">Frequently Asked Questions</h2>
            <div className="space-y-2 mb-10">
              {faqs.map((faq, i) => (
                <div key={i} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <button onClick={() => setOpen(open === i ? null : i)}
                    className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-slate-50 transition-colors"
                  >
                    <span className="text-sm font-semibold text-slate-900 pr-4">{faq.q}</span>
                    {open === i ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />}
                  </button>
                  {open === i && (
                    <div className="px-5 pb-4 border-t border-slate-100">
                      <p className="text-sm text-slate-600 leading-relaxed pt-3">{faq.a}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-brand rounded-2xl p-6 text-white">
              <h3 className="font-bold text-lg mb-1">Still need help?</h3>
              <p className="text-blue-100 text-sm mb-4">Our support team responds within one business day.</p>
              <Link href="/contact"
                className="inline-flex items-center gap-2 bg-white text-brand font-semibold text-sm px-5 py-2.5 rounded-lg hover:bg-blue-50 transition-colors">
                Contact Support
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
