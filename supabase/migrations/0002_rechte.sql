-- Weekl: Leserechte für angemeldete Nutzer ausdrücklich setzen.
-- (Neuere Supabase-Projekte geben neue Tabellen nicht mehr automatisch frei.)
-- Wer was sehen darf, regeln weiterhin die Zugriffsregeln (RLS) aus 0001.
grant usage on schema public to authenticated;
grant select on public.households, public.household_members, public.household_invites to authenticated;
grant update (name) on public.households to authenticated;
grant update (display_name, color, accent) on public.household_members to authenticated;
