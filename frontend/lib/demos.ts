// Videos for the Demos page — EDIT THESE.
// Add a `youtubeId` to a demo to embed the real video; without one, a placeholder tile shows.
// Describe only what the video really shows.

export interface DemoVideo {
  id: string;
  title: string;
  description: string;
  youtubeId?: string; // e.g. the part after ?v= in a YouTube URL
}

export const DEMO_VIDEOS: DemoVideo[] = [
  { id: "d1", title: "Platform Walkthrough", description: "A quick tour of KodeClass: signing up, choosing a course or a level, and opening your first lesson." },
  { id: "d2", title: "Inside a Live Class", description: "How a live class works: joining from your dashboard or the course player, in the browser." },
];
