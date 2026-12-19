<script setup>
import { onMounted, onUnmounted, reactive, ref } from "vue";
import { authConfigured, useAuth } from "../auth.js";
import { setLocale } from "../i18n.js";
import { useI18n } from "vue-i18n";

defineProps({ data: Object, error: String });
defineEmits(["retry"]);

const { user, ready, displayName, callbackError, signUp, signIn, signInWith, signOut } = useAuth();
const { t, locale } = useI18n();

const MODES = [
  { id: "signin", key: "account.signIn" },
  { id: "signup", key: "account.createAccount" },
];
const PROVIDERS = [
  { id: "naver", key: "account.continueNaver" },
  { id: "kakao", key: "account.continueKakao" },
  { id: "google", key: "account.continueGoogle" },
];

const mode = ref("signin");
const form = reactive({ firstName: "", lastName: "", email: "", password: "" });
const busy = ref(false);
const message = ref(null); // { kind: "error" | "info", text }
const localeOpen = ref(false);
const localePicker = ref(null);

function chooseLocale(nextLocale) {
  setLocale(nextLocale);
  localeOpen.value = false;
}

function closeLocaleOnOutsidePointer(event) {
  if (!localePicker.value?.contains(event.target)) localeOpen.value = false;
}

onMounted(() => document.addEventListener("pointerdown", closeLocaleOnOutsidePointer));
onUnmounted(() => document.removeEventListener("pointerdown", closeLocaleOnOutsidePointer));

function setMode(id) {
  mode.value = id;
  message.value = null;
}

async function submit() {
  busy.value = true;
  message.value = null;
  try {
    if (mode.value === "signup") {
      const { needsConfirmation } = await signUp(form);
      if (needsConfirmation) {
        message.value = { kind: "info", text: t("account.confirmationSent", { email: form.email }) };
      }
    } else {
      await signIn(form);
    }
    form.password = "";
  } catch (err) {
    message.value = { kind: "error", text: err.message };
  } finally {
    busy.value = false;
  }
}

async function social(provider) {
  message.value = null;
  try {
    await signInWith(provider);
  } catch (err) {
    message.value = { kind: "error", text: err.message };
  }
}
</script>

