// GET /api/auth/naver — starts Naver sign-in (Supabase has no built-in Naver provider).
import { randomBytes } from "node:crypto";
import { appOrigin } from "./_shared.js";

export default function handler(req, res) {
  const clientId = process.env.NAVER_CLIENT_ID;
  if (!clientId) {
    res.redirect(302, `${appOrigin(req)}/?auth_error=${encodeURIComponent("Naver sign-in is not configured.")}`);
    return;
  }
  // The state ties Naver's answer to this browser and blocks forged callbacks.
  const state = randomBytes(16).toString("hex");
  res.setHeader("Set-Cookie", `naver_state=${state}; Path=/api/auth/naver; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);

  const url = new URL("https://nid.naver.com/oauth2.0/authorize");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: `${appOrigin(req)}/api/auth/naver/callback`,
    state,
  });
  res.redirect(302, url.toString());
}
