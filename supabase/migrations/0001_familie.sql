-- Weekl Phase 2: Haushalt (Familie), Mitglieder, Einladungscodes
-- Im Supabase-Dashboard unter "SQL Editor" komplett einfügen und "Run" drücken.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  color text not null default '#0066CC',
  accent text not null default 'blau',
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id),
  unique (user_id) -- jede Person gehört zu genau einer Familie
);

create table if not exists public.household_invites (
  code text primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users(id),
  used_at timestamptz
);

-- Hilfsfunktion: Haushalt der angemeldeten Person
create or replace function public.my_household_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select household_id from public.household_members where user_id = auth.uid()
$$;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;

drop policy if exists "eigene Familie lesen" on public.households;
create policy "eigene Familie lesen" on public.households
  for select to authenticated using (id = public.my_household_id());

drop policy if exists "eigene Familie umbenennen" on public.households;
create policy "eigene Familie umbenennen" on public.households
  for update to authenticated using (id = public.my_household_id()) with check (id = public.my_household_id());

drop policy if exists "Mitglieder der eigenen Familie lesen" on public.household_members;
create policy "Mitglieder der eigenen Familie lesen" on public.household_members
  for select to authenticated using (household_id = public.my_household_id());

drop policy if exists "eigenes Profil ändern" on public.household_members;
create policy "eigenes Profil ändern" on public.household_members
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and household_id = public.my_household_id());

drop policy if exists "Einladungen der eigenen Familie lesen" on public.household_invites;
create policy "Einladungen der eigenen Familie lesen" on public.household_invites
  for select to authenticated using (household_id = public.my_household_id());

-- Rollen und Haushalt dürfen über das Profil-Update nicht verändert werden
revoke update on public.household_members from authenticated;
grant update (display_name, color, accent) on public.household_members to authenticated;
revoke update on public.households from authenticated;
grant update (name) on public.households to authenticated;

-- Familie anlegen (nur wenn man noch in keiner ist)
create or replace function public.create_household(p_name text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then
    raise exception 'Du bist schon in einer Familie';
  end if;
  insert into households (name) values (trim(p_name)) returning id into new_id;
  insert into household_members (household_id, user_id, display_name, role)
    values (new_id, auth.uid(), trim(p_display_name), 'owner');
  return new_id;
end $$;

-- Einladungscode erzeugen (6 Zeichen, ohne verwechselbare Zeichen)
create or replace function public.create_invite()
returns text
language plpgsql security definer set search_path = public
as $$
declare
  hid uuid := my_household_id();
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  new_code text;
begin
  if hid is null then raise exception 'Keine Familie'; end if;
  loop
    new_code := '';
    for i in 1..6 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from household_invites where code = new_code);
  end loop;
  insert into household_invites (code, household_id, created_by) values (new_code, hid, auth.uid());
  return new_code;
end $$;

-- Mit Code beitreten
create or replace function public.join_household(p_code text, p_display_name text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare inv household_invites;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then
    raise exception 'Du bist schon in einer Familie';
  end if;
  select * into inv from household_invites
    where code = upper(trim(p_code)) and used_at is null and expires_at > now()
    for update;
  if not found then raise exception 'Code ungültig oder abgelaufen'; end if;
  insert into household_members (household_id, user_id, display_name, color)
    values (inv.household_id, auth.uid(), trim(p_display_name), '#7A4FB5');
  update household_invites set used_by = auth.uid(), used_at = now() where code = inv.code;
  return inv.household_id;
end $$;

revoke execute on function public.create_household(text, text) from public, anon;
revoke execute on function public.create_invite() from public, anon;
revoke execute on function public.join_household(text, text) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.my_household_id() to authenticated;

-- Live-Sync für Profiländerungen (z. B. Akzentfarbe)
do $$ begin
  alter publication supabase_realtime add table public.household_members;
exception when duplicate_object then null; end $$;
