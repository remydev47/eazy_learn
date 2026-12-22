import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { DEFAULT_SHARE_IMAGE } from "@/lib/seo";

// The share picture for every page without its own (course pages use the course
// image), served at /opengraph-image and generated once at build time. Next links it
// only from the root segment, so pageMetadata() names it for the other pages.

export const alt = DEFAULT_SHARE_IMAGE.alt;
export const size = { width: DEFAULT_SHARE_IMAGE.width, height: DEFAULT_SHARE_IMAGE.height };
export const contentType = "image/png";

const LEVELS = ["Beginner", "Intermediate", "Advanced"];

export default function OpengraphImage() {
  const brand = BRAND.colors.primary;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          // The brand colour at 10% opacity (#rrggbb + alpha) for the tint.
          background: `linear-gradient(135deg, #ffffff 0%, #ffffff 55%, ${brand}1a 100%)`,
          color: "#0f172a",
        }}
      >
        {/* The bundled font (Geist) has only a regular weight, so sizes carry the hierarchy. */}
        <div style={{ display: "flex", fontSize: 56 }}>
          <span>{BRAND.wordmark[0]}</span>
          <span style={{ color: brand, marginLeft: -2 }}>{BRAND.wordmark[1]}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 76, lineHeight: 1.1, letterSpacing: -1 }}>
            Online tech courses
          </div>
          <div style={{ display: "flex", fontSize: 76, lineHeight: 1.1, letterSpacing: -1 }}>
            <span>from&nbsp;</span>
            <span style={{ color: brand }}>beginner</span>
            <span>&nbsp;to advanced</span>
          </div>
          <div style={{ display: "flex", gap: 16, marginTop: 40 }}>
            {LEVELS.map((level) => (
              <div
                key={level}
                style={{
                  display: "flex",
                  fontSize: 28,
                  padding: "10px 24px",
                  borderRadius: 999,
                  border: `2px solid ${brand}`,
                  color: brand,
                }}
              >
                {level}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "#475569" }}>
          <span>Live classes in your browser · Pay with M-Pesa or card</span>
          <span>{BRAND.domain}</span>
        </div>
      </div>
    ),
    size,
  );
}
