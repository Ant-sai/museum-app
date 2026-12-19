<script setup>
import { computed, ref } from "vue";
import { formatCardRange } from "../dates.js";
import { useSavedExhibitions } from "../savedExhibitions.js";
import { useI18n } from "vue-i18n";
import { exhibitionArtist, exhibitionName } from "../exhibitionNames.js";

const props = defineProps({
  exhibition: { type: Object, required: true },
  galleryName: { type: String, required: true },
});

const { isSaved, toggleSaved } = useSavedExhibitions();
const { t, locale } = useI18n();
const saved = computed(() => isSaved(props.exhibition.url));
const name = computed(() => exhibitionName(props.exhibition, locale.value));
const artist = computed(() => exhibitionArtist(props.exhibition, locale.value));
const dates = computed(() =>
  formatCardRange(props.exhibition.startDate, props.exhibition.endDate, locale.value) ?? t("dates.tba"),
);
const savedLabel = computed(() =>
  saved.value
    ? t("card.removeSaved", { name: name.value })
    : t("card.save", { name: name.value }),
);
const locations = computed(() =>
  (props.exhibition.locations ?? []).filter(
    (location) => location.trim().toLocaleLowerCase() !== props.galleryName.trim().toLocaleLowerCase(),
  ),
);
const imageFailed = ref(false);
</script>

<template>
  <article class="card">
    <div class="card__image">
      <img
        v-if="exhibition.image && !imageFailed"
        :src="exhibition.image"
        :alt="name"
        loading="lazy"
        decoding="async"
        @error="imageFailed = true"
      />
      <div v-else class="card__image-fallback label" role="img" :aria-label="t('common.photoUnavailable', { name })">
        {{ galleryName }}
      </div>
      <button
        class="card__action card__save"
        type="button"
        :aria-pressed="saved"
        :aria-label="savedLabel"
        @click="toggleSaved(exhibition.url)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 3.75h12a1 1 0 0 1 1 1v16l-7-4.5-7 4.5v-16a1 1 0 0 1 1-1z" />
          <path v-if="saved" d="m9 10 2.2 2.2L15.5 8" />
        </svg>
      </button>
    </div>
    <div class="card__body">
      <p class="card__gallery-line label">
        <span class="card__gallery">{{ galleryName }}</span>
        <span v-if="locations.length" class="card__location">
          {{ locations.join(", ") }}
        </span>
      </p>
      <h2 class="card__name">
        <a class="card__link" :href="exhibition.url" target="_blank" rel="noopener" :lang="exhibition.names?.[locale] ? locale : undefined">{{ name }}</a>
      </h2>
      <p v-if="artist" class="card__artist">{{ artist }}</p>
      <div class="card__footer">
        <p class="card__dates label">{{ dates }}</p>
        <a
          class="card__review"
          :href="`#review/${encodeURIComponent(exhibition.url)}`"
          :aria-label="t('card.writeReview', { name })"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15.5 4.5 19.5 8.5 8.5 19.5H4.5V15.5z" />
            <path d="m13 7 4 4" />
          </svg>
        </a>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 0 0 8px;
}
.card + .card {
  border-top: 0;
}
.card__image {
  position: relative;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  border-radius: var(--radius);
  background: var(--color-surface);
}
.card__image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.card__image-fallback {
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 100%;
  padding: 16px;
  text-transform: uppercase;
}
.card__save {
  position: absolute;
  z-index: 1;
  top: 8px;
  right: 8px;
}
.card__action {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border: var(--rule);
  border-radius: 50%;
  background: var(--color-bg);
  color: var(--color-text);
  transition: color var(--duration) var(--ease);
}
.card__action svg {
  width: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.card__action[aria-pressed="true"] {
  color: var(--color-accent);
}
.card__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  padding-top: 12px;
}
.card__gallery-line {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 3px;
  min-width: 0;
  margin: 0 0 8px;
  font-size: 10px;
  text-transform: uppercase;
}
.card__gallery {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card__location {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card__name {
  margin: 0;
  font-size: 17px;
  font-weight: var(--weight-medium);
  line-height: 1.3;
  letter-spacing: 0;
}
.card__artist {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}
.card__link {
  color: inherit;
  text-decoration: none;
}
.card__link::after {
  position: absolute;
  z-index: 0;
  inset: 0;
  content: "";
}
.card__link:focus-visible {
  outline: none;
}
.card:has(.card__link:focus-visible)::after {
  position: absolute;
  z-index: 2;
  inset: 8px -8px;
  border: 1px solid var(--color-text);
  content: "";
  pointer-events: none;
}
.card__name-ko {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}
.card__footer {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
}
.card__dates {
  min-width: 0;
  flex: 1 1 auto;
  margin: 0;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0;
  white-space: normal;
}
.card__review {
  position: relative;
  z-index: 1;
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  place-items: center;
  color: var(--color-text-muted);
  transition: color var(--duration) var(--ease);
}
.card__review:hover,
.card__review:focus-visible {
  color: var(--color-text);
}
.card__review svg {
  width: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
