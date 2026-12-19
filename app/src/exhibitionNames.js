const DEFAULT_FALLBACK_LOCALES = ["en", "ko"];

function normalizeLocale(locale) {
  return typeof locale === "string" ? locale.trim().toLowerCase().replace(/_/g, "-") : "";
}

function localeCandidates(locale, fallbackLocales) {
  const normalized = normalizeLocale(locale);
  const fallbacks = Array.isArray(fallbackLocales) ? fallbackLocales : [fallbackLocales];
  const candidates = [normalized, ...fallbacks.map(normalizeLocale)].filter(Boolean);

  return [...new Set(candidates.flatMap((candidate) => [candidate, candidate.split("-")[0]]))];
}

function localizedValue(exhibition, field, locale, fallbackLocales) {
  if (!exhibition) return "";

  const normalizedLocale = normalizeLocale(locale);
  const localizedNames = exhibition[field];

  if (localizedNames && typeof localizedNames === "object") {
    const normalizedNames = Object.fromEntries(
      Object.entries(localizedNames).map(([key, value]) => [normalizeLocale(key), value]),
    );
    for (const candidate of localeCandidates(normalizedLocale, fallbackLocales)) {
      const name = normalizedNames[candidate];
      if (typeof name === "string" && name.trim()) return name;
    }

    const remainingNames = Object.values(normalizedNames);
    const name = remainingNames.find((value) => typeof value === "string" && value.trim());
    if (name) return name;
  }

  return "";
}

export function exhibitionName(exhibition, locale, fallbackLocales = DEFAULT_FALLBACK_LOCALES) {
  return localizedValue(exhibition, "names", locale, fallbackLocales);
}

export function exhibitionArtist(exhibition, locale, fallbackLocales = DEFAULT_FALLBACK_LOCALES) {
  return localizedValue(exhibition, "artists", locale, fallbackLocales);
}
