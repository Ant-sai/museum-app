// All galleries are in Seoul (or follow its calendar), so "today" is Seoul's date.
export const todaySeoul = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });

const padMonthPart = (value) => String(value).padStart(2, "0");

/** Shift a YYYY-MM month key using UTC so local timezone changes cannot affect it. */
export function shiftIsoMonth(isoMonth, offset) {
  const [year, month] = isoMonth.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + offset, 1));
  return `${shifted.getUTCFullYear()}-${padMonthPart(shifted.getUTCMonth() + 1)}`;
}

/** Format a YYYY-MM month key in the requested locale. */
export function formatMonthLabel(isoMonth, locale = "en-GB") {
  return new Date(`${isoMonth}-01T00:00:00Z`).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Build leading blank and date cells; padToWeeks adds trailing blanks to complete each week. */
export function calendarMonthCells(isoMonth, { padToWeeks = false } = {}) {
  const [year, month] = isoMonth.split("-").map(Number);
  const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cellCount = padToWeeks ? Math.ceil((offset + daysInMonth) / 7) * 7 : offset + daysInMonth;

  return Array.from({ length: cellCount }, (_, index) => {
    const day = index - offset + 1;
    if (day < 1 || day > daysInMonth) return { key: `blank-${index}`, date: null, day: null };
    const date = `${isoMonth}-${padMonthPart(day)}`;
    return { key: date, date, day };
  });
}

const DAY = 86_400_000;
const toUtc = (iso) => Date.parse(`${iso}T00:00:00Z`);
export const daysBetween = (fromIso, toIso) => Math.round((toUtc(toIso) - toUtc(fromIso)) / DAY);

/**
 * The data file is generated once a day: recompute the status from the dates so an
 * exhibition that opened or closed since then is classified correctly.
 */
export function statusOf(e, today = todaySeoul()) {
  if (e.endDate && e.endDate < today) return "past";
  if (e.startDate) return e.startDate > today ? "upcoming" : "current";
  return e.status;
}

const fmt = (iso, opts, locale = "en-GB") =>
  new Date(toUtc(iso)).toLocaleDateString(locale, { timeZone: "UTC", ...opts });

/** "2026-08-28" + "2026-10-31" → "28 Aug – 31 Oct 2026" */
export function formatRange(start, end, locale = "en") {
  if (!start || !end) return null;
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const from = fmt(start, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }, locale);
  return `${from} – ${fmt(end, { day: "numeric", month: "short", year: "numeric" }, locale)}`;
}

export function formatCardRange(start, end, locale = "en") {
  if (!start || !end) return null;
  const compact = (iso) => `${iso.slice(0, 4)}.${iso.slice(5, 7)}.${iso.slice(8, 10)}`;
  const finish = start.slice(0, 4) === end.slice(0, 4)
    ? `${end.slice(5, 7)}.${end.slice(8, 10)}`
    : compact(end);
  return `${compact(start)} — ${finish}`;
}

/** Return a translation key and parameters for the short hint shown on each card. */
export function countdown(e, today = todaySeoul()) {
  const status = statusOf(e, today);
  if (status === "current" && e.endDate) {
    const left = daysBetween(today, e.endDate);
    if (left === 0) return { key: "dates.lastDay", params: {} };
    if (left > 14) return null;
    return { key: left === 1 ? "dates.dayLeft" : "dates.daysLeft", params: { count: left } };
  }
  if (status === "upcoming" && e.startDate) {
    const until = daysBetween(today, e.startDate);
    if (until === 1) return { key: "dates.opensTomorrow", params: {} };
    return { key: "dates.opensInDays", params: { count: until } };
  }
  return null;
}

/** "2026-08-28" → "28 August 2026" */
export const formatDay = (iso, locale = "en-GB") =>
  new Date(toUtc(iso)).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
