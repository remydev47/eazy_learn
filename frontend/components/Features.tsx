import { CreditCard, Layers, Video } from "lucide-react";

// Things the platform does today. Keep claims here checkable: no invented totals.
const features = [
  {
    Icon: Layers,
    title: "Learn at Your Level",
    description:
      "Every course sits at one level: Beginner, Intermediate or Advanced. Buy a single course, or one level's bundle to get all of its courses.",
  },
  {
    Icon: Video,
    title: "Live Classes in Your Browser",
    description:
      "Each course has its own live class room for enrolled learners. It opens in the browser on a phone or computer, with nothing to install.",
  },
  {
    Icon: CreditCard,
    title: "Pay With M-Pesa or Card",
    description:
      "Prices are in Kenyan shillings. Checkout runs on Paystack, and you're enrolled as soon as the payment goes through.",
  },
];

export default function Features() {
  return (
    <section className="py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-3 gap-8">
          {features.map(({ Icon, title, description }) => (
            <div key={title} className="bg-white rounded-xl p-7 border border-slate-100">
              <div className="w-11 h-11 bg-brand-light rounded-lg flex items-center justify-center text-brand mb-5">
                <Icon className="w-6 h-6" strokeWidth={1.5} aria-hidden />
              </div>
              <h3 className="font-bold text-slate-900 mb-2">{title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
