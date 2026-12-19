<script setup>
import { computed, nextTick, onActivated, ref, watch } from "vue";
import SignInPrompt from "../components/SignInPrompt.vue";
import { useAuth } from "../auth.js";
import { formatDay } from "../dates.js";
import { useReviews } from "../reviews.js";
import { useI18n } from "vue-i18n";

const props = defineProps({
  data: Object,
  error: String,
  reviewId: { type: String, default: "" }, // set on #history/<id>: show that review in full
});
defineEmits(["retry"]);

const MODES = [
  { id: "photos", key: "history.photos" },
  { id: "full", key: "history.photosAndText" },
];
const MODE_KEY = "historyDisplay";

const { t, locale } = useI18n();
const { user, ready } = useAuth();
const { reviews, loading, loadError, reload, refreshIfStale, deleteReview } = useReviews();

const mode = ref(localStorage.getItem(MODE_KEY) === "photos" ? "photos" : "full");
watch(mode, (m) => localStorage.setItem(MODE_KEY, m));

onActivated(refreshIfStale);

const selected = computed(() => props.reviewId && reviews.value.find((r) => String(r.id) === props.reviewId));

// Opening a review changes the hash, which scrolls to the top: remember where the list was
// and go back there when the review is closed.
let listScroll = 0;
let openedFromList = false;
function openReview(id) {
  listScroll = window.scrollY;
  openedFromList = true;
  location.hash = `history/${encodeURIComponent(id)}`;
}
watch(
  () => props.reviewId,
  (id, previous) => {
    if (id || !previous) return;
    if (openedFromList) window.scrollTo(0, listScroll);
    openedFromList = false;
  },
  { flush: "post" },
);

// Back to the list: through the browser history when we came from it (so "back" doesn't
// return to the review afterwards), otherwise (opened from a link) straight to the list.
function closeReview() {
  if (openedFromList) history.back();
  else location.hash = "history";
}

const pendingDelete = ref(null);
const deleteBusy = ref(false);
const deleteError = ref("");

async function requestDelete(review) {
  pendingDelete.value = review;
  deleteError.value = "";
  await nextTick();
  document.querySelector(".delete-dialog__cancel")?.focus();
}

function cancelDelete() {
  if (deleteBusy.value) return;
  pendingDelete.value = null;
  deleteError.value = "";
}

async function remove(review) {
  deleteBusy.value = true;
  deleteError.value = "";
  try {
    await deleteReview(review);
    pendingDelete.value = null;
    if (openedFromList) history.back();
    else location.replace("#history");
  } catch (err) {
    deleteError.value = t("history.deleteError", { error: err.message });
  } finally {
    deleteBusy.value = false;
  }
}
</script>

