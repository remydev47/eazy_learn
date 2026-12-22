import { BRAND } from "@/lib/brand";
import { pageMetadata } from "@/lib/seo";

// The page is a client component, which can't export metadata, so it's set here.
export const metadata = pageMetadata({
  title: "Create your account",
  description: `Create a free ${BRAND.name} account to enrol in courses and track your progress.`,
  path: "/signup",
});

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
