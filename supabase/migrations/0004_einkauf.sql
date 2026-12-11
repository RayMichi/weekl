-- Weekl Phase 4: Automatische Einkaufsliste, Vorrat, Qualitätsregeln
-- Im Supabase SQL Editor komplett einfügen und "Run" drücken.

alter table public.households
  add column if not exists shopping_days int not null default 7 check (shopping_days between 1 and 14);
grant update (shopping_days) on public.households to authenticated;

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade default public.my_household_id(),
  source text not null default 'manual' check (source in ('plan', 'manual')),
  plan_key text,                      -- bei source = 'plan': lower(name)|einheit
  name text not null check (char_length(name) between 1 and 120),
  amount numeric,
  unit text not null default '',
  category text not null default 'Sonstiges',
  is_bio boolean not null default false,
  recipe_names text[] not null default '{}',
  replaced_from text,                 -- Originalzutat, falls durch eine Qualitätsregel ersetzt
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  unique (household_id, plan_key)
);
create index if not exists shopping_items_household_idx on public.shopping_items(household_id);

create table if not exists public.pantry_items (
  household_id uuid not null references public.households(id) on delete cascade default public.my_household_id(),
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (household_id, name)
);

create table if not exists public.substitutions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade default public.my_household_id(),
  rule text not null default 'other' check (rule in ('no_wheat', 'low_sugar', 'other')),
  match text not null check (char_length(match) between 2 and 60),  -- Teilwort, ohne Groß/klein
  replacement text not null check (char_length(replacement) between 1 and 120),
  unique (household_id, match)
);

alter table public.shopping_items enable row level security;
alter table public.pantry_items enable row level security;
alter table public.substitutions enable row level security;

