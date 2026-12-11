# Weekl

Familien-Wochenplaner: Abendessen pro Tag, automatische Einkaufsliste, Kalender. Läuft als Web-App (PWA) im Browser und lässt sich am iPhone über „Teilen → Zum Home-Bildschirm“ installieren.

## Lokal starten

```bash
npm install
npm run dev      # http://localhost:5173 (auch im WLAN erreichbar, Adresse steht im Terminal)
npm run build    # Produktions-Build nach dist/
npm run preview  # Build lokal ansehen
```

## Supabase einrichten

1. `supabase/migrations/0001_familie.sql` im Supabase-Dashboard unter **SQL Editor** ausführen.
2. Unter **Authentication → Emails → Magic Link** den Code `{{ .Token }}` in die Mail aufnehmen (Login läuft per Code, weil die iPhone-Home-Bildschirm-App Links aus Mails nicht öffnen kann).
3. Den **Publishable Key** (Project Settings → API Keys) als `VITE_SUPABASE_PUBLISHABLE_KEY` hinterlegen: lokal in `.env.local`, online in Vercel unter Settings → Environment Variables.

## Stand

Phase 2 von 7 (siehe Bauplan): Login per E-Mail-Code, Familie anlegen oder per Einladungscode beitreten, Akzentfarbe pro Person live über alle Geräte synchronisiert. Rezepte und Einkaufsliste folgen ab Phase 3.
