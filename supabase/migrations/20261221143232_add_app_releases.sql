-- Publish only after the build is available. Set store_url to its official listing.
create table public.app_releases (
  platform text primary key check (platform in ('android', 'ios')),
  version text not null check (version ~ '^[0-9]{1,6}[.][0-9]{1,6}[.][0-9]{1,6}$'),
  store_url text check (
    (platform = 'android' and store_url like 'https://play.google.com/store/apps/details?id=%')
    or (platform = 'ios' and store_url like 'https://apps.apple.com/%')
  )
);
alter table public.app_releases enable row level security;
revoke all on public.app_releases from public, anon, authenticated;
grant select on public.app_releases to anon, authenticated;
create policy "Read release versions" on public.app_releases
  for select to anon, authenticated using (true);

insert into public.app_releases (platform, version)
values ('android', '1.0.0'), ('ios', '1.0.0');

