// Fetches current and upcoming Pace Gallery exhibitions in Seoul.
//
// No JSON API: /exhibitions/status/on-view-upcoming/ lists every location's on-view and upcoming
// exhibitions on one page, as cards with artist (title), status, subtitle, dates and location.
const SITE = "https://www.pacegallery.com";
const LIST = `${SITE}/exhibitions/status/on-view-upcoming/`;
const STATUSES = { "On View": "current", Upcoming: "upcoming" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };
const text = (html = "") =>
  html.replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n] ?? m)
    .replace(/\s+/g, " ").trim();

// "Nov 6 – Dec 19, 2026" or "Nov 12, 2026 – Jan 9, 2027" → ISO dates
function parseDates(raw) {
  const m = raw.match(/([A-Z][a-z]{2})[a-z]* (\d{1,2})(?:, (\d{4}))?\s*[–—-]\s*(?:([A-Z][a-z]{2})[a-z]* )?(\d{1,2}), (\d{4})/);
  if (!m) return { startDate: undefined, endDate: undefined };
  const [, m1, d1, y1, m2 = m1, d2, y2] = m;
  const iso = (y, mo, d) => `${y}-${String(MONTHS.indexOf(mo) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
  const startYear = y1 ?? (MONTHS.indexOf(m1) > MONTHS.indexOf(m2) ? Number(y2) - 1 : y2);
  return { startDate: iso(startYear, m1, d1), endDate: iso(y2, m2, d2) };
}

export async function scrape() {
  const res = await fetch(LIST, { headers: { "User-Agent": "GalleryEventsBot/0.1 (exhibition aggregator)" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${LIST}`);
  const html = await res.text();

  const exhibitions = [];
  for (const [card] of html.matchAll(/<li class="index-grid__list-item[\s\S]*?<\/li>/g)) {
    const field = (name) => text(card.match(new RegExp(`class="index-grid__text-${name}">([\\s\\S]*?)</`))?.[1]);
    if (!/\bSeoul\b/.test(field("location"))) continue;
    const status = STATUSES[field("status")];
    if (!status) continue;
    const artist = field("title");
    const subtitle = field("subtitle");
    exhibitions.push({
      status,
      names: { en: subtitle ? `${artist}: ${subtitle}` : artist }, // "Pam Evelyn: The Wild Asphalt"
      artists: { en: artist },
      ...parseDates(field("date")),
      locations: [],
      image: card.match(/<img\b[^>]*\bsrc="([^"]+)"/)?.[1],
      url: new URL(card.match(/href="([^"]+)"/)[1], SITE).toString(),
    });
  }
  return exhibitions;
}
