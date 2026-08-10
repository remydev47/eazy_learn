import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { moodleAPI } from "@/lib/moodle/client";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProfileForm from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrator",
  instructor: "Instructor",
  student: "Student",
};

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.moodleId) redirect("/login?callbackUrl=/profile");

  const { moodleId, name, email, role } = session.user;

  // Pull accurate first/last name from Moodle (session only carries the full name).
  let firstname = (name ?? "").split(" ")[0] ?? "";
  let lastname = (name ?? "").split(" ").slice(1).join(" ");
  try {
    const users = await moodleAPI.getUsersByField("id", [String(moodleId)], { revalidate: 0 });
    if (users[0]) {
      firstname = users[0].firstname || firstname;
      lastname = users[0].lastname || lastname;
    }
  } catch {
    /* fall back to the split name */
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-slate-50 py-12">
        <div className="max-w-2xl mx-auto px-4">
          <h1 className="text-2xl font-bold text-slate-900 mb-1">Profile &amp; settings</h1>
          <p className="text-sm text-slate-500 mb-8">Manage your account details.</p>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 mb-6">
            <div className="flex items-center gap-4">
              <span className="w-14 h-14 rounded-full bg-[#1A6EF5] text-white text-lg font-bold flex items-center justify-center">
                {((firstname[0] ?? "") + (lastname[0] ?? "")).toUpperCase() || "U"}
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{name}</p>
                <p className="text-sm text-slate-500 truncate">{email}</p>
                <span className="inline-block mt-1 text-xs font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                  {ROLE_LABEL[role ?? "student"] ?? "Student"}
                </span>
              </div>
            </div>
          </div>

          <ProfileForm firstname={firstname} lastname={lastname} />
        </div>
      </main>
      <Footer />
    </>
  );
}
