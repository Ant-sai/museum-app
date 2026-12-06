<script setup>
import { computed, onUnmounted, ref } from "vue";
import SignInPrompt from "../components/SignInPrompt.vue";
import { useAuth } from "../auth.js";
import { todaySeoul } from "../dates.js";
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
const body = ref("");
const busy = ref(false);
const message = ref(null);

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

      <label class="field">
        <span class="field__label label">Visited on</span>
        <input v-model="visitedOn" class="input" type="date" required :max="todaySeoul()" />
      </label>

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
