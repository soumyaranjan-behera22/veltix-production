import { Router, type IRouter, type Request } from "express";
import { Resend } from "resend";
import { logger } from "../lib/logger";


const router: IRouter = Router();

const FROM = "Veltix Agency<team@veltix.in>"; // change to a verified domain sender in production
// const FROM = "Veltix Agency<veltixagency@gmail.com>"; // change to a verified domain sender in production
const ADMIN = "veltixagency@gmail.com";
const resend = new Resend(process.env.RESEND_API_KEY);



interface ContactPayload {
  name: string;
  email: string;
  project: string;
  budget: string;
  message: string;
  // Only sent for product demos (Tap Thali, Repeat customers)
  business: string;
  tables: string;
}

// Longest text we accept in each field.
const MAX: Record<keyof ContactPayload, number> = {
  name: 80,
  email: 200,
  project: 80,
  budget: 80,
  message: 5000,
  business: 120,
  tables: 40,
};

// Turns whatever arrived into clean text: always a string, trimmed, and on one
// line except for the message.
function clean(body: unknown): ContactPayload {
  const src = (body ?? {}) as Record<string, unknown>;
  const text = (key: keyof ContactPayload) => {
    const value = src[key];
    if (typeof value !== "string") return "";
    return (key === "message" ? value : value.replace(/\s+/g, " ")).trim();
  };
  return {
    name: text("name"),
    email: text("email"),
    project: text("project"),
    budget: text("budget"),
    message: text("message"),
    business: text("business"),
    tables: text("tables"),
  };
}

function validate(p: ContactPayload): string | null {
  const emailRe = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
  if (!p.name) return "Name is required.";
  if (!emailRe.test(p.email)) return "Valid email required.";
  if (!p.project) return "Project type is required.";
  if (!p.budget) return "Budget is required.";
  if (!p.message) return "Message is required.";
  if (p.message.length < 20) return "Message must be at least 20 characters.";
  for (const key of Object.keys(MAX) as (keyof ContactPayload)[]) {
    if (p[key].length > MAX[key]) return `That ${key} is too long.`;
  }
  // Our confirmation email greets people by name, so a link here is spam.
  if (/https?:|www\.|\/\//i.test(p.name)) return "Please enter your name without a link.";
  return null;
}

// Makes visitor text safe to place inside an HTML email.
function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ---------------------------------------------------------------------------
// Limits, kept in memory. They reset when the server restarts, which is fine
// for a contact form.
// ---------------------------------------------------------------------------
const MINUTE = 60 * 1000;

function limiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string): boolean => {
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [k, times] of hits) {
        if (now - (times[times.length - 1] ?? 0) > windowMs) hits.delete(k);
      }
    }
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) return false;
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}

const visitorAllowed = limiter(8, 10 * MINUTE); // briefs from one visitor
const replyToAllowed = limiter(1, 24 * 60 * MINUTE); // confirmations to one address
const repliesAllowed = limiter(30, 60 * MINUTE); // confirmations in total

// Render and Railway put the visitor's own address first in this header.
function visitorIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim();
  return first || req.ip || "unknown";
}

function productRowsHtml(p: ContactPayload): string {
  return [
    ["Cafe", p.business],
    ["Tables", p.tables],
  ]
    .filter(([, value]) => value)
    .map(
      ([label, value]) => `
      <tr style="background:#0d0d0d;">
        <td style="padding:14px 20px;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;width:140px;border-right:1px solid #1e1e1e;">${label}</td>
        <td style="padding:14px 20px;color:#f9fafb;font-size:15px;">${value}</td>
      </tr>`,
    )
    .join("");
}

