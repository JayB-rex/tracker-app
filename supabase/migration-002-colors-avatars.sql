-- Migration 2: event colours, profile colours, profile photos, descriptions.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once.

-- ---------- Profiles: colour and photo ----------

alter table public.profiles add column if not exists color text;
alter table public.profiles add column if not exists avatar_url text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_color_format') then
    alter table public.profiles add constraint profiles_color_format
      check (color is null or color ~ '^#[0-9a-fA-F]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_name_length') then
    alter table public.profiles add constraint profiles_name_length
      check (display_name is null or char_length(display_name) between 1 and 40);
  end if;
end $$;

-- Give every user a starting colour (picked from a fixed palette by their id)
create or replace function public.default_profile_color(uid uuid) returns text
language sql immutable as $$
  select (array['#3c87f7','#e5484d','#30a46c','#f5a623','#8e4ec6','#12a594','#e93d82','#6e56cf'])
         [1 + abs(hashtext(uid::text)) % 8];
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, color)
  values (new.id, split_part(new.email, '@', 1), public.default_profile_color(new.id))
  on conflict (id) do nothing;
  return new;
end $$;

update public.profiles set color = public.default_profile_color(id) where color is null;

-- ---------- Events: colour and description limits ----------

alter table public.events add column if not exists color text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'events_color_format') then
    alter table public.events add constraint events_color_format
      check (color is null or color ~ '^#[0-9a-fA-F]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'events_notes_length') then
    alter table public.events add constraint events_notes_length
      check (notes is null or char_length(notes) <= 1000);
  end if;
end $$;

-- ---------- Profile photos: storage bucket ----------
-- Photos are publicly viewable by link (so they load in the app), but each
-- person can only upload, replace or delete files in their own folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: read own" on storage.objects;
create policy "avatars: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: upload own" on storage.objects;
create policy "avatars: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: replace own" on storage.objects;
create policy "avatars: replace own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: delete own" on storage.objects;
create policy "avatars: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
