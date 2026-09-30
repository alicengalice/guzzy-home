create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role = 'admin'),
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  external_id text not null,
  title text not null,
  media_type text not null check (media_type in ('movie', 'series')),
  status text not null check (status in ('watchlist', 'watching', 'watched')),
  release_year text,
  poster_url text,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, external_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  due_date date not null,
  category text not null check (category in ('House chores', 'Grocery trip', 'Admin & operations')),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index household_members_user_id_idx on public.household_members(user_id);
create index media_items_household_id_idx on public.media_items(household_id);
create index tasks_household_id_due_date_idx on public.tasks(household_id, due_date);
create index notes_household_id_created_at_idx on public.notes(household_id, created_at desc);

create schema if not exists private;

create function private.user_household_ids()
returns setof uuid
language sql
security definer
set search_path = ''
stable
as $$
  select household_id from public.household_members
  where user_id = (select auth.uid())
$$;

revoke all on function private.user_household_ids() from public;
grant usage on schema private to authenticated;
grant execute on function private.user_household_ids() to authenticated;

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.media_items enable row level security;
alter table public.tasks enable row level security;
alter table public.notes enable row level security;

revoke all on table public.profiles, public.households, public.household_members, public.media_items, public.tasks, public.notes from anon, authenticated;
grant select, insert, update, delete on table public.profiles, public.households, public.household_members, public.media_items, public.tasks, public.notes to authenticated;

create policy "Users manage their own profile" on public.profiles for all to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Members read households" on public.households for select to authenticated using (id in (select private.user_household_ids()));
create policy "Members read membership" on public.household_members for select to authenticated using (household_id in (select private.user_household_ids()));

create policy "Members manage media" on public.media_items for all to authenticated using (household_id in (select private.user_household_ids())) with check (household_id in (select private.user_household_ids()));
create policy "Members manage tasks" on public.tasks for all to authenticated using (household_id in (select private.user_household_ids())) with check (household_id in (select private.user_household_ids()));
create policy "Members manage notes" on public.notes for all to authenticated using (household_id in (select private.user_household_ids())) with check (household_id in (select private.user_household_ids()));

create function public.initialize_household(display_name text, household_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_household_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required';
  end if;

  insert into public.profiles (id, display_name)
  values (current_user_id, left(trim(display_name), 80))
  on conflict (id) do nothing;

  select household_id into current_household_id
  from public.household_members
  where user_id = current_user_id
  limit 1;

  if current_household_id is null then
    insert into public.households (name)
    values (left(trim(household_name), 80))
    returning id into current_household_id;

    insert into public.household_members (household_id, user_id)
    values (current_household_id, current_user_id);
  end if;

  return current_household_id;
end;
$$;

revoke all on function public.initialize_household(text, text) from public;
grant execute on function public.initialize_household(text, text) to authenticated;