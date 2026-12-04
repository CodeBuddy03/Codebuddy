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

  let payload = req.body;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch (error) {
      payload = null;
    }
  }

  const result = await core.processInquiry(payload);

  res.setHeader("Cache-Control", "no-store");
  res.status(result.status).json(result.body);
};
