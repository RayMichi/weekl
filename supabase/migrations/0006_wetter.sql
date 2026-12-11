-- Weekl 0006: Ort für die Wetteranzeige (gilt für die ganze Familie)
alter table public.households
  add column if not exists weather_place text,
  add column if not exists weather_lat double precision,
  add column if not exists weather_lon double precision;

-- Rechte auf households gelten schon für die ganze Tabelle, trotzdem sicherheitshalber:
grant select, update on public.households to authenticated;
