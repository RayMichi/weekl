-- Weekl Fix: Einkaufsliste ohne temporäre Tabelle berechnen, und ein Fehler beim
-- Abgleich darf das Speichern des Wochenplans nie mehr verhindern.
-- Im Supabase SQL Editor komplett einfügen und "Run" drücken.

create or replace function public.shopping_wanted(p_household uuid, p_from date)
returns table (plan_key text, name text, amount numeric, unit text, category text, is_bio boolean, recipe_names text[], replaced_from text)
language sql stable security definer set search_path = public
as $$
  with hh as (select * from households where id = p_household),
  ing as (
    select
      i.name as orig,
      i.amount * hh.default_servings::numeric / greatest(r.servings, 1) as amount,
      i.unit, i.category, i.is_bio, r.name as recipe
    from hh
    join meal_plan m on m.household_id = hh.id
    join recipes r on r.id = m.recipe_id
    join recipe_ingredients i on i.recipe_id = r.id
    where m.day >= p_from and m.day < p_from + hh.shopping_days
  ),
  swapped as (
    select ing.*,
      coalesce((
        select s.replacement from substitutions s, hh
        where s.household_id = hh.id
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
      where p.household_id = p_household
        and (lower(s.final_name) = lower(p.name) or lower(s.final_name) like lower(p.name) || ' %')
    )
  )
  select
    lower(final_name) || '|' || lower(unit),
    min(final_name),
    case
      when bool_or(amount is null) then null
      when lower(min(unit)) in ('stk', 'zehe', 'zehen', 'glas', 'gläser', 'pck', 'bund', 'stangen', 'laib', 'dose', 'dosen')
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
  group by lower(final_name), lower(unit)
$$;
revoke execute on function public.shopping_wanted(uuid, date) from public, anon, authenticated;

create or replace function public.sync_shopping_list(p_household uuid default null, p_from date default null)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  hid uuid := coalesce(p_household, my_household_id());
  d_from date := coalesce(p_from, (now() at time zone 'Europe/Berlin')::date);
begin
  if hid is null then raise exception 'Keine Familie'; end if;
  if p_household is not null and auth.uid() is not null and p_household is distinct from my_household_id() then
    raise exception 'Keine Berechtigung';
  end if;

  delete from shopping_items s
  where s.household_id = hid and s.source = 'plan'
    and not exists (select 1 from shopping_wanted(hid, d_from) w where w.plan_key = s.plan_key);

  insert into shopping_items (household_id, source, plan_key, name, amount, unit, category, is_bio, recipe_names, replaced_from)
  select hid, 'plan', w.plan_key, w.name, w.amount, w.unit, w.category, w.is_bio, w.recipe_names, w.replaced_from
  from shopping_wanted(hid, d_from) w
  on conflict (household_id, plan_key) do update set
    name = excluded.name,
    category = excluded.category,
    is_bio = excluded.is_bio,
    recipe_names = excluded.recipe_names,
    replaced_from = excluded.replaced_from,
    done = case when shopping_items.done and coalesce(excluded.amount, 0) > coalesce(shopping_items.amount, 0) then false else shopping_items.done end,
    amount = excluded.amount;
end $$;
revoke execute on function public.sync_shopping_list(uuid, date) from public, anon;
grant execute on function public.sync_shopping_list(uuid, date) to authenticated;

-- Abgleich-Fehler nur als Warnung: der Wochenplan wird trotzdem gespeichert
create or replace function public.trg_sync_shopping()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare hid uuid;
begin
  hid := case when tg_op = 'DELETE' then old.household_id else new.household_id end;
  begin
    perform sync_shopping_list(hid, null);
  exception when others then
    raise warning 'Einkaufsliste konnte nicht abgeglichen werden: %', sqlerrm;
  end;
  return null;
end $$;

-- Einmal für alle Familien abgleichen
do $$
declare h uuid;
begin
  for h in select id from public.households loop
    perform public.sync_shopping_list(h, null);
  end loop;
end $$;
