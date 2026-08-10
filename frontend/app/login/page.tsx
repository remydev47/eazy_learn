import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";
import { AuthError } from "next-auth";

interface LoginSearchParams {
  searchParams: Promise<{ callbackUrl?: string; error?: string; reset?: string }>;
}

const ROLE_HOME: Record<string, string> = {
  admin: "/dashboard/admin",
  instructor: "/dashboard/instructor",
  student: "/dashboard/student",
};

export default async function LoginPage({ searchParams }: LoginSearchParams) {
  const { callbackUrl, error: errorParam, reset } = await searchParams;

  // Already signed in? Bounce them to their dashboard.
  const session = await auth();
  if (session?.user) {
    redirect(callbackUrl || ROLE_HOME[session.user.role] || "/");
  }

  async function login(formData: FormData) {
    "use server";
    const username = String(formData.get("username") ?? "");
    const password = String(formData.get("password") ?? "");

    try {
      // signIn() reads the credentials, calls our authorize() in lib/auth.ts,
      // sets the session cookie, then redirects.
      await signIn("credentials", {
        username,
        password,
        // Default redirect target. Middleware will further route by role.
        redirectTo: "/dashboard/student",
      });
    } catch (err) {
      if (err instanceof AuthError) {
        // Prefer the specific `code` (e.g. email_not_verified) over the generic type.
        const code = (err as AuthError & { code?: string }).code || err.type;
        redirect(`/login?error=${code}`);
      }
      throw err;
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <span className="text-2xl font-bold text-[#1A6EF5]">KodeClass</span>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 mt-6">Sign in to your account</h1>
          <p className="text-sm text-slate-500 mt-1">Welcome back. Enter your credentials below.</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
          {reset ? (
            <div className="mb-6 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
              Your password has been updated. Sign in with your new password.
            </div>
          ) : null}

          {errorParam ? (
            <div className="mb-6 rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
              {errorParam.includes("email_not_verified")
                ? "Please verify your email first — check your inbox for the verification link."
                : errorParam.includes("Credentials")
                  ? "Invalid username or password."
                  : "Something went wrong. Please try again."}
            </div>
          ) : null}

          <form action={login} className="space-y-5">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1.5">
                Username or email
              </label>
              <input
                id="username"
                name="username"
                type="text"
                required
                autoComplete="username"
                className="block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1A6EF5]/30 focus:border-[#1A6EF5]"
                placeholder="student"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs font-medium text-[#1A6EF5] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1A6EF5]/30 focus:border-[#1A6EF5]"
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 bg-[#1A6EF5] hover:bg-blue-600 text-white font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors"
            >
              Sign in
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-semibold text-[#1A6EF5] hover:underline">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
