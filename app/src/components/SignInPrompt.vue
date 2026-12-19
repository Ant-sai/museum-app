<script setup>
import { authConfigured, requireSignIn } from "../auth.js";
import { useI18n } from "vue-i18n";

defineProps({ message: { type: String, required: true } });
const { t } = useI18n();
</script>

<template>
  <section class="prompt">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" />
    </svg>
    <p class="prompt__title caps">{{ t("signInPrompt.required") }}</p>
    <p class="prompt__copy">{{ authConfigured ? message : t("account.unavailable") }}</p>
    <button v-if="authConfigured" class="btn btn--accent" type="button" @click="requireSignIn">{{ t("signInPrompt.signIn") }}</button>
  </section>
</template>

<style scoped>
.prompt {
  margin-top: 96px;
  padding-top: 32px;
  border-top: var(--rule);
  color: var(--color-text-muted);
}
.prompt svg {
  width: 32px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.2;
}
.prompt__title {
  margin: 20px 0 8px;
  color: var(--color-text);
  font-size: 13px;
}
.prompt__copy {
  margin: 0 0 24px;
  font-size: 15px;
}
.prompt .btn {
  height: 44px;
}
</style>
