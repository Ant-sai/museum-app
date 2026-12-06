<script setup>
import { nextTick, onActivated, ref, watch } from "vue";
import SignInPrompt from "../components/SignInPrompt.vue";
import { useAuth } from "../auth.js";
import { formatDay } from "../dates.js";
import { useReviews } from "../reviews.js";

defineProps({ data: Object, error: String });
defineEmits(["retry"]);

const MODES = [
  { id: "photos", label: "Photos" },
  { id: "full", label: "Photos & text" },
];
const MODE_KEY = "historyDisplay";

const { user, ready } = useAuth();
const { reviews, loading, loadError, reload, refreshIfStale, deleteReview } = useReviews();

const mode = ref(localStorage.getItem(MODE_KEY) === "photos" ? "photos" : "full");
watch(mode, (m) => localStorage.setItem(MODE_KEY, m));

onActivated(refreshIfStale);

// Tapping a photo in the grid opens that review in the detailed list.
async function openReview(id) {
  mode.value = "full";
  await nextTick();
  document.getElementById(`review-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function remove(review) {
  if (!confirm(`Delete your review of “${review.exhibition_name}”?`)) return;
  try {
    await deleteReview(review);
  } catch (err) {
    alert(`Couldn't delete the review: ${err.message}`);
  }
}
</script>

<template>
  <div class="page">
    <header class="header">
      <h1 class="title caps">Visit History</h1>
      <nav v-if="user && reviews.length" class="modes" aria-label="Display">
        <button
          v-for="m in MODES"
          :key="m.id"
          type="button"
          class="modes__btn"
          :class="{ 'is-active': mode === m.id }"
          :aria-pressed="mode === m.id"
          :aria-label="`Show ${m.label.toLowerCase()}`"
          @click="mode = m.id"
        >
          <svg v-if="m.id === 'photos'" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="4" width="7" height="7" /><rect x="13" y="4" width="7" height="7" />
            <rect x="4" y="13" width="7" height="7" /><rect x="13" y="13" width="7" height="7" />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="5" width="6" height="6" /><rect x="4" y="13" width="6" height="6" />
            <path d="M13 6.5h7M13 9.5h5M13 14.5h7M13 17.5h5" />
          </svg>
        </button>
      </nav>
    </header>

    <p v-if="!ready" class="state">Loading…</p>
    <SignInPrompt v-else-if="!user" message="Sign in to keep a history of the exhibitions you visit, with your photos and reviews." />
    <div v-else-if="loadError" class="state">
      <p>Couldn't load your reviews.</p>
      <button class="btn" type="button" @click="reload">Try again</button>
    </div>
    <p v-else-if="loading && !reviews.length" class="state">Loading…</p>

    <section v-else-if="!reviews.length" class="empty">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15.5 4.5 19.5 8.5 8.5 19.5H4.5V15.5z" /><path d="m13 7 4 4" />
      </svg>
      <p class="empty__title caps">No reviews yet</p>
      <p class="empty__copy">Tap the pencil on an exhibition in Explore to write about your visit.</p>
      <a class="btn" href="#">Go to Explore</a>
    </section>

    <!-- Photos only: one tile per review, newest visit first. -->
    <ul v-else-if="mode === 'photos'" class="grid">
      <li v-for="r in reviews" :key="r.id">
        <button class="tile" type="button" :aria-label="`${r.exhibition_name}, ${formatDay(r.visited_on)}`" @click="openReview(r.id)">
          <img :src="r.photoUrls[0]" alt="" loading="lazy" decoding="async" />
          <svg v-if="r.photoUrls.length > 1" class="tile__multi" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="7" y="3" width="14" height="14" /><path d="M4 7v13a1 1 0 0 0 1 1h12" />
          </svg>
        </button>
      </li>
    </ul>

    <!-- Photos & text: the photo with the review beside it. -->
    <ul v-else class="list">
      <li v-for="r in reviews" :id="`review-${r.id}`" :key="r.id" class="review">
        <div class="review__photos">
          <img v-for="(src, i) in r.photoUrls" :key="src" :src="src" :alt="`${r.exhibition_name}, photo ${i + 1}`" loading="lazy" decoding="async" />
        </div>
        <div class="review__text">
          <p class="review__meta label">{{ r.gallery_name }} · {{ formatDay(r.visited_on) }}</p>
          <h2 class="review__name">
            <a :href="r.exhibition_url" target="_blank" rel="noopener">{{ r.exhibition_name }}</a>
          </h2>
          <p v-if="r.body" class="review__body">{{ r.body }}</p>
          <button class="review__delete label" type="button" @click="remove(r)">Delete</button>
        </div>
      </li>
    </ul>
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
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  min-height: 40px;
}
.title {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.18em;
}
.modes {
  display: flex;
  gap: 4px;
  margin-right: -8px;
}
.modes__btn {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--color-text-subtle);
  transition: color var(--duration) var(--ease);
}
.modes__btn.is-active {
  color: var(--color-text);
  box-shadow: inset 0 -1px var(--color-brass);
}
.modes__btn svg {
  width: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
}
.state {
  margin: 56px 0;
  color: var(--color-text-muted);
}
.state p {
  margin: 0 0 20px;
}
.empty {
  margin-top: 96px;
  padding-top: 32px;
  border-top: var(--rule);
  color: var(--color-text-muted);
}
.empty svg {
  width: 32px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.2;
  stroke-linejoin: round;
}
.empty__title {
  margin: 20px 0 8px;
  color: var(--color-text);
  font-size: 13px;
}
.empty__copy {
  margin: 0 0 24px;
  font-size: 15px;
}
.empty .btn {
  height: 44px;
  text-decoration: none;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  margin-top: 32px;
}
.tile {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  overflow: hidden;
  aspect-ratio: 1;
  border: 0;
  border-radius: var(--radius);
  background: var(--color-surface);
}
.tile img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.tile__multi {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 18px;
  fill: none;
  stroke: #fff;
  stroke-width: 1.6;
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.5));
}
.list {
  margin-top: 16px;
}
.review {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 20px;
  padding: 28px 0;
  scroll-margin-top: 16px;
}
.review + .review {
  border-top: var(--rule);
}
/* Swipe through the photos when there are several. */
.review__photos {
  display: flex;
  align-self: start;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  aspect-ratio: 4 / 5;
  border-radius: var(--radius);
  background: var(--color-surface);
  scrollbar-width: none;
}
.review__photos::-webkit-scrollbar {
  display: none;
}
.review__photos img {
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  object-fit: cover;
  scroll-snap-align: start;
}
.review__meta {
  margin: 0 0 8px;
  font-size: 11px;
  text-transform: uppercase;
}
.review__name {
  margin: 0;
  font-size: 17px;
  font-weight: var(--weight-medium);
  line-height: 1.35;
}
.review__name a {
  color: inherit;
  text-decoration: none;
}
.review__body {
  margin: 12px 0 0;
  font-size: 15px;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.review__delete {
  margin: 16px 0 0;
  padding: 4px 0;
  border: 0;
  background: transparent;
  font-size: 11px;
  text-transform: uppercase;
}
@media (max-width: 380px) {
  .review {
    grid-template-columns: 1fr;
  }
}
</style>