function adminHtml(p: ContactPayload, submittedAt: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#080808;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#080808;padding:40px 20px;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#111;border-radius:16px;overflow:hidden;border:1px solid #1a1a1a;">

  <!-- Header -->
  <tr><td style="background:linear-gradient(135deg,#0a1628 0%,#0d1f3c 50%,#111827 100%);padding:36px 40px;border-bottom:1px solid #1e3a5f;">
    <table width="100%" cellpadding="0" cellspacing="0"><tr>
      <td>
         <img
      src="https://www.veltix.in/veltix-main-logo.png"
    alt="Veltix Agency"
    width="120"
    style="display:block;width:120px;height:auto;border:0;"
  />

  <div style="margin-top:8px;font-size:11px;color:#6b7280;letter-spacing:3px;text-transform:uppercase;">
    New Project Inquiry
  </div>
      </td>
      <td align="right">
        <span style="background:#4F8CFF;color:#000;font-size:10px;font-weight:800;padding:7px 16px;border-radius:20px;letter-spacing:1px;text-transform:uppercase;">Inbound Lead 🚀</span>
      </td>
    </tr></table>
  </td></tr>

  <!-- Body -->
  <tr><td style="padding:36px 40px;">
    <p style="margin:0 0 8px;color:#9ca3af;font-size:13px;">A new project inquiry was submitted via the VELTIX website contact form.</p>
    <p style="margin:0 0 28px;color:#4b5563;font-size:12px;">Submitted: ${submittedAt}</p>

    <!-- Details table -->
    <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;overflow:hidden;border:1px solid #222;">
      <tr style="background:#0d0d0d;">
        <td style="padding:14px 20px;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;width:140px;border-right:1px solid #1e1e1e;">Name</td>
        <td style="padding:14px 20px;color:#f9fafb;font-size:15px;">${p.name}</td>
      </tr>
      <tr style="background:#111;">
        <td style="padding:14px 20px;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;width:140px;border-right:1px solid #1e1e1e;">Email</td>
        <td style="padding:14px 20px;font-size:15px;"><a href="mailto:${p.email}" style="color:#4F8CFF;text-decoration:none;">${p.email}</a></td>
      </tr>
      <tr style="background:#0d0d0d;">
        <td style="padding:14px 20px;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;width:140px;border-right:1px solid #1e1e1e;">Project Type</td>
        <td style="padding:14px 20px;color:#f9fafb;font-size:15px;">${p.project}</td>
      </tr>
      <tr style="background:#111;">
        <td style="padding:14px 20px;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;width:140px;border-right:1px solid #1e1e1e;">Budget</td>
        <td style="padding:14px 20px;color:#f9fafb;font-size:15px;">${p.budget}</td>
      </tr>
      ${productRowsHtml(p)}
      <tr style="background:#0d0d0d;">
        <td style="padding:14px 20px;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;width:140px;border-right:1px solid #1e1e1e;vertical-align:top;">Message</td>
        <td style="padding:14px 20px;color:#f9fafb;font-size:15px;line-height:1.7;">${p.message.replace(/\n/g, "<br />")}</td>
      </tr>
    </table>

    <div style="margin-top:32px;text-align:center;">
      <a href="mailto:${p.email}" style="display:inline-block;background:#4F8CFF;color:#fff;font-size:14px;font-weight:600;padding:14px 36px;border-radius:8px;text-decoration:none;">Reply to ${p.name} →</a>
    </div>
  </td></tr>

  <tr><td style="padding:20px 40px;border-top:1px solid #1a1a1a;text-align:center;">
    <p style="margin:0;color:#374151;font-size:12px;">Automated notification · VELTIX Contact Form</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

function autoReplyHtml(p: ContactPayload): string {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#080808;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#080808;padding:40px 20px;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#111;border-radius:16px;overflow:hidden;border:1px solid #1a1a1a;">

  <!-- Header -->
 <!-- Header -->
<tr>
  <td style="background:linear-gradient(135deg,#0a1628 0%,#0d1f3c 50%,#111827 100%);padding:48px 40px;text-align:center;border-bottom:1px solid #1e3a5f;">

    <img
      src="https://www.veltix.in/veltix-main-logo.png"
      alt="Veltix Agency"
      width="64"
      style="display:block;width:64px;height:auto;margin:0 auto 20px;border:0;outline:none;text-decoration:none;"
    />

    <div style="font-size:28px;font-weight:900;color:#fff;letter-spacing:-1px;">
      VELTIX
    </div>

    <div style="margin-top:6px;color:#4F8CFF;font-size:12px;letter-spacing:3px;text-transform:uppercase;">
      We Build Websites That Win.
    </div>

  </td>
</tr>

  <!-- Body -->
  <tr><td style="padding:48px 40px;">
    <h2 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#fff;">Hi ${p.name},</h2>
    <p style="margin:0 0 16px;color:#d1d5db;font-size:16px;line-height:1.7;">Thank you for contacting <strong style="color:#4F8CFF;">VELTIX</strong>.</p>
    <p style="margin:0 0 16px;color:#d1d5db;font-size:16px;line-height:1.7;">We've successfully received your project inquiry.</p>
    <p style="margin:0 0 28px;color:#d1d5db;font-size:16px;line-height:1.7;">Our team will carefully review your requirements. We'll contact you within the next <strong style="color:#4F8CFF;">24 hours</strong> to discuss:</p>

    <!-- Bullet list -->
    <table cellpadding="0" cellspacing="0" style="margin:0 0 36px;">
      <tr><td style="padding:7px 0;color:#9ca3af;font-size:15px;"><span style="color:#4F8CFF;font-weight:700;margin-right:10px;">•</span>Project scope</td></tr>
      <tr><td style="padding:7px 0;color:#9ca3af;font-size:15px;"><span style="color:#4F8CFF;font-weight:700;margin-right:10px;">•</span>Timeline</td></tr>
      <tr><td style="padding:7px 0;color:#9ca3af;font-size:15px;"><span style="color:#4F8CFF;font-weight:700;margin-right:10px;">•</span>Pricing</td></tr>
      <tr><td style="padding:7px 0;color:#9ca3af;font-size:15px;"><span style="color:#4F8CFF;font-weight:700;margin-right:10px;">•</span>Next steps</td></tr>
    </table>

    <!-- Form summary card -->
    <div style="background:#0d1f3c;border:1px solid #1e3a5f;border-radius:12px;padding:24px 28px;margin-bottom:36px;">
      <div style="font-size:11px;color:#6b7280;letter-spacing:2px;text-transform:uppercase;margin-bottom:16px;">Your Submission Summary</div>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:8px;overflow:hidden;border:1px solid #1e3a5f;">
        <tr style="background:#0a1628;">
          <td style="padding:12px 16px;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;width:130px;border-right:1px solid #1e3a5f;">Project Type</td>
          <td style="padding:12px 16px;color:#f9fafb;font-size:14px;">${p.project}</td>
        </tr>
        <tr style="background:#0d1f3c;">
          <td style="padding:12px 16px;color:#6b7280;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;width:130px;border-right:1px solid #1e3a5f;">Budget</td>
          <td style="padding:12px 16px;color:#f9fafb;font-size:14px;">${p.budget}</td>
        </tr>
      </table>
    </div>

    <!-- Sign-off -->
    <p style="margin:0 0 4px;color:#d1d5db;font-size:15px;">Regards,</p>
    <p style="margin:0 0 4px;color:#fff;font-size:17px;font-weight:700;">Team VELTIX</p>
    <p style="margin:0;color:#4F8CFF;font-size:13px;letter-spacing:1px;font-style:italic;">We Build Websites That Win.</p>
  </td></tr>

  <tr><td style="padding:0 40px;"><hr style="border:none;border-top:1px solid #1a1a1a;margin:0;"></td></tr>
  <tr><td style="padding:24px 40px;text-align:center;">
    <p style="margin:0 0 4px;color:#f9fafb;font-size:14px;font-weight:700;letter-spacing:-0.3px;">VELTIX</p>
    <p style="margin:0 0 16px;color:#4F8CFF;font-size:11px;letter-spacing:2px;text-transform:uppercase;">We Build Websites That Win.</p>
    <p style="margin:0;color:#374151;font-size:12px;line-height:1.6;">You received this because you submitted the contact form on the VELTIX website.<br>&copy; ${year} VELTIX. All rights reserved.</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}

router.post("/contact", async (req, res): Promise<void> => {
  const payload = clean(req.body);
  const validationErr = validate(payload);
  if (validationErr) {
    res.status(400).json({ success: false, error: validationErr });
    return;
  }

  if (!visitorAllowed(visitorIp(req))) {
    res.status(429).json({
      success: false,
      error: "Too many messages from this connection. Please wait 10 minutes.",
    });
    return;
  }

  const submittedAt = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "short",
  });

  // Everything placed in the emails below goes through esc() first.
  const safe = Object.fromEntries(
    Object.entries(payload).map(([key, value]) => [key, esc(value)]),
  ) as unknown as ContactPayload;

  // 1. The lead itself. The visitor sees "Sent" only if this email went out.
  // Resend returns failures as `error` instead of throwing, so check both.
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: ADMIN,
      replyTo: payload.email,
      subject: `🚀 New VELTIX inquiry: ${payload.project}`,
      html: adminHtml(safe, submittedAt),
    });
    if (error) throw error;
  } catch (err) {
    logger.error({ err }, "Lead email failed");
    res.status(502).json({
      success: false,
      error: "We couldn't send your message.",
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: "Request received successfully.",
  });

  // 2. The confirmation to the visitor. The lead is already safe, so a problem
  // here is only logged.
  if (!replyToAllowed(payload.email.toLowerCase()) || !repliesAllowed("all")) {
    logger.info("Confirmation email skipped: limit reached");
    return;
  }
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: payload.email,
      replyTo: ADMIN,
      subject: "✨ Thanks for contacting VELTIX",
      html: autoReplyHtml(safe),
    });
    if (error) throw error;
  } catch (err) {
    logger.error({ err }, "Confirmation email failed");
  }
});

export default router;
