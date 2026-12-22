import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import TrustedBy from "@/components/TrustedBy";
import FeaturedCourses from "@/components/FeaturedCourses";
import Features from "@/components/Features";
import PathToMastery from "@/components/PathToMastery";
import Testimonials from "@/components/Testimonials";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { organizationJsonLd, pageMetadata, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";

export const metadata = pageMetadata({
  title: { absolute: SITE_TITLE },
  description: SITE_DESCRIPTION,
  path: "/",
});

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <JsonLd data={organizationJsonLd()} />
        <HeroSection />
        <TrustedBy />
        <FeaturedCourses />
        <Features />
        <PathToMastery />
        <Testimonials />
      </main>
      <Footer />
    </>
  );
}
