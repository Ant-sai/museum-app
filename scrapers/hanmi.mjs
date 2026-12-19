// Fetches current and upcoming Museum Hanmi exhibitions (WordPress).
//
// The REST API has the posts but not their dates, so we read the server-rendered list instead:
// /exhibition/?date=current|before (and /en/… for English). Each card is
// <a href=detail class="item …"><img><h6>venue</h6><h6>status</h6><h4>title</h4><h6 class="… single-line">dates</h6></a>.
// English cards link to the same detail page under /en/, which pairs them.
const SITE = "https://museumhanmi.or.kr";
const STATUSES = { current: "current", before: "upcoming" };
// Korean venue label → location. "외부" (exhibitions held elsewhere) is left out.
const VENUES = { 삼청: "Samcheong", 삼청별관: "Samcheong Annex", 방이: "Bangi", 김포: "Gimpo" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getHtml(url) {
  await sleep(1000); // be polite to the server
  const res = await fetch(url, { headers: { "User-Agent": "GalleryEventsBot/0.1 (exhibition aggregator)" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}`);
  return res.text();
}

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", middot: "·" };
const text = (html = "") =>
  html.replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n] ?? m)
    .normalize("NFKC") // English titles use styled letters: "𝙈𝙤𝙧𝙥𝙝𝙞𝙣𝙜" → "Morphing"
    .replace(/\s+/g, " ").trim();

// "2026.11.20. 금 ~ 2027.02.14. 일" → ISO dates
function parseDates(raw) {
  const m = raw.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})[^~]*~\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/);
  if (!m) return { startDate: undefined, endDate: undefined };
  const iso = (y, mo, d) => `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  return { startDate: iso(m[1], m[2], m[3]), endDate: iso(m[4], m[5], m[6]) };
}

function parseCards(html) {
  return [...html.matchAll(/<a href="([^"]+)" class="item[^"]*">([\s\S]*?)<\/a>/g)].map(([, url, card]) => ({
    url,
    labels: [...card.matchAll(/<h6 class="bold">([\s\S]*?)<\/h6>/g)].map((m) => text(m[1])),
    title: text(card.match(/<h4>([\s\S]*?)<\/h4>/)?.[1]),
    dates: text(card.match(/single-line">([\s\S]*?)<\/h6>/)?.[1]),
    image: card.match(/<img\b[^>]*\bsrc="([^"]+)"/)?.[1],
  }));
}

// ".../en/post_exhibition/%ea%b9…/" and ".../post_exhibition/%EA%B9…/" are the same post.
const postPath = (url) => decodeURIComponent(new URL(url).pathname).replace(/^\/en\//, "/").toLowerCase();
const samePost = (a, b) => postPath(a) === postPath(b);

// Follows /page/N/ while the list's total ("전시 3") is not reached.
async function getAll(lang, date) {
  const prefix = lang === "en" ? "/en" : "";
  const cards = [];
  for (let page = 1; ; page++) {
    const path = page === 1 ? "/exhibition/" : `/exhibition/page/${page}/`;
    const html = await getHtml(`${SITE}${prefix}${path}?date=${date}`);
    const found = parseCards(html);
    cards.push(...found);
    const total = Number(html.match(/<h3>[^<]*<\/h3>\s*<span class="text-sub light">(\d+)/)?.[1] ?? 0);
    if (!found.length || cards.length >= total) return cards;
  }
}

export async function scrape() {
  const exhibitions = [];
  for (const [date, status] of Object.entries(STATUSES)) {
    const en = await getAll("en", date);
    for (const ko of await getAll("ko", date)) {
      const venue = VENUES[ko.labels[0]];
      if (!venue) continue;
      const enTitle = en.find((e) => samePost(e.url, ko.url))?.title;
      const names = {};
      if (enTitle) names.en = enTitle;
      if (enTitle && /[가-힣]/.test(ko.title)) names.ko = ko.title;
      if (!enTitle) names[/[가-힣]/.test(ko.title) ? "ko" : "en"] = ko.title;
      exhibitions.push({
        status,
        names,
        ...parseDates(ko.dates),
        locations: [venue],
        image: ko.image ? encodeURI(ko.image) : undefined, // file names can be in Hangul
        url: ko.url,
      });
    }
  }
  return exhibitions;
}
