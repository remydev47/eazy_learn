import { NextRequest, NextResponse } from "next/server";
import { sendContactEmail } from "@/lib/email";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { verifyTurnstile, turnstileFailure } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[^\s@<>()",;]+$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  const limit = await rateLimit("contact-ip", ip, 5, 60 * 60);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many messages. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  try {
    const body = await req.json();
    const name = str(body?.name, 100);
    const email = str(body?.email, 254);
    const topic = str(body?.topic, 100);
    const message = str(body?.message, 5000);
    if (!name || !email || !message) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    // A plain address only: it becomes the Reply-To header, and nodemailer 11 rejects
    // anything that isn't exactly one address.
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    const captcha = await verifyTurnstile(body?.turnstileToken, ip, "contact");
    if (!captcha.ok) {
      const { status, error } = turnstileFailure(captcha.reason);
      return NextResponse.json({ error }, { status });
    }
    await sendContactEmail({ name, email, topic, message });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[contact]", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
