// Fetches current and upcoming Parkseobo Museum exhibitions.
//
// The site (imweb) has no API and no list: /exhibition is a hand-edited page where each exhibition
// is a Korean block (key visual <img>, <h4>title</h4>, "기간 2026.8.21.(금)-2027.1.3.(일)") followed by
// an English block (<h4>title</h4>). Status comes from the dates, since the page does not give it.
const SITE = "https://parkseobomuseum.org";
const PAGE = `${SITE}/exhibition`;

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", Oslash: "Ø" };
const text = (html = "") =>
  html.replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n] ?? m)
    .replace(/\s+/g, " ").trim();

const hasHangul = (s) => /[가-힣]/.test(s);
const iso = (y, m, d) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }); // YYYY-MM-DD

export async function scrape() {
  const res = await fetch(PAGE, { headers: { "User-Agent": "GalleryEventsBot/0.1 (exhibition aggregator)" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${PAGE}`);
  const html = await res.text();
  const main = html.slice(html.indexOf("<main>"));

  const titles = [...main.matchAll(/<h4[^>]*>([\s\S]*?)<\/h4>/g)].map((m) => ({ at: m.index, title: text(m[1]) }));
  const images = [...main.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((m) => ({ at: m.index, src: m[1] }));
  const dates = /기간[\s\S]{0,200}?(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?[^-–~\d]*[-–~]\s*(?:(\d{4})\.\s*)?(\d{1,2})\.\s*(\d{1,2})/g;

  const now = today();
  const exhibitions = [];
  for (const m of main.matchAll(dates)) {
    const [, y1, m1, d1, y2 = y1, m2, d2] = m;
    const startDate = iso(y1, m1, d1);
    const endDate = iso(y2, m2, d2);
    if (endDate < now) continue;

    const ko = titles.filter((t) => t.at < m.index && hasHangul(t.title)).at(-1);
    if (!ko) continue;
    const en = titles.find((t) => t.at > m.index && !hasHangul(t.title));
    const image = images.filter((i) => i.at < ko.at).at(-1)?.src;
    exhibitions.push({
      status: startDate > now ? "upcoming" : "current",
      name: en?.title ?? ko.title,
      nameKo: en ? ko.title : undefined,
      startDate,
      endDate,
      locations: [],
      image,
      // Saved exhibitions and reviews are keyed on url, and every exhibition shares this page.
      url: `${PAGE}#${startDate}`,
    });
  }
  return exhibitions;
}
