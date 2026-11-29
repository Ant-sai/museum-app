// Files starting with "_" are not deployed as Vercel functions.

export function appOrigin(req) {
  const proto = req.headers["x-forwarded-proto"] ?? "https";
  return `${proto}://${req.headers.host}`;
}