do $$
declare t text;
begin
  foreach t in array array['shopping_items', 'pantry_items', 'substitutions'] loop
    execute format('drop policy if exists "Familie: alles" on public.%I', t);
    execute format('create policy "Familie: alles" on public.%I for all to authenticated using (household_id = public.my_household_id()) with check (household_id = public.my_household_id())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Standardwerte für eine Familie (Vorrat + Tauschregeln)
create or replace function public.seed_shopping_defaults(p_household uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  insert into pantry_items (household_id, name)
  select p_household, n from unnest(array[
    'Olivenöl', 'Rapsöl', 'Gemüsebrühe', 'Salz', 'Pfeffer', 'Paprikapulver edelsüß', 'Currypulver',
    'Kreuzkümmel', 'Kräuter der Provence', 'Chili- und Kreuzkümmelpulver'
  ]) as n
  on conflict do nothing;

  insert into substitutions (household_id, rule, match, replacement)
  values
    (p_household, 'no_wheat', 'weizenmehl', 'Dinkelmehl Type 630'),
    (p_household, 'no_wheat', 'mehl type 405', 'Dinkelmehl Type 630'),
    (p_household, 'no_wheat', 'hartweizen', 'Dinkelnudeln'),
    (p_household, 'no_wheat', 'paniermehl', 'Dinkel-Paniermehl'),
    (p_household, 'no_wheat', 'semmelbrösel', 'Dinkel-Paniermehl'),
    (p_household, 'no_wheat', 'toastbrot', 'Dinkel-Vollkornbrot'),
    (p_household, 'no_wheat', 'weizentortilla', 'Maistortillas'),
    (p_household, 'low_sugar', 'apfelmus', 'Apfelmus ungesüßt'),
    (p_household, 'low_sugar', 'ketchup', 'Ketchup ohne Zuckerzusatz'),
    (p_household, 'low_sugar', 'fruchtjoghurt', 'Naturjoghurt'),
    (p_household, 'low_sugar', 'weißer zucker', 'Kokosblütenzucker (sparsam)')
  on conflict do nothing;
end $$;
revoke execute on function public.seed_shopping_defaults(uuid) from public, anon, authenticated;

-- Kernstück: Einkaufsliste aus dem Wochenplan neu berechnen
create or replace function public.sync_shopping_list(p_household uuid default null, p_from date default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  hid uuid := coalesce(p_household, my_household_id());
  hh households;
  d_from date := coalesce(p_from, (now() at time zone 'Europe/Berlin')::date);
begin
  if hid is null then raise exception 'Keine Familie'; end if;
  -- Aufrufe von außen nur für die eigene Familie
  if p_household is not null and auth.uid() is not null and p_household is distinct from my_household_id() then
    raise exception 'Keine Berechtigung';
  end if;
  select * into hh from households where id = hid;

  create temp table if not exists _wanted (
    plan_key text primary key, name text, amount numeric, unit text, category text,
    is_bio boolean, recipe_names text[], replaced_from text
  ) on commit drop;
  delete from _wanted;

  insert into _wanted
  with ing as (
    select
      i.name as orig,
      i.amount * hh.default_servings::numeric / greatest(r.servings, 1) as amount,
      i.unit, i.category, i.is_bio, r.name as recipe
    from meal_plan m
    join recipes r on r.id = m.recipe_id
    join recipe_ingredients i on i.recipe_id = r.id
    where m.household_id = hid
      and m.day >= d_from and m.day < d_from + hh.shopping_days
  ),
  swapped as (
    select ing.*,
      coalesce((
        select s.replacement from substitutions s
        where s.household_id = hid
          and lower(ing.orig) like '%' || lower(s.match) || '%'
          and lower(ing.orig) <> lower(s.replacement)
          and (s.rule = 'other' or (s.rule = 'no_wheat' and hh.no_wheat) or (s.rule = 'low_sugar' and hh.low_sugar))
        order by length(s.match) desc limit 1
      ), ing.orig) as final_name
    from ing
  ),
  filtered as (
    select * from swapped s
    where not exists (
      select 1 from pantry_items p
      where p.household_id = hid
        and (lower(s.final_name) = lower(p.name) or lower(s.final_name) like lower(p.name) || ' %')
    )
  )
  select
    lower(final_name) || '|' || lower(unit) as plan_key,
    min(final_name),
    case
      when bool_or(amount is null) then null
      when lower(unit) in ('stk', 'zehe', 'zehen', 'glas', 'gläser', 'pck', 'bund', 'stangen', 'laib', 'dose', 'dosen')
        then ceil(sum(amount))
      when sum(amount) >= 10 then round(sum(amount))
      else round(sum(amount), 1)
    end,
    min(unit),
    min(category),
    bool_or(is_bio),
    array_agg(distinct recipe order by recipe),
    nullif(string_agg(distinct case when lower(orig) <> lower(final_name) then orig end, ', '), '')
  from filtered
  group by lower(final_name), lower(unit);

  -- Nicht mehr benötigte, noch offene Plan-Artikel entfernen; erledigte bleiben bis sie rausfallen
  delete from shopping_items s
  where s.household_id = hid and s.source = 'plan'
    and not exists (select 1 from _wanted w where w.plan_key = s.plan_key);

  insert into shopping_items (household_id, source, plan_key, name, amount, unit, category, is_bio, recipe_names, replaced_from)
  select hid, 'plan', w.plan_key, w.name, w.amount, w.unit, w.category, w.is_bio, w.recipe_names, w.replaced_from
  from _wanted w
  on conflict (household_id, plan_key) do update set
    name = excluded.name,
    category = excluded.category,
    is_bio = excluded.is_bio,
    recipe_names = excluded.recipe_names,
    replaced_from = excluded.replaced_from,
    -- Wurde mehr nötig als schon abgehakt, wieder öffnen
    done = case when shopping_items.done and coalesce(excluded.amount, 0) > coalesce(shopping_items.amount, 0) then false else shopping_items.done end,
    amount = excluded.amount;
end $$;
revoke execute on function public.sync_shopping_list(uuid, date) from public, anon;
grant execute on function public.sync_shopping_list(uuid, date) to authenticated;

-- Automatisch nach jeder Änderung am Wochenplan, Vorrat oder an den Regeln
create or replace function public.trg_sync_shopping()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare hid uuid;
begin
  hid := coalesce((case when tg_op = 'DELETE' then old.household_id else new.household_id end), null);
  perform sync_shopping_list(hid, null);
  return null;
end $$;

drop trigger if exists sync_shopping_on_plan on public.meal_plan;
create trigger sync_shopping_on_plan after insert or update or delete on public.meal_plan
  for each row execute function public.trg_sync_shopping();
drop trigger if exists sync_shopping_on_pantry on public.pantry_items;
create trigger sync_shopping_on_pantry after insert or update or delete on public.pantry_items
  for each row execute function public.trg_sync_shopping();

-- Neue Familien bekommen Rezepte, Vorrat und Regeln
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
  perform seed_starter_recipes(new_id);
  perform seed_shopping_defaults(new_id);
  return new_id;
end $$;

-- Bestehende Familien (eure)
do $$
declare h uuid;
begin
  for h in select id from public.households loop
    perform public.seed_shopping_defaults(h);
    perform public.sync_shopping_list(h, null);
  end loop;
end $$;

do $$ begin alter publication supabase_realtime add table public.shopping_items; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.pantry_items; exception when duplicate_object then null; end $$;
