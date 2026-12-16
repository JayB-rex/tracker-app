-- Shared calendar schema for Supabase.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- ---------- Tables ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.calendars (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  invite_code text unique not null default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.calendar_members (
  calendar_id uuid not null references public.calendars on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (calendar_id, user_id)
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  calendar_id uuid not null references public.calendars on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create index if not exists events_calendar_start_idx on public.events (calendar_id, starts_at);
create index if not exists calendar_members_user_idx on public.calendar_members (user_id);

-- ---------- Profiles: auto-create on signup, and backfill existing users ----------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- ---------- Helper functions ----------

-- Is the signed-in user a member of this calendar?
create or replace function public.is_member(cal uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.calendar_members
    where calendar_id = cal and user_id = auth.uid()
  );
$$;

-- Does the signed-in user share any calendar with this user?
create or replace function public.shares_calendar_with(other uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (
    select 1
    from public.calendar_members a
    join public.calendar_members b on a.calendar_id = b.calendar_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- Create a calendar and become its owner in one step
create or replace function public.create_calendar(cal_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into public.calendars (name) values (cal_name) returning id into new_id;
  insert into public.calendar_members (calendar_id, user_id, role)
  values (new_id, auth.uid(), 'owner');
  return new_id;
end $$;

-- Join a calendar with its invite code
create or replace function public.join_calendar(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cal uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into cal from public.calendars where invite_code = lower(trim(code));
  if cal is null then raise exception 'Invalid invite code'; end if;
  insert into public.calendar_members (calendar_id, user_id)
  values (cal, auth.uid()) on conflict do nothing;
  return cal;
end $$;

-- Only signed-in users may call these
revoke execute on function public.is_member(uuid) from public, anon;
revoke execute on function public.shares_calendar_with(uuid) from public, anon;
revoke execute on function public.create_calendar(text) from public, anon;
revoke execute on function public.join_calendar(text) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.shares_calendar_with(uuid) to authenticated;
grant execute on function public.create_calendar(text) to authenticated;
grant execute on function public.join_calendar(text) to authenticated;

-- ---------- Table permissions (signed-in users only, nothing for anon) ----------

revoke all on public.profiles, public.calendars, public.calendar_members, public.events from anon;
revoke all on public.profiles, public.calendars, public.calendar_members, public.events from authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.calendars to authenticated;
grant select, delete on public.calendar_members to authenticated;
grant select, insert, update, delete on public.events to authenticated;

-- ---------- Row Level Security ----------

alter table public.profiles enable row level security;
alter table public.calendars enable row level security;
alter table public.calendar_members enable row level security;
alter table public.events enable row level security;

drop policy if exists "read own and fellow members profiles" on public.profiles;
create policy "read own and fellow members profiles" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_calendar_with(id));

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "members see their calendars" on public.calendars;
create policy "members see their calendars" on public.calendars
  for select to authenticated using (public.is_member(id));

drop policy if exists "members see fellow members" on public.calendar_members;
create policy "members see fellow members" on public.calendar_members
  for select to authenticated using (public.is_member(calendar_id));

drop policy if exists "leave a calendar" on public.calendar_members;
create policy "leave a calendar" on public.calendar_members
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "members read events" on public.events;
create policy "members read events" on public.events
  for select to authenticated using (public.is_member(calendar_id));

drop policy if exists "members add events" on public.events;
create policy "members add events" on public.events
  for insert to authenticated
  with check (public.is_member(calendar_id) and created_by = auth.uid());

drop policy if exists "members edit events" on public.events;
create policy "members edit events" on public.events
  for update to authenticated
  using (public.is_member(calendar_id))
  with check (public.is_member(calendar_id));

drop policy if exists "members delete events" on public.events;
create policy "members delete events" on public.events
  for delete to authenticated using (public.is_member(calendar_id));

-- ---------- Live updates across devices ----------

alter table public.events replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
end $$;
