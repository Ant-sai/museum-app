<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import ExhibitionCard from "../components/ExhibitionCard.vue";
import { statusOf, todaySeoul } from "../dates.js";
import { useSavedExhibitions } from "../savedExhibitions.js";
import { useI18n } from "vue-i18n";

const props = defineProps({
  data: { type: Object, default: null },
  error: { type: String, default: null },
});
defineEmits(["retry"]);

const SAVED = "saved"; // special value of the gallery filter

const { t, locale } = useI18n();
const tab = ref("current");
const gallery = ref(null); // null = all galleries; otherwise a saved or gallery filter
const searchOpen = ref(false);
const query = ref("");
const statusOpen = ref(false);
const galleryOpen = ref(false);
const statusPicker = ref(null);
const galleryPicker = ref(null);
const { saved, isSaved } = useSavedExhibitions();

function chooseTab(nextTab) {
  tab.value = nextTab;
  statusOpen.value = false;
}

function chooseGallery(nextGallery) {
  gallery.value = nextGallery;
  galleryOpen.value = false;
}

function closeFilterMenusOnOutsidePointer(event) {
  if (!statusPicker.value?.contains(event.target)) statusOpen.value = false;
  if (!galleryPicker.value?.contains(event.target)) galleryOpen.value = false;
}

onMounted(() => document.addEventListener("pointerdown", closeFilterMenusOnOutsidePointer));
onUnmounted(() => document.removeEventListener("pointerdown", closeFilterMenusOnOutsidePointer));

const galleryNames = computed(() =>
  Object.fromEntries((props.data?.galleries ?? []).map((g) => [g.id, g.name])),
);

