import { pageMetadata } from "@/lib/seo";

// The page is a client component, which can't export metadata, so it's set here.
export const metadata = pageMetadata({
  title: "Choose a new password",
  description: "Set a new password for your account.",
  path: "/reset-password",
  noIndex: true,
});

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
