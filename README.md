# 모이 (moi)

Current and upcoming exhibitions in Seoul galleries, as a mobile web app (PWA).

## About the name

Inspired by the Korean word for birdseed, 모이 gathers exhibitions and other cultural experiences as seeds of inspiration—nourishing curiosity and helping us expand our lives through culture.

## Project structure

```
scrapers/          one script per gallery + build.mjs that merges them
app/               Vue 3 + Vite PWA
  public/exhibitions.json   data file read by the app (generated)
.github/workflows/update.yml   daily scrape, commits the data
```

## Galleries

| Gallery | Source |
|---|---|
| Kukje Gallery | JSON API (`/api/exhibitions/current`, `/upcoming`) |
| Gallery Hyundai | JSON API (`POST /exhibition/onview/data`) |
| Whanki Museum | WordPress REST API + detail pages for dates |
| PKM Gallery | HTML (no API) |
| MMCA | JSON endpoint behind the list pages (`/exhibitions/AjaxExhibitionList.do`), Seoul-area venues only |
| Parkseobo Museum | HTML of the hand-edited `/exhibition` page (no API); status derived from dates |
| Museum Hanmi | HTML of the WordPress list `/exhibition/?date=current\|before` (the REST API has no dates), KO + EN |
| Pace Gallery | HTML of `/exhibitions/status/on-view-upcoming/` (all locations), Seoul only |

To add a gallery: create `scrapers/<id>.mjs` exporting `scrape()` that returns
`{ status, names: { en?, ko? }, startDate, endDate, locations, image?, url }[]`, then register it in `scrapers/build.mjs`.
Put each available title directly under its language key; omit a key when that translation is unavailable.
`image` should be the gallery's official exhibition image URL when available.

## Development

```bash
node scrapers/build.mjs   # refresh app/public/exhibitions.json (Node 18+)
cd app
npm install
npm run dev               # http://localhost:5173
```

If a gallery fails, `build.mjs` keeps its previous exhibitions instead of dropping them.

## Deployment

The app is hosted on Vercel, which rebuilds it on every push to `main`.
The GitHub Action runs every day at 06:00 (Seoul time), or on demand from the Actions tab,
and commits `app/public/exhibitions.json` when exhibitions changed, which triggers a Vercel deploy.

One-time Vercel setup (import the GitHub repo):

| Setting | Value |
|---|---|
| Root Directory | `app` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |

## Accounts

Sign-in uses [Supabase Auth](https://supabase.com): email + password, Google and Kakao are built-in
Supabase providers; Naver is not, so `app/api/auth/naver/` (Vercel functions) does the Naver OAuth
and turns it into a Supabase session. Without the Supabase variables the Account tab simply says
accounts are not available.

Setup:

1. Create a Supabase project. In **Authentication > URL Configuration**, set the Site URL to the
   Vercel URL and add it (plus `http://localhost:5173`) to the redirect URLs.
2. Copy `app/.env.example` to `app/.env.local` and fill it; add the same variables in
   **Vercel > Settings > Environment Variables**.
3. **Google**: create an OAuth client in Google Cloud Console (type Web), with redirect URI
   `https://<project>.supabase.co/auth/v1/callback`, then enable Google in Supabase > Authentication > Providers.
4. **Kakao**: create an app on developers.kakao.com, enable Kakao Login, add the same Supabase
   callback as redirect URI, then enable Kakao in Supabase with the REST API key and client secret.
   Email consent (`account_email`) needs a business-verified app; otherwise turn on
   "Allow users without an email" in Supabase's Kakao settings.
5. **Naver**: register an app on developers.naver.com (네이버 로그인, required: email and name), with
   callback URL `https://<your-vercel-domain>/api/auth/naver/callback`, and set `NAVER_CLIENT_ID`,
   `NAVER_CLIENT_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel.

`npm run dev` doesn't run the `/api` functions: use `vercel dev` to try Naver sign-in locally.

## Visit history and reviews

Signed-in users write a review of an exhibition with the pencil on its card in Explore (at least one
photo, plus text); it then appears in the Visit History tab, which can show photos only or photos
with text. Reviews are private to their author. Before first use, run
[`supabase/reviews.sql`](supabase/reviews.sql) once in **Supabase > SQL Editor**: it creates the
`reviews` table, the private `review-photos` storage bucket, and the access rules for both.
