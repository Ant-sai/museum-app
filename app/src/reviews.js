import { ref, watch } from "vue";
import { supabase, useAuth } from "./auth.js";

// Tables and bucket are created by supabase/reviews.sql.
const BUCKET = "review-photos";
const MAX_SIDE = 1600; // photos are resized before upload to keep them light on mobile data
const SIGNED_URL_TTL = 60 * 60 * 6;

const { user } = useAuth();
const reviews = ref([]);
const loading = ref(false);
const loadError = ref(null);
let loadedAt = 0;

async function signPhotos(rows) {
  const paths = rows.flatMap((r) => r.photos);
  if (!paths.length) return rows;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
  if (error) throw error;
  const urls = Object.fromEntries(data.map((d) => [d.path, d.signedUrl]));
  // Keep each caption with its photo, even if a photo couldn't be signed.
  return rows.map((r) => {
    const items = r.photos
      .map((p, i) => ({ url: urls[p], caption: r.captions?.[i] ?? "" }))
      .filter((item) => item.url);
    return { ...r, photoUrls: items.map((item) => item.url), photoItems: items };
  });
}

async function load() {
  if (!supabase || !user.value) {
    reviews.value = [];
    return;
  }
  loading.value = true;
  loadError.value = null;
  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .order("visited_on", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    reviews.value = await signPhotos(data);
    loadedAt = Date.now();
  } catch (err) {
    loadError.value = err.message;
  } finally {
    loading.value = false;
  }
}

// Reload whenever someone signs in or out.
watch(() => user.value?.id, load, { immediate: true });

function resize(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(src);
      const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't read this photo."))), "image/jpeg", 0.85);
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error("Couldn't read this photo. Try a JPEG or PNG."));
    };
    img.src = src;
  });
}

// photos: [{ file, caption }] in display order.
async function createReview({ exhibition, exhibitionName, galleryName, visitedOn, body, photos }) {
  const uid = user.value.id;
  const captions = photos.map((p) => (p.caption ?? "").trim());
  const paths = [];
  try {
    for (const { file } of photos) {
      const path = `${uid}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, await resize(file), { contentType: "image/jpeg" });
      if (error) throw error;
      paths.push(path);
    }
    const { data, error } = await supabase
      .from("reviews")
      .insert({
        exhibition_url: exhibition.url,
        exhibition_name: exhibitionName ?? exhibition.names?.ko ?? exhibition.names?.en ?? "",
        gallery_name: galleryName,
        visited_on: visitedOn,
        body,
        photos: paths,
        // Only sent when used, so reviews without captions still work on a database
        // that hasn't run the captions migration yet.
        ...(captions.some(Boolean) && { captions }),
      })
      .select()
      .single();
    if (error) throw error;
    const [signed] = await signPhotos([data]);
    reviews.value = [signed, ...reviews.value].sort((a, b) => b.visited_on.localeCompare(a.visited_on));
  } catch (err) {
    // Don't leave orphan photos behind when the review itself fails.
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
    throw err;
  }
}

async function deleteReview(review) {
  const { error } = await supabase.from("reviews").delete().eq("id", review.id);
  if (error) throw error;
  reviews.value = reviews.value.filter((r) => r.id !== review.id);
  await supabase.storage.from(BUCKET).remove(review.photos);
}

// Signed photo URLs expire: reload before they do when the page has stayed open.
function refreshIfStale() {
  if (Date.now() - loadedAt > (SIGNED_URL_TTL - 3600) * 1000) load();
}

export function useReviews() {
  return { reviews, loading, loadError, reload: load, refreshIfStale, createReview, deleteReview };
}
