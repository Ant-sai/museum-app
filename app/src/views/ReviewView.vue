<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import SignInPrompt from "../components/SignInPrompt.vue";
import { useAuth } from "../auth.js";
import { calendarMonthCells, formatMonthLabel, shiftIsoMonth, todaySeoul } from "../dates.js";
import { useReviews } from "../reviews.js";

const props = defineProps({
  exhibitionUrl: { type: String, default: "" },
  data: { type: Object, default: null },
  error: { type: String, default: null },
});
defineEmits(["retry"]);

const MAX_PHOTOS = 6;

const { user, ready } = useAuth();
const { createReview } = useReviews();

const exhibition = computed(() => props.data?.exhibitions.find((e) => e.url === props.exhibitionUrl) ?? null);
const galleryName = computed(() => {
  const id = exhibition.value?.gallery;
  return props.data?.galleries.find((g) => g.id === id)?.name ?? id ?? "";
});

const photos = ref([]); // { file, preview }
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
const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const calendarTitle = computed(() => formatMonthLabel(calendarMonth.value, "en-US"));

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
  photos.value.push(...files.map((file) => ({ file, preview: URL.createObjectURL(file) })));
  event.target.value = ""; // lets the same photo be picked again after removing it
}

function removePhoto(index) {
  URL.revokeObjectURL(photos.value[index].preview);
  photos.value.splice(index, 1);
}

onUnmounted(() => photos.value.forEach((p) => URL.revokeObjectURL(p.preview)));
onMounted(() => document.addEventListener("pointerdown", closeCalendarOnOutsidePointer));
onUnmounted(() => document.removeEventListener("pointerdown", closeCalendarOnOutsidePointer));

async function submit() {
  if (!photos.value.length) {
    message.value = "Add at least one photo.";
    return;
  }
  busy.value = true;
  message.value = null;
  try {
    await createReview({
      exhibition: exhibition.value,
      galleryName: galleryName.value,
      visitedOn: visitedOn.value,
      body: body.value.trim(),
      files: photos.value.map((p) => p.file),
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
      <a class="back" href="#" aria-label="Back to Explore">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
      </a>
      <h1 class="title caps">Write a review</h1>
    </header>

    <SignInPrompt v-if="ready && !user" message="Sign in to write reviews of the exhibitions you visit." />
    <p v-else-if="!ready || (!data && !error)" class="state">Loading…</p>
    <div v-else-if="error" class="state">
      <p>{{ error }}</p>
      <button class="btn" type="button" @click="$emit('retry')">Try again</button>
    </div>
    <p v-else-if="!exhibition" class="state">This exhibition is no longer listed.</p>

    <form v-else class="form" @submit.prevent="submit">
      <div class="subject">
        <p class="label subject__gallery">{{ galleryName }}</p>
        <h2 class="subject__name">{{ exhibition.name }}</h2>
      </div>

      <fieldset class="field">
        <legend class="field__label label">Photos <span class="field__hint">at least 1, up to {{ MAX_PHOTOS }}</span></legend>
        <div class="photos">
          <div v-for="(p, i) in photos" :key="p.preview" class="photo">
            <img :src="p.preview" :alt="`Photo ${i + 1}`" />
            <button class="photo__remove" type="button" :aria-label="`Remove photo ${i + 1}`" @click="removePhoto(i)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg>
            </button>
          </div>
          <label v-if="photos.length < MAX_PHOTOS" class="photo photo--add">
            <input class="sr-only" type="file" accept="image/*" multiple @change="addPhotos" />
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            <span class="label">Add photo</span>
          </label>
        </div>
      </fieldset>

      <div class="field">
        <span id="visited-on-label" class="field__label label">Visited on</span>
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
            aria-label="Choose visit date"
          >
            <div class="calendar__header">
              <button
                class="calendar__nav"
                type="button"
                aria-label="Previous month"
                @click="changeMonth(-1)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
              </button>
              <h3 class="calendar__title" aria-live="polite">{{ calendarTitle }}</h3>
              <button
                class="calendar__nav"
                type="button"
                aria-label="Next month"
                :disabled="calendarMonth >= today.slice(0, 7)"
                @click="changeMonth(1)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
              </button>
            </div>
            <div class="calendar__grid" role="grid" aria-label="Calendar dates">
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

      <label class="field">
        <span class="field__label label">Your review</span>
        <textarea
          v-model="body"
          class="input textarea"
          rows="6"
          required
          maxlength="4000"
          placeholder="What stayed with you?"
        ></textarea>
      </label>

      <p v-if="message" class="message" role="alert">{{ message }}</p>

      <button class="btn btn--accent submit" type="submit" :disabled="busy">
        {{ busy ? "Saving…" : "Publish to my history" }}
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
.photos {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 8px;
}
.photo {
  position: relative;
  overflow: hidden;
  aspect-ratio: 1;
  border-radius: var(--radius);
  background: var(--color-surface);
}
.photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.photo__remove {
  position: absolute;
  top: 6px;
  right: 6px;
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border: 0;
  border-radius: var(--radius);
  background: var(--color-bg);
  color: var(--color-text);
}
.photo svg {
  width: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
}
.photo--add {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 6px;
  border: 1px dashed var(--color-border);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}
.photo--add svg {
  width: 24px;
}
.photo--add:focus-within {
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
