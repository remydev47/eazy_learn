"use client";

import { BRAND } from "@/lib/brand";
import { useState } from "react";
import Link from "next/link";
import { LayoutDashboard, HelpCircle, ChevronDown, ChevronUp } from "lucide-react";

const nav = [
  { label: "Dashboard",  href: "/dashboard/instructor",           icon: LayoutDashboard },
  { label: "Help",       href: "/dashboard/instructor/help",      icon: HelpCircle,     active: true },
];

const faqs = [
  { q: "How do I create or change a course?",       a: "Courses are built in Moodle: add sections and lessons there, and put the course in the Beginner, Intermediate or Advanced category. The website picks up changes within a minute. The course setup guide walks through it." },
  { q: "How do I add videos and files?",             a: "In Moodle, add a File (videos, PDFs and images play on the site) or a URL (YouTube and Vimeo links show as a video player)." },
  { q: "How do I run a live class?",                 a: "Open your course in the course player and click Join Live. Learners enrolled in the course join the same room from their dashboard." },
  { q: "Who sets the prices?",                       a: "An admin, on the Pricing page: one price per level, for a single course and for the whole level." },
  { q: "When do I get paid?",                        a: "Instructor payouts aren't handled on the site yet. Ask the admin how you're paid." },
  { q: "Why are some pages marked Sample data?",     a: "They show how a page will look, but aren't connected to Moodle yet: their names and figures aren't real." },
];

export default function InstructorHelpPage() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="w-52 shrink-0 bg-white border-r border-slate-100 flex flex-col">
        <div className="px-5 pt-5 pb-4 border-b border-slate-100">
          <Link href="/" className="flex items-center gap-0.5">
            <span className="text-xl font-bold text-slate-900">{BRAND.wordmark[0]}</span>
            <span className="text-xl font-bold text-brand">{BRAND.wordmark[1]}</span>
          </Link>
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
        <div className="p-4 border-t border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-violet-500 flex items-center justify-center shrink-0">
              <span className="text-white text-xs font-bold">ER</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">Dr. Elena Rossi</p>
              <p className="text-xs text-slate-500">Instructor</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-white border-b border-slate-100 px-6 py-4 sticky top-0 z-10">
          <h1 className="text-xl font-bold text-slate-900">Help Centre</h1>
          <p className="text-xs text-slate-500 mt-0.5">Instructor FAQ and support resources</p>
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

            <div className="bg-slate-800 rounded-2xl p-6 text-white">
              <h3 className="font-bold text-lg mb-1">Need direct support?</h3>
              <p className="text-slate-400 text-sm mb-4">Our instructor success team responds within one business day.</p>
              <Link href="/contact"
                className="inline-flex items-center gap-2 bg-brand hover:bg-brand-dark text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors">
                Contact Support
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
