<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import SignInPrompt from "../components/SignInPrompt.vue";
import { useAuth } from "../auth.js";
import { calendarMonthCells, formatMonthLabel, shiftIsoMonth, todaySeoul } from "../dates.js";
import { useReviews } from "../reviews.js";
import { useI18n } from "vue-i18n";
import { exhibitionArtist, exhibitionName } from "../exhibitionNames.js";

const props = defineProps({
  exhibitionUrl: { type: String, default: "" },
  data: { type: Object, default: null },
  error: { type: String, default: null },
});
defineEmits(["retry"]);

const MAX_PHOTOS = 6;
const MAX_CAPTION = 200;

const { user, ready } = useAuth();
const { createReview } = useReviews();
const { t, locale } = useI18n();

const exhibition = computed(() => props.data?.exhibitions.find((e) => e.url === props.exhibitionUrl) ?? null);
const galleryName = computed(() => {
  const id = exhibition.value?.gallery;
  return props.data?.galleries.find((g) => g.id === id)?.name ?? id ?? "";
});

const photos = ref([]); // { file, preview, caption }, in display order
const visitedOn = ref(todaySeoul());
const visitedOnDisplay = computed(() => {
  const [year, month, day] = visitedOn.value.split("-");
  return `${year}. ${month}. ${day}.`;
});
const body = ref("");
const busy = ref(false);
const message = ref(null);
const datePicker = ref(null);
const calendarOpen = ref(false);
const calendarAbove = ref(false);
const calendarMonth = ref(visitedOn.value.slice(0, 7));
const today = todaySeoul();
const weekDays = computed(() =>
  Array.from({ length: 7 }, (_, index) =>
    new Date(Date.UTC(2023, 0, index + 1)).toLocaleDateString(locale.value, {
      weekday: "short",
      timeZone: "UTC",
    }),
  ),
);

const calendarTitle = computed(() => formatMonthLabel(calendarMonth.value, locale.value));

const calendarDays = computed(() => {
  return calendarMonthCells(calendarMonth.value, { padToWeeks: true }).map((cell) => ({
    ...cell,
    disabled: !cell.date || cell.date > today,
  }));
});

async function toggleCalendar() {
  if (calendarOpen.value) {
    calendarOpen.value = false;
    return;
  }
  calendarMonth.value = visitedOn.value.slice(0, 7);
  calendarOpen.value = true;
  await nextTick();
  const field = datePicker.value.getBoundingClientRect();
  const panel = datePicker.value.querySelector(".calendar").getBoundingClientRect();
  calendarAbove.value =
    window.innerHeight - field.bottom < panel.height + 8 && field.top >= panel.height + 8;
}

function changeMonth(offset) {
  calendarMonth.value = shiftIsoMonth(calendarMonth.value, offset);
}

function chooseDate(date) {
  if (!date || date > today) return;
  visitedOn.value = date;
  calendarOpen.value = false;
}

function closeCalendarOnOutsidePointer(event) {
  if (!datePicker.value?.contains(event.target)) calendarOpen.value = false;
}

function addPhotos(event) {
  const room = MAX_PHOTOS - photos.value.length;
  const files = [...event.target.files].filter((f) => f.type.startsWith("image/")).slice(0, room);
  photos.value.push(...files.map((file) => ({ file, preview: URL.createObjectURL(file), caption: "" })));
  event.target.value = ""; // lets the same photo be picked again after removing it
}

function removePhoto(index) {
  URL.revokeObjectURL(photos.value[index].preview);
  photos.value.splice(index, 1);
}

// Photos (and their captions) are shown in this order in the review.
function movePhoto(index, offset) {
  const [photo] = photos.value.splice(index, 1);
  photos.value.splice(index + offset, 0, photo);
}

onUnmounted(() => photos.value.forEach((p) => URL.revokeObjectURL(p.preview)));
onMounted(() => document.addEventListener("pointerdown", closeCalendarOnOutsidePointer));
onUnmounted(() => document.removeEventListener("pointerdown", closeCalendarOnOutsidePointer));

