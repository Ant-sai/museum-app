// Fetches current and upcoming MMCA (National Museum of Modern and Contemporary Art) exhibitions.
//
// The site's list pages load their content from a JSON endpoint, /exhibitions/AjaxExhibitionList.do:
// exhFlag=1 → current, 2 → upcoming; exhLangCd=02 → English entries (separate ids from Korean ones).
// The English list gives name/url/image; the Korean one is matched on venue + dates for names.ko.
const SITE = "https://www.mmca.go.kr";
const API = `${SITE}/exhibitions/AjaxExhibitionList.do`;
const STATUSES = { 1: "current", 2: "upcoming" };
// exhPlaCd → venue. Cheongju (150) is left out: it is not in the Seoul area.
const VENUES = { 130: "MMCA Seoul", 120: "MMCA Deoksugung", 110: "MMCA Gwacheon", 140: "MMCA Children's Museum" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getPage(exhFlag, pageIndex, lang) {
  await sleep(1000); // be polite to the server
  const params = new URLSearchParams({ exhFlag, pageIndex, searchExhPlaCd: "", searchExhCd: "", sort: "" });
  if (lang === "en") params.set("exhLangCd", "02");
  const res = await fetch(`${API}?${params}`, {
    headers: { "User-Agent": "GalleryEventsBot/0.1 (exhibition aggregator)" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} on exhFlag=${exhFlag} page ${pageIndex}`);
  return res.json();
}

async function getAll(exhFlag, lang) {
  const first = await getPage(exhFlag, 1, lang);
  const items = [...first.exhibitionsList];
  for (let p = 2; p <= first.paginationInfo.totalPageCount; p++) {
    items.push(...(await getPage(exhFlag, p, lang)).exhibitionsList);
  }
  return items;
}

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”" };
const decode = (s = "") =>
  s.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n] ?? m)
    .replace(/\s+/g, " ").trim();

const key = (e) => `${e.exhPlaCd}|${e.exhStDt}|${e.exhEdDt}`;
// "… Art II" / "«한국근현대미술 II»" → "II"
const numeral = (title) => title.match(/\b([IVX]+)\W*$/)?.[1];

export async function scrape() {
  const exhibitions = [];
  for (const [flag, status] of Object.entries(STATUSES)) {
    const ko = await getAll(flag, "ko");
    for (const e of await getAll(flag, "en")) {
      const venue = VENUES[e.exhPlaCd];
      if (!venue) continue;
      // Two exhibitions can share venue and dates (e.g. collection I / II): break the tie on the
      // trailing Roman numeral, else omit the Korean name.
      let matches = ko.filter((k) => key(k) === key(e));
      if (matches.length > 1) matches = matches.filter((k) => numeral(k.exhTitle) === numeral(e.exhTitle));
      const names = { en: decode(e.exhTitle) };
      if (matches.length === 1) names.ko = decode(matches[0].exhTitle);
      exhibitions.push({
        status,
        names,
        startDate: e.exhStDt,
        endDate: e.exhEdDt,
        locations: [venue],
        image: e.exhThumbImg ? new URL(e.exhThumbImg, SITE).toString() : undefined,
        url: `${SITE}/eng/exhibitions/exhibitionsDetail.do?exhFlag=${flag}&exhId=${e.exhId}`,
      });
    }
  }
  return exhibitions;
}
