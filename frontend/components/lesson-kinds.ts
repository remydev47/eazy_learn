import { FileText, Link2, PlayCircle, StickyNote } from "lucide-react";
import type { OutlineItemKind } from "@/lib/courses";

/** The label and icon for each kind of lesson, in the course outline and the player. */
export const LESSON_KINDS: Record<OutlineItemKind, { label: string; Icon: typeof FileText }> = {
  video: { label: "Video", Icon: PlayCircle },
  document: { label: "File", Icon: FileText },
  page: { label: "Reading", Icon: StickyNote },
  link: { label: "Link", Icon: Link2 },
};