<template>
  <!-- One review in full: #history/<id> -->
  <div v-if="reviewId" class="page">
    <header class="header">
      <a class="back label" href="#history" @click.prevent="closeReview">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {{ t("history.title") }}
      </a>
    </header>

    <p v-if="!ready" class="state">{{ t("common.loading") }}</p>
    <SignInPrompt v-else-if="!user" :message="t('signInPrompt.seeReviews')" />
    <p v-else-if="!selected && (loading || !reviews.length) && !loadError" class="state">{{ t("common.loading") }}</p>
    <div v-else-if="!selected" class="state">
      <p>{{ t("history.reviewMissing") }}</p>
      <a class="btn" href="#history">{{ t("history.allReviews") }}</a>
    </div>

    <!-- Laid out like a blog post: title, then each photo with its caption, then the text. -->
    <article v-else class="detail">
      <p class="review__meta label">
        <span>{{ selected.gallery_name }}</span>
        <span>{{ formatDay(selected.visited_on, locale) }}</span>
      </p>
      <h2 class="detail__name">{{ selected.exhibition_name }}</h2>
      <figure v-for="(item, i) in selected.photoItems" :key="item.url" class="detail__photo">
        <img
          :src="item.url"
          :alt="item.caption || t('history.photoAlt', { name: selected.exhibition_name, number: i + 1, total: selected.photoItems.length })"
          decoding="async"
          :loading="i ? 'lazy' : 'eager'"
        />
        <figcaption v-if="item.caption">{{ item.caption }}</figcaption>
      </figure>
      <p v-if="selected.body" class="detail__body">{{ selected.body }}</p>
      <div class="detail__actions">
        <a class="btn" :href="selected.exhibition_url" target="_blank" rel="noopener">{{ t("history.viewExhibition") }}</a>
        <button class="review__delete label" type="button" @click="requestDelete(selected)">{{ t("history.deleteReview") }}</button>
      </div>
    </article>
  </div>

  <div v-else class="page">
    <header class="header">
      <h1 class="title caps">{{ t("history.title") }}</h1>
      <nav v-if="user && reviews.length" class="modes" :aria-label="t('history.display')">
        <button
          v-for="m in MODES"
          :key="m.id"
          type="button"
          class="modes__btn"
          :class="{ 'is-active': mode === m.id }"
          :aria-pressed="mode === m.id"
          :aria-label="t('history.showMode', { mode: t(m.key) })"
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

    <p v-if="!ready" class="state">{{ t("common.loading") }}</p>
    <SignInPrompt v-else-if="!user" :message="t('signInPrompt.keepHistory')" />
    <div v-else-if="loadError" class="state">
      <p>{{ t("history.loadError") }}</p>
      <button class="btn" type="button" @click="reload">{{ t("common.tryAgain") }}</button>
    </div>
    <p v-else-if="loading && !reviews.length" class="state">{{ t("common.loading") }}</p>

    <section v-else-if="!reviews.length" class="empty">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15.5 4.5 19.5 8.5 8.5 19.5H4.5V15.5z" /><path d="m13 7 4 4" />
      </svg>
      <p class="empty__title caps">{{ t("history.emptyTitle") }}</p>
      <p class="empty__copy">{{ t("history.emptyDescription") }}</p>
      <a class="btn" href="#">{{ t("history.goToExplore") }}</a>
    </section>

    <!-- Photos only: one tile per review, newest visit first. -->
    <ul v-else-if="mode === 'photos'" class="grid">
      <li v-for="r in reviews" :key="r.id">
        <button
          class="tile"
          type="button"
          :aria-label="t('history.reviewTile', { name: r.exhibition_name, date: formatDay(r.visited_on, locale) })"
          @click="openReview(r.id)"
        >
          <img :src="r.photoUrls[0]" alt="" loading="lazy" decoding="async" />
          <svg v-if="r.photoUrls.length > 1" class="tile__multi" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="7" y="3" width="14" height="14" /><path d="M4 7v13a1 1 0 0 0 1 1h12" />
          </svg>
        </button>
      </li>
    </ul>

    <!-- Photos & text: a summary of each review; tap it to read it in full. -->
    <ul v-else class="list">
      <li v-for="r in reviews" :key="r.id">
        <a class="review" :href="`#history/${r.id}`" @click.prevent="openReview(r.id)">
          <span class="review__photo">
            <img :src="r.photoUrls[0]" alt="" loading="lazy" decoding="async" />
            <svg v-if="r.photoUrls.length > 1" class="tile__multi" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="7" y="3" width="14" height="14" /><path d="M4 7v13a1 1 0 0 0 1 1h12" />
            </svg>
          </span>
          <span class="review__text">
            <span class="review__meta label">
              <span>{{ r.gallery_name }}</span>
              <span>{{ formatDay(r.visited_on, locale) }}</span>
            </span>
            <span class="review__name">{{ r.exhibition_name }}</span>
            <span v-if="r.body" class="review__body">{{ r.body }}</span>
          </span>
          <svg class="review__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
        </a>
      </li>
    </ul>
  </div>

  <Teleport to="body">
    <div v-if="pendingDelete" class="delete-dialog-backdrop" @click.self="cancelDelete">
      <section
        class="delete-dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="t('history.deleteReview')"
        @keydown.esc="cancelDelete"
      >
        <p class="delete-dialog__label label">{{ t("history.deleteReview") }}</p>
        <p class="delete-dialog__copy">{{ t("history.deleteConfirmation", { name: pendingDelete.exhibition_name }) }}</p>
        <p v-if="deleteError" class="delete-dialog__error" role="alert">{{ deleteError }}</p>
        <div class="delete-dialog__actions">
          <button class="btn delete-dialog__cancel" type="button" :disabled="deleteBusy" @click="cancelDelete">
            {{ t("history.cancel") }}
          </button>
          <button class="btn btn--accent" type="button" :disabled="deleteBusy" @click="remove(pendingDelete)">
            {{ deleteBusy ? t("history.deleting") : t("history.deleteReview") }}
          </button>
        </div>
      </section>
    </div>
  </Teleport>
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
.state .btn {
  text-decoration: none;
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
.list li + li {
  border-top: var(--rule);
}
.review {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) 16px;
  align-items: center;
  gap: 16px;
  padding: 20px 0;
  color: inherit;
  text-decoration: none;
}
.review__photo {
  position: relative;
  display: block;
  overflow: hidden;
  aspect-ratio: 4 / 5;
  border-radius: var(--radius);
  background: var(--color-surface);
}
.review__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.review__text {
  display: grid;
  gap: 6px;
}
.review__meta {
  display: grid;
  gap: 2px;
  margin: 0;
  font-size: 11px;
  text-transform: uppercase;
}
.review__name {
  font-size: 16px;
  font-weight: var(--weight-medium);
  line-height: 1.35;
}
/* The list shows the start of the review; the full text is on its page. */
.review__body {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: 14px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow-wrap: anywhere;
}
.review__chevron {
  width: 16px;
  fill: none;
  stroke: var(--color-text-subtle);
  stroke-width: 1.6;
}
.review__delete {
 min-height: 44px;
 padding: 10px 12px;
 border: 1px solid var(--color-border);
 border-radius: var(--radius);
 background: transparent;
 color: var(--color-text-muted);
 font-size: 11px;
 text-transform: uppercase;
}
.review__delete:hover,
.review__delete:focus-visible {
 border-color: var(--color-accent);
 color: var(--color-accent);
}

