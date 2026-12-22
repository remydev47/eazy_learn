const steps = [
  {
    number: "1",
    title: "Explore",
    description:
      "Browse the catalog and filter by level or topic. Each course page lists its sections and lessons before you pay.",
  },
  {
    number: "2",
    title: "Enrol",
    description:
      "Pay once with M-Pesa or card, for one course or a whole level. Free courses take one click. There's no subscription.",
  },
  {
    number: "3",
    title: "Learn",
    description:
      "Open your lessons in the course player, join live classes in the browser, and follow your progress on your dashboard.",
  },
];

export default function PathToMastery() {
  return (
    <section className="py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <p className="text-xs font-semibold tracking-widest text-brand uppercase mb-2">
            How It Works
          </p>
          <h2 className="text-3xl font-bold text-slate-900">From Browsing to Learning</h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {steps.map((step) => (
            <div
              key={step.number}
              className="bg-white rounded-xl p-7 border border-slate-100 flex flex-col gap-4"
            >
              <div className="w-10 h-10 bg-brand text-white rounded-full flex items-center justify-center font-bold text-base shrink-0">
                {step.number}
              </div>
              <div>
                <h3 className="font-bold text-slate-900 mb-2">{step.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
