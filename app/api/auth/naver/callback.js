// GET /api/auth/naver/callback — Naver sends the user back here after they agree.
// Reads their Naver profile, finds or creates the matching Supabase user, and hands the app a
// one-time token it exchanges for a normal Supabase session (supabase.auth.verifyOtp).
import { createClient } from "@supabase/supabase-js";
import { appOrigin } from "./_shared.js";

export default async function handler(req, res) {
  const origin = appOrigin(req);
  const fail = (message) => res.redirect(302, `${origin}/?auth_error=${encodeURIComponent(message)}`);
  res.setHeader("Set-Cookie", "naver_state=; Path=/api/auth/naver; HttpOnly; Secure; SameSite=Lax; Max-Age=0");

  const { code, state, error_description: denied } = req.query;
  if (denied) return fail("Naver sign-in was cancelled.");
  if (!code || !state || state !== req.cookies?.naver_state) return fail("Naver sign-in expired. Please try again.");

  try {
    const tokenUrl = new URL("https://nid.naver.com/oauth2.0/token");
    tokenUrl.search = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: process.env.NAVER_CLIENT_ID,
      client_secret: process.env.NAVER_CLIENT_SECRET,
      code,
      state,
    });
    const token = await (await fetch(tokenUrl)).json();
    if (!token.access_token) throw new Error(token.error_description || "No access token from Naver");

    const me = await (
      await fetch("https://openapi.naver.com/v1/nid/me", { headers: { Authorization: `Bearer ${token.access_token}` } })
    ).json();
    const profile = me.response;
    if (!profile?.email) return fail("Naver did not share your email address. Allow email access and try again.");

    const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const metadata = { full_name: profile.name || profile.nickname, naver_id: profile.id, provider: "naver" };

    // Naver only returns verified emails, so the account is created already confirmed.
    // If the email already has an account (password, Google, Kakao), this signs into that one.
    const { error: createError } = await supabase.auth.admin.createUser({
      email: profile.email,
      email_confirm: true,
      user_metadata: metadata,
    });
    if (createError && createError.code !== "email_exists") throw createError;

    const { data, error } = await supabase.auth.admin.generateLink({ type: "magiclink", email: profile.email });
    if (error) throw error;

    res.redirect(302, `${origin}/?naver_token=${encodeURIComponent(data.properties.hashed_token)}`);
  } catch (err) {
    console.error("Naver sign-in failed", err);
    fail("Naver sign-in failed. Please try again.");
  }
}
