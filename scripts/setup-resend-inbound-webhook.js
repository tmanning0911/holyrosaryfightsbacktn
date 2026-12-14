#!/usr/bin/env node
/**
 * Create (or recreate) the Resend inbound webhook for this site.
 *
 * Usage:
 *   node scripts/setup-resend-inbound-webhook.js [webhook-url]
 *
 * Requires RESEND_API_KEY in .env or environment.
 * Prints signing_secret — add it to Netlify as RESEND_WEBHOOK_SECRET.
 */
const fs = require("fs");
const path = require("path");

function loadDotEnv() {
  const file = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

async function main() {
  loadDotEnv();

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("Missing RESEND_API_KEY. Add it to .env or your shell.");
    process.exit(1);
  }

  const endpoint =
    process.argv[2] ||
    process.env.INBOUND_WEBHOOK_URL ||
    "https://holyrosaryfightsbacktn.com/api/resend-inbound";

  const res = await fetch("https://api.resend.com/webhooks", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "rams-inbound-setup/1.0",
    },
    body: JSON.stringify({
      endpoint,
      events: ["email.received"],
    }),
  });

  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch (_) {
    body = { raw: text };
  }

  if (!res.ok) {
    console.error("Webhook create failed:", res.status, body);
    process.exit(1);
  }

  console.log("Webhook created.");
  console.log("  id:", body.id);
  console.log("  endpoint:", endpoint);
  console.log("");
  console.log("Add to Netlify environment variables:");
  console.log(`  RESEND_WEBHOOK_SECRET=${body.signing_secret}`);
  console.log("  INBOUND_FORWARD_TO=taylormanning33@gmail.com");
  console.log("");
  console.log(
    "Also enable Receiving on holyrosaryfightsbacktn.com in Resend and add the MX record Resend shows."
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
