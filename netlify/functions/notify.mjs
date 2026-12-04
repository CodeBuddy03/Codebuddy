/*
  Netlify handler for /api/notify.
  The notification logic lives in lib/notify-core.cjs so Vercel can use the
  same code; this file only adapts Netlify's Request/Response format.
*/

import core from "../../lib/notify-core.cjs";

export default async function handler(request) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
    });
  }

  let payload;
  try {
    payload = await request.json();
  } catch (error) {
    payload = null;
  }

  const result = await core.processInquiry(payload);

  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

export const config = {
  path: "/api/notify"
};
