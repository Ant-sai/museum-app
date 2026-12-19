<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import BottomNav from "./components/BottomNav.vue";
import ExploreView from "./views/ExploreView.vue";
import CalendarView from "./views/CalendarView.vue";
import HistoryView from "./views/HistoryView.vue";
import AccountView from "./views/AccountView.vue";
import ReviewView from "./views/ReviewView.vue";
import { useI18n } from "vue-i18n";

const VIEWS = { explore: ExploreView, calendar: CalendarView, history: HistoryView, account: AccountView, review: ReviewView };
const { t } = useI18n();

// The current view lives in the URL hash (#calendar, #review/<exhibition url>, #history/<review id>…)
// so the back button and reloads work.
function parseHash() {
  const [name, ...rest] = location.hash.slice(1).split("/");
  return name in VIEWS ? { view: name, param: decodeURIComponent(rest.join("/")) } : { view: "explore", param: "" };
}
const route = ref(parseHash());
const view = computed(() => route.value.view);
const onHashChange = () => {
  route.value = parseHash();
  window.scrollTo(0, 0);
};
onMounted(() => window.addEventListener("hashchange", onHashChange));
onUnmounted(() => window.removeEventListener("hashchange", onHashChange));

function navigate(id) {
  // Same tab: scroll to the top, or leave a sub-page (#history/<id>) for the tab's main page.
  if (id === view.value && !route.value.param) window.scrollTo({ top: 0, behavior: "smooth" });
  else location.hash = id === "explore" ? "" : id;
}

const data = ref(null);
const error = ref(null);
const displayError = computed(() => (error.value ? t(error.value) : null));

async function load() {
  error.value = null;
  try {
    const res = await fetch("./exhibitions.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data.value = await res.json();
  } catch (err) {
    error.value = "app.loadError";
    console.error(err);
  }
}
onMounted(load);
</script>

<template>
  <div class="app">
    <!-- KeepAlive keeps each view's filters and selection when switching tabs. -->
    <!-- The review form is left out so each review starts from a blank form. -->
    <KeepAlive exclude="ReviewView">
      <component
        :is="VIEWS[view]"
        v-bind="view === 'review' ? { exhibitionUrl: route.param } : view === 'history' ? { reviewId: route.param } : {}"
        :data="data"
        :error="displayError"
        @retry="load"
      />
    </KeepAlive>
  </div>
  <BottomNav :current="view === 'review' ? 'explore' : view" @navigate="navigate" />
</template>

<style scoped>
.app {
  min-height: 100vh;
  /* Leave room for the fixed bottom navigation. */
  padding-bottom: calc(72px + env(safe-area-inset-bottom));
  background: var(--color-bg);
}
</style>
