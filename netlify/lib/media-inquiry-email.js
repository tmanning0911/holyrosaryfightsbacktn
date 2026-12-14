/**
 * Plain note to the site owner when a journalist uses the media form.
 * Letter layout on purpose: one column, a name, a rule, the facts.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "../..");
const SITE = "https://norwalktakesaction.org";
const PETITION = "https://c.org/FbygvSCTF2";
const LOGO = `${SITE}/img/nta-logo.png`;
const DEFAULT_TO = "taylormanning33@gmail.com";
const DEFAULT_FROM = "Norwalk Takes Action <hello@norwalktakesaction.org>";

function loadEnv() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

function clean(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(value) {
  return clean(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPlainText(inquiry, { test = false } = {}) {
  const lines = [];
  if (test) {
    lines.push("This is a test. It did not come from a newsroom.", "");
  }
  lines.push(
    "A journalist used the form on norwalktakesaction.org.",
    "",
    `Name: ${clean(inquiry.name) || "Not given"}`,
    `Outlet: ${clean(inquiry.outlet) || "Not given"}`,
    `Email: ${clean(inquiry.email) || "Not given"}`,
    `Phone: ${clean(inquiry.phone) || "Not given"}`,
    `Deadline: ${clean(inquiry.deadline) || "Not given"}`,
    "",
    "What they need:",
    clean(inquiry.message) || "Not given",
    "",
    `Petition: ${PETITION}`,
    `Site: ${SITE}`,
    "",
    "Norwalk Takes Action",
    "Not the City. Not the school district. We do not take donations."
  );
  return lines.join("\n");
}

function buildHtml(inquiry, { test = false } = {}) {
  const row = (label, value) =>
    `<p style="margin:0 0 10px;font-size:16px;line-height:1.5;color:#0C1216;">${label}: ${escapeHtml(value) || "Not given"}</p>`;
  const testNote = test
    ? `<p style="margin:0 0 18px;font-size:16px;line-height:1.5;color:#0C1216;">This is a test. It did not come from a newsroom.</p>`
    : "";
  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background:#ffffff;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">
    <tr>
      <td style="padding:32px 20px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">
          <tr>
            <td style="padding:0 0 14px;">
              <a href="${SITE}" style="text-decoration:none;">
                <img src="${LOGO}" width="96" height="96" alt="Norwalk Takes Action" style="display:block;width:96px;height:auto;border:0;" />
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:20px;line-height:1.3;color:#0A2A38;">
              Norwalk Takes Action
            </td>
          </tr>
          <tr>
            <td style="border-top:2px solid #C73512;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:22px 0 0;font-family:Georgia,'Times New Roman',serif;">
              ${testNote}
              <p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#0C1216;">A journalist used the form on norwalktakesaction.org.</p>
              ${row("Name", inquiry.name)}
              ${row("Outlet", inquiry.outlet)}
              ${row("Email", inquiry.email)}
              ${row("Phone", inquiry.phone)}
              ${row("Deadline", inquiry.deadline)}
              <p style="margin:16px 0 6px;font-size:16px;line-height:1.5;color:#0C1216;">What they need:</p>
              <p style="margin:0 0 18px;font-size:16px;line-height:1.5;color:#0C1216;">${escapeHtml(inquiry.message) || "Not given"}</p>
              <p style="margin:0 0 8px;font-size:16px;line-height:1.5;color:#0C1216;"><a href="${PETITION}" style="color:#0A2A38;">The petition</a></p>
              <p style="margin:0 0 22px;font-size:16px;line-height:1.5;color:#0C1216;"><a href="${SITE}" style="color:#0A2A38;">norwalktakesaction.org</a></p>
              <p style="margin:0;font-size:15px;line-height:1.5;color:#3D4A52;">Norwalk Takes Action<br>Not the City. Not the school district. We do not take donations.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendMediaInquiryEmail({ inquiry, to, test = false }) {
  loadEnv();
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    const err = new Error("resend_not_configured");
    err.code = "resend_not_configured";
    throw err;
  }

  const recipient = String(to || process.env.MEDIA_INQUIRY_TO || DEFAULT_TO)
    .trim()
    .toLowerCase();
  const from = process.env.NTA_FROM || DEFAULT_FROM;
  const replyTo = clean(inquiry.email) || undefined;
  const subject = test
    ? "[Test] Media inquiry"
    : `Media inquiry from ${clean(inquiry.name) || "a journalist"}`;

  const payload = {
    from,
    to: [recipient],
    subject,
    html: buildHtml(inquiry, { test }),
    text: buildPlainText(inquiry, { test }),
  };
  if (replyTo && replyTo.includes("@")) payload.reply_to = replyTo;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "NorwalkTakesAction/1.0",
    },
    body: JSON.stringify(payload),
  });

  const bodyText = await res.text();
  let body;
  try {
    body = JSON.parse(bodyText);
  } catch (_) {
    body = { raw: bodyText };
  }
  if (!res.ok) {
    const err = new Error(body.message || "resend_send_failed");
    err.code = "resend_send_failed";
    err.status = res.status;
    err.detail = body;
    throw err;
  }
  return { id: body.id, to: recipient, subject };
}

module.exports = {
  DEFAULT_TO,
  buildHtml,
  buildPlainText,
  sendMediaInquiryEmail,
};
