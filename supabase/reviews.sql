-- Visit reviews: run once in Supabase > SQL Editor.
-- Each review belongs to one user, who alone can read, add or delete it.

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  exhibition_url text not null,
  exhibition_name text not null,
  gallery_name text not null,
  visited_on date not null default current_date,
  body text not null default '',
  -- Paths in the review-photos bucket, "<user id>/<file>"; at least one is required.
  photos text[] not null check (cardinality(photos) between 1 and 6),
  created_at timestamptz not null default now()
);

create index if not exists reviews_user_visited on public.reviews (user_id, visited_on desc);

alter table public.reviews enable row level security;

create policy "Read own reviews" on public.reviews
  for select to authenticated using (user_id = auth.uid());
create policy "Add own reviews" on public.reviews
  for insert to authenticated with check (user_id = auth.uid());
create policy "Update own reviews" on public.reviews
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Delete own reviews" on public.reviews
  for delete to authenticated using (user_id = auth.uid());

-- Private bucket: photos are shown through short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Each user works only in the folder named after their id.
create policy "Read own review photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'review-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Upload own review photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'review-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Delete own review photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'review-photos' and (storage.foldername(name))[1] = auth.uid()::text);
