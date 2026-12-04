/*
  Inquiry notification core, shared by the Netlify and Vercel handlers.

  Sends each website inquiry to the owner's Telegram chat. The bot token stays
  on the server; visitors only ever call the site's own /api/notify endpoint.

  Configuration (environment variables, optional):
    TELEGRAM_BOT_TOKEN   rotate the bot without touching code
    TELEGRAM_CHAT_ID     where the alert is delivered
*/

const TELEGRAM_BOT_TOKEN =
  process.env.TELEGRAM_BOT_TOKEN || "9065522068:AAES_i9JE_ibxivUKCpv5uM1REjWsGtdtFY";
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || "8506723653";

const MAX_FIELD = 900;
const TIMEOUT_MS = 8000;

function clean(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_FIELD);
}

function cleanMultiline(value) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, MAX_FIELD);
}

function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function withTimeout(fn) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fn(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

function normalize(payload) {
  return {
    name: clean(payload.name),
    email: clean(payload.email),
    company: clean(payload.company),
    service: clean(payload.service),
    budget: clean(payload.budget),
    timeline: clean(payload.timeline),
    form: clean(payload.form || payload["form-name"]),
    message: cleanMultiline(payload.message)
  };
}

/*
  The form posts standard urlencoded data; JSON is accepted too.
*/
function parseBody(payload) {
  if (typeof payload !== "string") return payload;
  const text = payload.trim();
  if (!text) return null;

  if (text.startsWith("{")) {
    try {
      return JSON.parse(text);
    } catch (error) {
      return null;
    }
  }

  const data = {};
  for (const [key, value] of new URLSearchParams(text)) data[key] = value;
  return data;
}

function buildMessages(inquiry) {
  const rows = [
    ["Name", inquiry.name],
    ["Email", inquiry.email],
    ["Company", inquiry.company],
    ["Service", inquiry.service],
    ["Budget", inquiry.budget],
    ["Timeline", inquiry.timeline]
  ].filter((row) => row[1]);

  const text = [
    "New Client Inquiry",
    "",
    ...rows.map(([label, value]) => label + ": " + value),
    "",
    "Message: " + (inquiry.message || "N/A")
  ].join("\n");

  const html = [
    "⚠️ <b>New Client Inquiry</b>",
    "",
    ...rows.map(([label, value]) => "<b>" + label + ":</b> " + escapeHtml(value)),
    "",
    "<b>Message:</b> " + escapeHtml(inquiry.message || "N/A")
  ].join("\n");

  return { text, html };
}

async function sendTelegram(messages) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return false;
  try {
    const response = await withTimeout((signal) =>
      fetch("https://api.telegram.org/bot" + TELEGRAM_BOT_TOKEN + "/sendMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: messages.html,
          parse_mode: "HTML",
          disable_web_page_preview: true
        }),
        signal
      })
    );
    if (!response.ok) {
      console.error("telegram notification rejected:", response.status);
    }
    return response.ok;
  } catch (error) {
    console.error("telegram notification failed:", error.message);
    return false;
  }
}

/*
  Accepts the raw form payload and returns { status, body }.
  A honeypot hit answers success but sends nothing, so bots get no feedback.
*/
async function processInquiry(rawPayload) {
  const payload = parseBody(rawPayload);

  if (!payload || typeof payload !== "object") {
    return { status: 400, body: { ok: false, error: "Invalid payload" } };
  }

  if (clean(payload["bot-field"])) {
    return { status: 200, body: { ok: true } };
  }

  const inquiry = normalize(payload);
  if (!inquiry.email || !isEmail(inquiry.email) || !inquiry.message) {
    return { status: 400, body: { ok: false, error: "Missing email or message" } };
  }

  const telegram = await sendTelegram(buildMessages(inquiry));

  return {
    status: telegram ? 200 : 502,
    body: { ok: telegram, telegram: telegram }
  };
}

module.exports = {
  processInquiry,
  buildMessages,
  normalize,
  sendTelegram
};
