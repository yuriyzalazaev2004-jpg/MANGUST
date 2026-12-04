-- One browser-local random key per day. No IP, name, contact, URL or referrer stored.
create table public.site_daily_visits (
  visit_day date not null default ((now() at time zone 'Europe/Moscow')::date),
  token uuid not null,
  primary key (visit_day, token)
);
alter table public.site_daily_visits enable row level security;
revoke all on public.site_daily_visits from public, anon, authenticated;
grant insert (token) on public.site_daily_visits to anon, authenticated;
grant select (visit_day) on public.site_daily_visits to authenticated;
create policy site_daily_visits_insert_today on public.site_daily_visits
  for insert to anon, authenticated
  with check (visit_day = ((now() at time zone 'Europe/Moscow')::date));
create policy site_daily_visits_organizers_read_day on public.site_daily_visits
  for select to authenticated using ((select public.invite_is_admin()));

create function public.get_site_visits()
returns table (visit_day date, visitors bigint)
language sql stable security invoker set search_path = '' as $$
  with calendar as (
    select (now() at time zone 'Europe/Moscow')::date - n as day
    from generate_series(0, 6) n
    where (select public.invite_is_admin())
  )
  select c.day, count(v.visit_day)
  from calendar c left join public.site_daily_visits v on v.visit_day = c.day
  group by c.day order by c.day desc;
$$;
revoke all on function public.get_site_visits() from public, anon, authenticated;
grant execute on function public.get_site_visits() to authenticated;
comment on table public.site_daily_visits is 'Non-identifying browser-day counter. The application cannot read random tokens.';