.delete-dialog-backdrop {
  position: fixed;
  z-index: 100;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgb(30 25 21 / 0.42);
}
.delete-dialog {
  width: min(100%, 420px);
  padding: 24px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-bg);
  color: var(--color-text);
  box-shadow: 0 16px 48px rgb(30 25 21 / 0.18);
}
.delete-dialog__label {
  margin: 0 0 12px;
  color: var(--color-accent);
  text-transform: uppercase;
}
.delete-dialog__copy {
  margin: 0;
  font-size: 17px;
  line-height: 1.5;
}
.delete-dialog__error {
  margin: 16px 0 0;
  color: var(--color-accent);
  font-size: 13px;
}
.delete-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 24px;
}
.delete-dialog__actions .btn {
  min-height: 44px;
}
.delete-dialog__actions .btn:disabled {
  cursor: wait;
  opacity: 0.65;
}

/* Detail page */
.back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 40px;
  margin-left: -6px;
  color: var(--color-text);
  font-size: 11px;
  text-decoration: none;
  text-transform: uppercase;
}
.back svg {
  width: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
}
.detail {
  margin-top: 16px;
}
.detail .review__meta {
  margin-top: 8px;
}
.detail__name {
  margin: 8px 0 0;
  padding-bottom: 24px;
  border-bottom: var(--rule);
  font-size: 22px;
  font-weight: var(--weight-medium);
  line-height: 1.3;
}
/* Photos one under the other at their own proportions, caption centred below. */
.detail__photo {
  margin: 28px 0 0;
}
.detail__photo img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: var(--radius);
  background: var(--color-surface);
}
.detail__photo figcaption {
  margin-top: 10px;
  padding: 0 12px;
  color: var(--color-text-muted);
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
  overflow-wrap: anywhere;
}
.detail__body {
  margin: 32px 0 0;
  font-size: 16px;
  line-height: 1.6;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.detail__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-top: 32px;
  padding-top: 24px;
  border-top: var(--rule);
}
.detail__actions .btn {
  height: 44px;
  text-decoration: none;
}
</style>
