import { createClient } from "@supabase/supabase-js";
import { computed, ref } from "vue";

const url = import.meta.env.VITE_SUPABASE_URL;
// Supabase now calls this the "publishable" key (sb_publishable_…); older projects call it "anon".
const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

// Accounts are optional: without Supabase settings the rest of the app works as before.
export const authConfigured = Boolean(url && anonKey);

// PKCE returns "?code=…" rather than tokens in the hash, which the app uses for routing.
export const supabase = authConfigured ? createClient(url, anonKey, { auth: { flowType: "pkce" } }) : null;

const user = ref(null);
const ready = ref(!authConfigured);
const callbackError = ref(null);

// Where providers send the user back: the app itself, without query or hash.
const appUrl = () => location.origin + location.pathname;

async function init() {
  const params = new URLSearchParams(location.search);
  const naverToken = params.get("naver_token");
  const error = params.get("auth_error") || params.get("error_description");
  const returning = naverToken || error || params.has("code");

  if (error) callbackError.value = error;
  if (naverToken) {
    // Naver sign-in: the server function exchanged Naver's code for a one-time Supabase token.
    const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: naverToken, type: "email" });
    if (otpError) callbackError.value = otpError.message;
  }

  // getSession also completes a Google/Kakao redirect (it exchanges "?code=…").
  const { data } = await supabase.auth.getSession();
  user.value = data.session?.user ?? null;
  ready.value = true;

  if (returning) {
    // Clean the URL and go back to the page that asked for sign-in, or to the Account tab.
    history.replaceState(null, "", appUrl() + (takeReturnTo() || "#account"));
    dispatchEvent(new HashChangeEvent("hashchange"));
  }
}

// A page that needs an account (History, writing a review) remembers itself here so
// sign-in, including a round trip through Google, Kakao or Naver, comes back to it.
const RETURN_KEY = "authReturnTo";
function takeReturnTo() {
  const hash = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return hash;
}
export function requireSignIn() {
  sessionStorage.setItem(RETURN_KEY, location.hash || "#");
  location.hash = "account";
}

if (supabase) {
  supabase.auth.onAuthStateChange((event, session) => {
    user.value = session?.user ?? null;
    // Email sign-in happens in the page; redirect sign-ins are handled by init.
    if (event === "SIGNED_IN" && ready.value) {
      const hash = takeReturnTo();
      if (hash) location.hash = hash;
    }
  });
  init();
}

// Google gives full_name, Kakao gives name; email sign-up stores first and last name.
const displayName = computed(() => {
  const m = user.value?.user_metadata ?? {};
  return m.full_name || [m.first_name, m.last_name].filter(Boolean).join(" ") || m.name || m.nickname || "";
});

async function signUp({ firstName, lastName, email, password }) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: appUrl(),
      data: { first_name: firstName, last_name: lastName, full_name: `${firstName} ${lastName}` },
    },
  });
  if (error) throw error;
  // No session means the project requires email confirmation first.
  return { needsConfirmation: !data.session };
}

async function signIn({ email, password }) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

async function signInWith(provider) {
  callbackError.value = null;
  if (provider === "naver") {
    location.href = "/api/auth/naver";
    return;
  }
  const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: appUrl() } });
  if (error) throw error;
}

async function signOut() {
  await supabase.auth.signOut();
}

export function useAuth() {
  return { user, ready, displayName, callbackError, signUp, signIn, signInWith, signOut };
}
