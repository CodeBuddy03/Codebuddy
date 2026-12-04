/*
  Vercel handler for /api/notify.
  Shares the notification logic in lib/notify-core.cjs with the Netlify
  function, so either platform works from the same repository.
*/

const core = require("../lib/notify-core.cjs");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  // Vercel may hand over a parsed object or the raw body string.
  const result = await core.processInquiry(req.body);

  res.setHeader("Cache-Control", "no-store");
  res.status(result.status).json(result.body);
};