async function submit() {
  if (!photos.value.length) {
    message.value = t("review.addPhotoError");
    return;
  }
  busy.value = true;
  message.value = null;
  try {
    await createReview({
      exhibition: exhibition.value,
      exhibitionName: exhibitionName(exhibition.value, locale.value),
      galleryName: galleryName.value,
      visitedOn: visitedOn.value,
      body: body.value.trim(),
      photos: photos.value.map(({ file, caption }) => ({ file, caption })),
    });
    location.hash = "history";
  } catch (err) {
    message.value = err.message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="page">
    <header class="header">
      <a class="back" href="#" :aria-label="t('common.backToExplore')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
      </a>
      <h1 class="title caps">{{ t("review.title") }}</h1>
    </header>

    <SignInPrompt v-if="ready && !user" :message="t('review.signInMessage')" />
    <p v-else-if="!ready || (!data && !error)" class="state">{{ t("common.loading") }}</p>
    <div v-else-if="error" class="state">
      <p>{{ error }}</p>
      <button class="btn" type="button" @click="$emit('retry')">{{ t("common.tryAgain") }}</button>
    </div>
    <p v-else-if="!exhibition" class="state">{{ t("review.notListed") }}</p>

    <form v-else class="form" @submit.prevent="submit">
      <div class="subject">
        <p class="label subject__gallery">{{ galleryName }}</p>
        <h2 class="subject__name" :lang="exhibition.names?.[locale] ? locale : undefined">{{ exhibitionName(exhibition, locale) }}</h2>
        <p v-if="exhibitionArtist(exhibition, locale)" class="subject__artist">{{ exhibitionArtist(exhibition, locale) }}</p>
      </div>

      <div class="field">
        <span id="visited-on-label" class="field__label label">{{ t("review.visitedOn") }}</span>
        <div ref="datePicker" class="date-picker" @keydown.esc.stop="calendarOpen = false">
          <button
            id="visited-on-value"
            class="date-trigger"
            type="button"
            aria-labelledby="visited-on-label visited-on-value"
            aria-controls="visited-on-calendar"
            :aria-expanded="calendarOpen"
            @click="toggleCalendar"
          >
            <time :datetime="visitedOn">{{ visitedOnDisplay }}</time>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3.5" y="5" width="17" height="16" rx="1" />
              <path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M7.5 13h2M12 13h2M16.5 13h.1M7.5 17h2M12 17h2" />
            </svg>
          </button>
          <div
            v-if="calendarOpen"
            id="visited-on-calendar"
            class="calendar"
            :class="{ 'is-above': calendarAbove }"
            role="group"
            :aria-label="t('review.chooseDate')"
          >
            <div class="calendar__header">
              <button
                class="calendar__nav"
                type="button"
                :aria-label="t('calendar.previousMonth')"
                @click="changeMonth(-1)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
              </button>
              <h3 class="calendar__title" aria-live="polite">{{ calendarTitle }}</h3>
              <button
                class="calendar__nav"
                type="button"
                :aria-label="t('calendar.nextMonth')"
                :disabled="calendarMonth >= today.slice(0, 7)"
                @click="changeMonth(1)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
              </button>
            </div>
            <div class="calendar__grid" role="grid" :aria-label="t('review.calendarDates')">
              <span v-for="day in weekDays" :key="day" class="calendar__weekday" role="columnheader">{{ day }}</span>
              <span v-for="day in calendarDays" :key="day.key" class="calendar__cell">
                <button
                  v-if="day.date"
                  class="calendar__day"
                  :class="{ 'is-selected': day.date === visitedOn, 'is-today': day.date === today }"
                  type="button"
                  :disabled="day.disabled"
                  :aria-label="`${day.day} ${calendarTitle}`"
                  :aria-pressed="day.date === visitedOn"
                  @click="chooseDate(day.date)"
                >
                  {{ day.day }}
                </button>
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Blog-style: each photo full width, its caption centred underneath. -->
      <fieldset class="field">
        <legend class="field__label label">{{ t("review.photos") }} <span class="field__hint">{{ t("review.photoLimit", { count: MAX_PHOTOS }) }}</span></legend>
        <figure v-for="(p, i) in photos" :key="p.preview" class="post-photo">
          <div class="post-photo__frame">
            <img :src="p.preview" :alt="t('review.photoAlt', { number: i + 1 })" />
            <div class="post-photo__tools">
              <button type="button" :disabled="i === 0" :aria-label="t('review.movePhotoUp', { number: i + 1 })" @click="movePhoto(i, -1)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
              </button>
              <button
                type="button"
                :disabled="i === photos.length - 1"
                :aria-label="t('review.movePhotoDown', { number: i + 1 })"
                @click="movePhoto(i, 1)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              <button type="button" :aria-label="t('review.removePhoto', { number: i + 1 })" @click="removePhoto(i)">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg>
              </button>
            </div>
          </div>
          <figcaption>
            <label class="sr-only" :for="`caption-${i}`">{{ t("review.captionForPhoto", { number: i + 1 }) }}</label>
            <input
              :id="`caption-${i}`"
              v-model="p.caption"
              class="post-photo__caption"
              type="text"
              :maxlength="MAX_CAPTION"
              :placeholder="t('review.captionPlaceholder')"
              enterkeyhint="done"
              @keydown.enter.prevent="$event.target.blur()"
            />
          </figcaption>
        </figure>
        <label v-if="photos.length < MAX_PHOTOS" class="add-photos">
          <input class="sr-only" type="file" accept="image/*" multiple @change="addPhotos" />
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3.5" y="5.5" width="17" height="13" rx="1" /><circle cx="9" cy="10" r="1.6" />
            <path d="m4 17 5-4.5 4 3.5 2.5-2 4.5 3.5" />
          </svg>
          <span class="label">{{ t(photos.length ? "review.addMorePhotos" : "review.addPhotos") }} · {{ photos.length }}/{{ MAX_PHOTOS }}</span>
        </label>
      </fieldset>

      <label class="field">
        <span class="field__label label">{{ t("review.yourReview") }}</span>
        <textarea
          v-model="body"
          class="input textarea"
          rows="6"
          required
          maxlength="4000"
          :placeholder="t('review.reviewPlaceholder')"
        ></textarea>
      </label>

      <p v-if="message" class="message" role="alert">{{ message }}</p>

      <button class="btn btn--accent submit" type="submit" :disabled="busy">
        {{ busy ? t("review.saving") : t("review.publish") }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
  padding: calc(env(safe-area-inset-top) + 32px) 24px 40px;
}
.header {
  display: flex;
  align-items: center;
  gap: 8px;
}
.back {
  display: grid;
  width: 40px;
  height: 40px;
  margin-left: -10px;
  place-items: center;
  color: var(--color-text);
}
.back svg {
  width: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
}
.title {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.18em;
}
.state {
  margin: 56px 0;
  color: var(--color-text-muted);
}
.state p {
  margin: 0 0 20px;
}
.form {
  display: grid;
  gap: 32px;
  margin-top: 40px;
}
.subject {
  padding-bottom: 24px;
  border-bottom: var(--rule);
}
.subject__gallery {
  margin: 0 0 8px;
  font-size: 11px;
  text-transform: uppercase;
}
.subject__artist {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
}
.subject__name {
  margin: 0;
  font-size: clamp(20px, 5.4vw, 24px);
  font-weight: var(--weight-medium);
  line-height: 1.35;
}
.field {
  display: grid;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.field__label {
  padding: 0;
  text-transform: uppercase;
}
.field__hint {
  margin-left: 6px;
  font-size: 11px;
  text-transform: none;
  letter-spacing: 0;
}
.post-photo {
  margin: 8px 0 20px;
}
.post-photo__frame {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius);
  background: var(--color-surface);
}
.post-photo__frame img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 70vh;
  object-fit: contain;
}
.post-photo__tools {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 1px;
  overflow: hidden;
  border-radius: var(--radius);
  box-shadow: 0 1px 4px rgb(0 0 0 / 0.18);
}
.post-photo__tools button {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 0;
  background: var(--color-bg);
  color: var(--color-text);
}
.post-photo__tools button:disabled {
  color: var(--color-text-subtle);
  opacity: 0.5;
}
.post-photo__tools svg,
.add-photos svg {
  width: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linejoin: round;
}
/* The caption sits centred under its photo, like in a blog post. */
.post-photo__caption {
  display: block;
  width: 100%;
  margin-top: 6px;
  padding: 8px 4px;
  border: 0;
  border-bottom: 1px solid transparent;
  border-radius: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 16px; /* 16px stops iOS from zooming into the field */
  text-align: center;
  outline: none;
  transition: border-color var(--duration) var(--ease);
}
.post-photo__caption::placeholder {
  color: var(--color-text-subtle);
}
.post-photo__caption:hover,
.post-photo__caption:focus {
  border-bottom-color: var(--color-border);
}
.add-photos {
  display: grid;
  min-height: 112px;
  margin-top: 8px;
  place-content: center;
  justify-items: center;
  gap: 8px;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  cursor: pointer;
}
.add-photos svg {
  width: 26px;
}
.add-photos:focus-within {
  outline: 1px solid var(--color-text);
  outline-offset: 2px;
}
.input {
  width: 100%;
  padding: 10px 0;
  border: 0;
  border-bottom: 1px solid var(--color-border);
  border-radius: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 16px; /* 16px stops iOS from zooming into the field */
  outline: none;
  transition: border-color var(--duration) var(--ease);
}
.input:focus {
  border-bottom-color: var(--color-text);
}
.date-picker {
  position: relative;
}
.date-trigger {
  display: flex;
  width: 100%;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border: 0;
  border-bottom: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text);
  font-size: 16px;
  text-align: left;
  transition: border-color var(--duration) var(--ease);
}
.date-trigger:hover,
.date-trigger[aria-expanded="true"] {
  border-bottom-color: var(--color-text);
}
.date-trigger svg {
  width: 20px;
  flex: 0 0 20px;
  fill: none;
  stroke: var(--color-text-muted);
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.calendar {
  position: absolute;
  z-index: 5;
  top: calc(100% + 8px);
  left: 0;
  width: min(100%, 360px);
  padding: 14px;
  border: var(--rule);
  border-radius: var(--radius);
  background: var(--color-bg);
  box-shadow: 0 8px 24px rgb(42 33 28 / 0.16);
  color: var(--color-text);
  font-family: var(--font-sans);
}
.calendar.is-above {
  top: auto;
  bottom: calc(100% + 8px);
}
.calendar__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}
.calendar__title {
  margin: 0;
  font-size: 15px;
  font-weight: var(--weight-medium);
}
.calendar__nav {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  place-items: center;
  border: var(--rule);
  border-radius: 50%;
  background: transparent;
  color: var(--color-text);
}
.calendar__nav:disabled {
  color: var(--color-text-subtle);
  opacity: 0.45;
  cursor: default;
}
.calendar__nav svg {
  width: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
}
.calendar__weekday,
.calendar__cell {
  display: grid;
  min-width: 0;
  aspect-ratio: 1;
  place-items: center;
}
.calendar__weekday {
  color: var(--color-text-subtle);
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
}
.calendar__day {
  display: grid;
  width: 100%;
  height: 100%;
  place-items: center;
  border: 1px solid transparent;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text);
  font-size: 13px;
  transition: background-color var(--duration) var(--ease), color var(--duration) var(--ease);
}
.calendar__day:hover:not(:disabled) {
  background: var(--color-surface);
}
.calendar__day.is-today:not(.is-selected) {
  border-color: var(--color-brass);
}
.calendar__day.is-selected {
  border-color: var(--color-accent-fill);
  background: var(--color-accent-fill);
  color: var(--color-on-accent);
}
.calendar__day:disabled {
  color: var(--color-text-subtle);
  opacity: 0.4;
  cursor: default;
}
.textarea {
  resize: vertical;
  line-height: 1.6;
}
.textarea::placeholder {
  color: var(--color-text-subtle);
}
.message {
  margin: 0;
  color: var(--color-accent);
  font-size: 14px;
}
.submit {
  height: 48px;
}
.submit:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