<template>
  <div class="page">
    <header class="header">
      <h1 class="title caps">{{ t("account.title") }}</h1>
      <div ref="localePicker" class="locale-picker">
        <span class="sr-only">{{ t("language.label") }}</span>
        <button
          type="button"
          class="locale-picker__button"
          :aria-label="t('language.label')"
          aria-haspopup="listbox"
          :aria-expanded="localeOpen"
          @click="localeOpen = !localeOpen"
          @keydown.esc="localeOpen = false"
        >
          <span>{{ locale === "ko" ? t("language.korean") : t("language.english") }}</span>
          <svg class="locale-picker__chevron" :class="{ 'is-open': localeOpen }" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <div v-if="localeOpen" class="locale-picker__menu" role="listbox" :aria-label="t('language.label')">
          <button
            type="button"
            class="locale-picker__option"
            :class="{ 'is-selected': locale === 'ko' }"
            role="option"
            :aria-selected="locale === 'ko'"
            @click="chooseLocale('ko')"
          >
            {{ t("language.korean") }}
          </button>
          <button
            type="button"
            class="locale-picker__option"
            :class="{ 'is-selected': locale === 'en' }"
            role="option"
            :aria-selected="locale === 'en'"
            @click="chooseLocale('en')"
          >
            {{ t("language.english") }}
          </button>
        </div>
      </div>
    </header>

    <section v-if="!authConfigured" class="panel">
      <p class="copy">{{ t("account.unavailable") }}</p>
    </section>

    <p v-else-if="!ready" class="panel copy">{{ t("common.loading") }}</p>

    <section v-else-if="user" class="panel">
      <p class="eyebrow label">{{ t("account.signedIn") }}</p>
      <h2 class="name caps">{{ displayName || user.email }}</h2>
      <p v-if="user.email" class="label">{{ user.email }}</p>
      <button class="btn signout" type="button" @click="signOut">{{ t("account.signOut") }}</button>
    </section>

    <section v-else class="panel">
      <nav class="tabs" role="tablist" :aria-label="t('account.title')">
        <button
          v-for="m in MODES"
          :key="m.id"
          type="button"
          role="tab"
          class="tabs__tab caps"
          :class="{ 'is-active': mode === m.id }"
          :aria-selected="mode === m.id"
          @click="setMode(m.id)"
        >
          {{ t(m.key) }}
        </button>
      </nav>

      <div class="social">
        <button
          v-for="p in PROVIDERS"
          :key="p.id"
          type="button"
          class="social__btn"
          :class="`social__btn--${p.id}`"
          @click="social(p.id)"
        >
          <svg v-if="p.id === 'naver'" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M14.6 12.5 9.1 4.5H4.5v15h4.9v-8l5.5 8h4.6v-15h-4.9z" />
          </svg>
          <svg v-else-if="p.id === 'kakao'" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 6l-1 3.7c-.1.3.3.6.6.4l4.4-2.9h.8c5 0 9-3.1 9-7s-4-7-9-7z" />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" />
            <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" />
            <path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14z" />
            <path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z" />
          </svg>
          {{ t(p.key) }}
        </button>
      </div>

      <p class="divider label"><span>{{ t("account.orWithEmail") }}</span></p>

      <form class="form" @submit.prevent="submit">
        <div v-if="mode === 'signup'" class="form__row">
          <label class="field">
            <span class="field__label label">{{ t("account.firstName") }}</span>
            <input v-model.trim="form.firstName" required autocomplete="given-name" />
          </label>
          <label class="field">
            <span class="field__label label">{{ t("account.lastName") }}</span>
            <input v-model.trim="form.lastName" required autocomplete="family-name" />
          </label>
        </div>
        <label class="field">
          <span class="field__label label">{{ t("account.email") }}</span>
          <input v-model.trim="form.email" type="email" required autocomplete="email" />
        </label>
        <label class="field">
          <span class="field__label label">{{ t("account.password") }}</span>
          <input
            v-model="form.password"
            type="password"
            required
            :minlength="mode === 'signup' ? 8 : undefined"
            :autocomplete="mode === 'signup' ? 'new-password' : 'current-password'"
          />
          <span v-if="mode === 'signup'" class="field__hint label">{{ t("account.passwordHint") }}</span>
        </label>

        <p v-if="message || callbackError" class="message" :class="`message--${message?.kind ?? 'error'}`" role="alert">
          {{ message?.text ?? callbackError }}
        </p>

        <button class="btn btn--accent submit" type="submit" :disabled="busy">
          {{ busy ? t("account.pleaseWait") : t(mode === "signup" ? "account.createAccount" : "account.signIn") }}
        </button>
      </form>
    </section>
  </div>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
  padding: calc(env(safe-area-inset-top) + 32px) 24px 40px;
}
.title {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.18em;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}
.locale-picker {
  position: relative;
  z-index: 4;
}
.locale-picker__button {
  display: flex;
  min-width: 96px;
  height: 36px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 12px 8px 12px;
  border: var(--rule);
  border-radius: var(--radius);
  background: var(--color-bg);
  color: var(--color-text);
  font: inherit;
  font-size: 12px;
  transition: border-color var(--duration) var(--ease), background-color var(--duration) var(--ease);
}
.locale-picker__button:hover,
.locale-picker__button:focus-visible,
.locale-picker__button[aria-expanded="true"] {
  border-color: var(--color-text);
}
.locale-picker__chevron {
  width: 14px;
  flex: 0 0 14px;
  margin-left: 4px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform var(--duration) var(--ease);
}
.locale-picker__chevron.is-open {
  transform: rotate(180deg);
}
.locale-picker__menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: 112px;
  overflow: hidden;
  padding: 4px;
  border: var(--rule);
  border-radius: var(--radius);
  background: var(--color-surface);
  box-shadow: 0 8px 24px rgb(42 33 28 / 0.12);
}
.locale-picker__option {
  display: block;
  width: 100%;
  min-height: 40px;
  padding: 8px 10px;
  border: 0;
  border-radius: 1px;
  background: transparent;
  color: var(--color-text);
  text-align: left;
  font-size: 12px;
}
.locale-picker__option:hover,
.locale-picker__option:focus-visible {
  background: var(--color-bg);
}
.locale-picker__option.is-selected {
  color: var(--color-accent);
  font-weight: var(--weight-medium);
}
.panel {
  margin-top: 56px;
}
.copy {
  color: var(--color-text-muted);
  font-size: 15px;
}
.eyebrow {
  margin: 0 0 12px;
  text-transform: uppercase;
}
.name {
  margin: 0 0 4px;
  font-size: clamp(20px, 5.4vw, 26px);
  line-height: 1.4;
  letter-spacing: 0.12em;
}
.signout {
  margin-top: 32px;
}
.tabs {
  display: flex;
  gap: 28px;
  border-bottom: var(--rule);
}
.tabs__tab {
  position: relative;
  padding: 12px 0 14px;
  border: 0;
  background: transparent;
  color: var(--color-text-subtle);
  font-size: 11px;
  transition: color var(--duration) var(--ease);
}
.tabs__tab.is-active {
  color: var(--color-text);
}
.tabs__tab.is-active::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 1px;
  background: var(--color-brass);
  content: "";
}
.social {
  display: grid;
  gap: 10px;
  margin-top: 32px;
}
/* Provider buttons keep each brand's own colours, as their guidelines require. */
.social__btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 48px;
  border: 1px solid transparent;
  border-radius: var(--radius);
  font-size: 14px;
  font-weight: var(--weight-medium);
}
.social__btn svg {
  position: absolute;
  left: 16px;
  width: 20px;
  height: 20px;
}
.social__btn--naver {
  background: #03c75a;
  color: #fff;
}
.social__btn--kakao {
  background: #fee500;
  color: rgb(0 0 0 / 0.85);
}
.social__btn--google {
  border-color: #dadce0;
  background: #fff;
  color: #1f1f1f;
}
.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 32px 0 8px;
  text-transform: uppercase;
}
.divider::before,
.divider::after {
  flex: 1;
  border-top: var(--rule);
  content: "";
}
.form {
  display: grid;
  gap: 20px;
}
.form__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.field {
  display: grid;
  gap: 4px;
}
.field input {
  width: 100%;
  padding: 10px 0;
  border: 0;
  border-bottom: 1px solid var(--color-border);
  border-radius: 0;
  background: transparent;
  font-size: 16px; /* 16px stops iOS from zooming into the field */
  outline: none;
  transition: border-color var(--duration) var(--ease);
}
.field input:focus {
  border-bottom-color: var(--color-text);
}
.field__label {
  text-transform: uppercase;
}
.field__hint {
  font-size: 11px;
}
.message {
  margin: 0;
  font-size: 14px;
}
.message--error {
  color: var(--color-accent);
}
.message--info {
  color: var(--color-text-muted);
}
.submit {
  height: 48px;
  margin-top: 8px;
}
.submit:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
