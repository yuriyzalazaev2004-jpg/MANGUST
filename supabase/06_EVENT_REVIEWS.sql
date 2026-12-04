-- Public submissions are held for moderation. No phone, email or IP is stored here.
create table public.event_reviews (
    id uuid primary key default gen_random_uuid(),
    event_slug text not null check (event_slug in ('dabro-2026-12-03', 'project')),
    display_name text not null check (char_length(btrim(display_name)) between 2 and 80),
    body text not null check (char_length(btrim(body)) between 10 and 1500),
    consent_to_publish boolean not null check (consent_to_publish),
    status text not null default 'pending' check (status in ('pending', 'published', 'hidden')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    reviewed_at timestamptz
);

alter table public.event_reviews enable row level security;
revoke all on public.event_reviews from public, anon, authenticated;
grant select (id, event_slug, display_name, body, status, created_at) on public.event_reviews to anon;
grant select (id, event_slug, display_name, body, status, created_at, updated_at, reviewed_at) on public.event_reviews to authenticated;
grant insert (event_slug, display_name, body, consent_to_publish) on public.event_reviews to anon, authenticated;
grant update (status) on public.event_reviews to authenticated;

create policy reviews_read_published on public.event_reviews
  for select to anon, authenticated using (status = 'published');
create policy reviews_submit_pending on public.event_reviews
  for insert to anon, authenticated with check (status = 'pending' and consent_to_publish);
create policy reviews_organizers_read on public.event_reviews
  for select to authenticated using ((select public.invite_is_admin()));
create policy reviews_organizers_moderate on public.event_reviews
  for update to authenticated using ((select public.invite_is_admin()))
  with check ((select public.invite_is_admin()));

create index event_reviews_visibility_date_idx
  on public.event_reviews (status, created_at desc);
create index event_reviews_event_date_idx
  on public.event_reviews (event_slug, created_at desc);
-- Reject repeated submissions of the same normalized name/text for an event.
create unique index event_reviews_duplicate_guard_idx
  on public.event_reviews (event_slug, md5(lower(btrim(display_name)) || ':' || lower(btrim(body))));

create function public.event_reviews_set_timestamps()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    new.reviewed_at := case when new.status = 'pending' then null else now() end;
  end if;
  return new;
end;
$$;
revoke all on function public.event_reviews_set_timestamps() from public, anon, authenticated;
create trigger event_reviews_set_timestamps before update on public.event_reviews
  for each row execute function public.event_reviews_set_timestamps();

comment on table public.event_reviews is 'Publicly authored event feedback, visible publicly only after organizer moderation.';
