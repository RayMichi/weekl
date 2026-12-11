-- Weekl 0007: Termine und Familienmitglieder ohne eigenen Zugang (Phase 7)

-- Alle Personen der Familie: App-Nutzer (user_id gesetzt) und z. B. Kinder ohne Zugang
create table if not exists public.family_people (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade default public.my_household_id(),
  name text not null check (length(trim(name)) between 1 and 40),
  color text not null default '#2E6B4E',
  user_id uuid unique,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists family_people_household on public.family_people (household_id);

-- Bestehende App-Nutzer übernehmen
insert into public.family_people (household_id, name, color, user_id, position)
select m.household_id, m.display_name, m.color, m.user_id, row_number() over (partition by m.household_id order by m.joined_at)
from public.household_members m
where not exists (select 1 from public.family_people p where p.user_id = m.user_id);

-- Wer neu beitritt, steht automatisch auch in der Personenliste
create or replace function public.trg_member_person() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  begin
    insert into family_people (household_id, name, color, user_id, position)
    values (new.household_id, new.display_name, new.color, new.user_id,
            coalesce((select max(position) + 1 from family_people where household_id = new.household_id), 0))
    on conflict (user_id) do nothing;
  exception when others then
    raise warning 'Person für Mitglied nicht angelegt: %', sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists member_person on public.household_members;
create trigger member_person after insert on public.household_members
  for each row execute function public.trg_member_person();

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade default public.my_household_id(),
  title text not null check (length(trim(title)) between 1 and 120),
  day date not null,
  end_day date,                -- nur bei mehrtägigen, ganztägigen Terminen (z. B. Urlaub)
  start_time time,             -- leer = ganztägig
  end_time time,
  participants uuid[] not null default '{}',  -- family_people.id; leer = ganze Familie
  repeat text not null default 'none' check (repeat in ('none', 'weekly', 'monthly', 'yearly')),
  repeat_until date,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_day is null or end_day >= day)
);
create index if not exists events_household_day on public.events (household_id, day);

alter table public.family_people enable row level security;
alter table public.events enable row level security;
do $$
declare t text;
begin
  foreach t in array array['family_people', 'events'] loop
    execute format('drop policy if exists "Familie: alles" on public.%I', t);
    execute format('create policy "Familie: alles" on public.%I for all to authenticated using (household_id = public.my_household_id()) with check (household_id = public.my_household_id())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

do $$ begin alter publication supabase_realtime add table public.family_people; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.events; exception when duplicate_object then null; end $$;

-- Einzelne Termine einer Serie auslassen (gelöscht oder separat geändert)
alter table public.events add column if not exists exceptions date[] not null default '{}';
