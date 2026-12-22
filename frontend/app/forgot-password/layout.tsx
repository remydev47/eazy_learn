import { pageMetadata } from "@/lib/seo";

// The page is a client component, which can't export metadata, so it's set here.
export const metadata = pageMetadata({
  title: "Forgot your password",
  description: "Get a link to reset your password.",
  path: "/forgot-password",
  noIndex: true,
});

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
