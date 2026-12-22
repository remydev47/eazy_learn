export type Level = "Beginner" | "Intermediate" | "Advanced";

export interface Lesson {
  title: string;
  duration: string;
  type: "video" | "quiz";
  current?: boolean;
}

export interface Module {
  title: string;
  lessons: Lesson[];
}

export interface CourseData {
  id: number;
  slug: string;
  title: string;
  shortDescription: string;
  overview: string;
  whatYouLearn: string[];
  instructor: {
    name: string;
    title: string;
    initials: string;
    color: string;
    bio: string;
  };
  category: string;
  level: Level;
  rating: number;
  reviewCount: number;
  studentCount: string;
  duration: string;
  totalLessons: number;
  price: number;
  originalPrice: number;
  image: string;
  curriculum: Module[];
  moodleId?: number;
  /** Live single-course price (KES) from the pricing store; set by getCatalog. */
  priceKes?: number;
  /** Whether this course is free (from the pricing store); set by getCatalog. */
  isFree?: boolean;
}
