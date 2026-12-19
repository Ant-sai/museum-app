import { createI18n } from "vue-i18n";
import en from "./locales/en.json";
import ko from "./locales/ko.json";

const STORAGE_KEY = "locale";
const messages = { en, ko };

function initialLocale() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && Object.hasOwn(messages, saved)) return saved;
  const browserLanguages = navigator.languages?.length ? navigator.languages : [navigator.language];
  return browserLanguages.some((language) => language?.toLowerCase().startsWith("ko")) ? "ko" : "en";
}

const i18n = createI18n({
  legacy: false,
  locale: initialLocale(),
  fallbackLocale: "en",
  messages,
});

export function setLocale(locale) {
  if (!Object.hasOwn(messages, locale)) throw new Error(`Unsupported locale: ${locale}`);
  i18n.global.locale.value = locale;
  localStorage.setItem(STORAGE_KEY, locale);
  document.documentElement.lang = locale;
}

document.documentElement.lang = i18n.global.locale.value;

export default i18n;
