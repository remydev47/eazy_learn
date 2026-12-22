import { getCatalog } from "@/lib/moodle/catalog";
import CoursesCatalogClient from "./CoursesCatalogClient";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Courses",
  description: "Browse tech courses for beginner, intermediate and advanced learners, and pay with M-Pesa or card.",
  path: "/courses",
});

// ISR: rebuild at most once a minute so the catalog tracks Moodle without
// coupling deploys to backend availability.
export const revalidate = 60;

export default async function CoursesPage() {
  const courses = await getCatalog();
  return <CoursesCatalogClient courses={courses} />;
}