// Alphabetical, so a gallery is easy to find in the dropdown as the list grows.
const sortedGalleries = computed(() =>
  [...(props.data?.galleries ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
);

const matchesGallery = (e) => {
  if (gallery.value === SAVED) return isSaved(e.url);
  return !gallery.value || e.gallery === gallery.value;
};

const visible = computed(() => {
  const today = todaySeoul();
  const search = query.value.trim().toLocaleLowerCase();
  return (props.data?.exhibitions ?? []).filter((e) => {
    if (!matchesGallery(e) || statusOf(e, today) !== tab.value) return false;
    if (!search) return true;
    const text = [
      ...Object.values(e.names ?? {}),
      galleryNames.value[e.gallery],
      ...(e.locations ?? []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();
    return text.includes(search);
  });
});

// On view: closing soonest first; upcoming: opening soonest first.
const sorted = computed(() => {
  const key = tab.value === "current" ? "endDate" : "startDate";
  return [...visible.value].sort((a, b) => (a[key] ?? "9999").localeCompare(b[key] ?? "9999"));
});

const emptyMessage = computed(() => {
  if (query.value.trim()) return t("explore.noMatches", { query: query.value.trim() });
  if (gallery.value === SAVED && !saved.value.size) {
    return t("explore.noSavedYet");
  }
  const status = tab.value === "current" ? t("explore.currentStatus") : t("explore.upcomingStatus");
  if (gallery.value === SAVED) return t(tab.value === "current" ? "explore.noSavedCurrent" : "explore.noSavedUpcoming");
  if (gallery.value) return t("explore.noAtGallery", { status, gallery: galleryNames.value[gallery.value] });
  return t("explore.noExhibitions", { status });
});

const updatedAt = computed(() =>
  props.data?.generatedAt
    ? new Date(props.data.generatedAt).toLocaleString(locale.value, { dateStyle: "long", timeStyle: "short" })
    : null,
);
</script>

<template>
  <div class="page">
    <header class="header">
      <div class="header__brand-row">
        <h1 class="header__title caps">{{ t("explore.title") }}</h1>
        <button
          class="icon-btn"
          type="button"
          :aria-label="searchOpen ? t('explore.closeSearch') : t('explore.search')"
          :aria-expanded="searchOpen"
          @click="searchOpen = !searchOpen; query = ''"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 5 5" />
          </svg>
        </button>
      </div>
      <label v-if="searchOpen" class="search-field">
        <span class="sr-only">{{ t("explore.search") }}</span>
        <input v-model="query" type="search" :placeholder="t('explore.searchPlaceholder')" autofocus />
      </label>

      <div class="filters">
        <div class="filter">
          <span class="filter__label label">{{ t("explore.status") }}</span>
          <div ref="statusPicker" class="filter__control">
            <button
              type="button"
              class="filter__button"
              aria-haspopup="listbox"
              :aria-expanded="statusOpen"
              @click="statusOpen = !statusOpen"
              @keydown.esc="statusOpen = false"
            >
              <span>{{ tab === "current" ? t("explore.current") : t("explore.upcoming") }}</span>
              <svg class="filter__chevron" :class="{ 'is-open': statusOpen }" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <div v-if="statusOpen" class="filter__menu" role="listbox" :aria-label="t('explore.status')">
              <button type="button" class="filter__option" :class="{ 'is-selected': tab === 'current' }" role="option" :aria-selected="tab === 'current'" @click="chooseTab('current')">
                {{ t("explore.current") }}
              </button>
              <button type="button" class="filter__option" :class="{ 'is-selected': tab === 'upcoming' }" role="option" :aria-selected="tab === 'upcoming'" @click="chooseTab('upcoming')">
                {{ t("explore.upcoming") }}
              </button>
            </div>
          </div>
        </div>
        <div class="filter">
          <span class="filter__label label">{{ t("explore.gallery") }}</span>
          <div ref="galleryPicker" class="filter__control">
            <button
              type="button"
              class="filter__button"
              aria-haspopup="listbox"
              :aria-expanded="galleryOpen"
              :disabled="!data"
              @click="galleryOpen = !galleryOpen"
              @keydown.esc="galleryOpen = false"
            >
              <span>{{ gallery === SAVED ? t("explore.saved") : gallery ? galleryNames[gallery] : t("explore.allGalleries") }}</span>
              <svg class="filter__chevron" :class="{ 'is-open': galleryOpen }" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <div v-if="galleryOpen" class="filter__menu filter__menu--gallery" role="listbox" :aria-label="t('explore.gallery')">
              <button type="button" class="filter__option" :class="{ 'is-selected': !gallery }" role="option" :aria-selected="!gallery" @click="chooseGallery(null)">
                {{ t("explore.allGalleries") }}
              </button>
              <button type="button" class="filter__option" :class="{ 'is-selected': gallery === SAVED }" role="option" :aria-selected="gallery === SAVED" @click="chooseGallery(SAVED)">
                {{ t("explore.saved") }}
              </button>
              <button v-for="g in sortedGalleries" :key="g.id" type="button" class="filter__option" :class="{ 'is-selected': gallery === g.id }" role="option" :aria-selected="gallery === g.id" @click="chooseGallery(g.id)">
                {{ g.name }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <main class="list" aria-live="polite">
      <p v-if="data && !error" class="results-count label">
        {{ sorted.length }} {{ t(sorted.length === 1 ? "explore.exhibition" : "explore.exhibitions") }}
      </p>
      <div v-if="error" class="state">
        <p>{{ error }}</p>
        <button class="btn" type="button" @click="$emit('retry')">{{ t("common.tryAgain") }}</button>
      </div>
      <p v-else-if="!data" class="state">{{ t("common.loading") }}</p>
      <p v-else-if="!sorted.length" class="state">{{ emptyMessage }}</p>
      <ExhibitionCard
        v-for="e in sorted"
        :key="e.url"
        :exhibition="e"
        :gallery-name="galleryNames[e.gallery] ?? e.gallery"
      />
      <p v-if="updatedAt" class="updated label">{{ t("explore.updated", { date: updatedAt }) }}</p>
    </main>
  </div>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
}
.header {
  padding: calc(env(safe-area-inset-top) + 24px) 24px 0;
}
.header__brand-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}
.header__title {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.18em;
}
.icon-btn {
  display: grid;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  margin-right: -8px;
  place-items: center;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--color-text);
}
.icon-btn svg {
  width: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
}
.search-field {
  display: block;
  margin-top: 20px;
}
.search-field input {
  width: 100%;
  padding: 12px 0;
  border: 0;
  border-bottom: 1px solid var(--color-text);
  border-radius: 0;
  background: transparent;
  outline: none;
}
.search-field input::placeholder {
  color: var(--color-text-subtle);
}
.filters {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 12px;
  margin-top: 16px;
}
.filter {
  display: grid;
  gap: 6px;
}
.filter__label {
  color: var(--color-text-subtle);
}
.filter__control {
  position: relative;
  display: block;
}
.filter__control {
  position: relative;
  z-index: 4;
}
.filter__button {
  display: flex;
  width: 100%;
  height: 38px;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 8px 8px 12px;
  border: var(--rule);
  border-radius: var(--radius);
  background: var(--color-bg);
  color: var(--color-text);
  font: inherit;
  font-size: 11px;
  font-weight: var(--weight-medium);
  line-height: 1.2;
  text-transform: uppercase;
  letter-spacing: var(--tracking-label);
  transition: border-color var(--duration) var(--ease), background-color var(--duration) var(--ease);
}
.filter__button span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.filter__button:hover,
.filter__button:focus-visible,
.filter__button[aria-expanded="true"] {
  border-color: var(--color-text);
}
.filter__button:disabled {
  opacity: 0.6;
  cursor: default;
}
.filter__chevron {
  width: 14px;
  flex: 0 0 14px;
  margin-left: 4px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  pointer-events: none;
  transition: transform var(--duration) var(--ease);
}
.filter__chevron.is-open {
  transform: rotate(180deg);
}
.filter__menu {
  position: absolute;
  z-index: 10;
  top: calc(100% + 6px);
  right: 0;
  left: 0;
  overflow: hidden;
  padding: 4px;
  border: var(--rule);
  border-radius: var(--radius);
  background: var(--color-surface);
  box-shadow: 0 8px 24px rgb(42 33 28 / 0.12);
}
.filter__menu--gallery {
  max-height: 260px;
  overflow-y: auto;
}
.filter__option {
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
  font-weight: var(--weight-medium);
}
.filter__option:hover,
.filter__option:focus-visible {
  background: var(--color-bg);
}
.filter__option.is-selected {
  color: var(--color-accent);
}
.list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px 12px;
  padding: 0 24px 40px;
}
.results-count,
.state,
.updated {
  grid-column: 1 / -1;
}
.results-count {
  margin: 16px 0 0;
  color: var(--color-text-subtle);
}
.state {
  margin: 56px 0;
  color: var(--color-text-muted);
}
.state p {
  margin: 0 0 20px;
}
.updated {
  margin: 32px 0 0;
}
@media (min-width: 700px) {
  .header {
    padding-right: 32px;
    padding-left: 32px;
  }
  .list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 28px 16px;
    padding-right: 32px;
    padding-left: 32px;
  }
}
</style>
