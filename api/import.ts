// Vercel-Funktion: Rezept von einer Webseite auslesen (schema.org/Recipe als JSON-LD).
// Läuft auf dem Server, weil Browser fremde Seiten aus Sicherheitsgründen nicht direkt lesen dürfen.
// Nur für angemeldete Weekl-Nutzer, damit die Funktion kein offener Proxy ist.

import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? 'https://nkglauolmhbzkuyssker.supabase.co'
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_t8rnFUsDHZ_QwXo_9YdsFw_CwwAlxhx'
const MAX_BYTES = 3_000_000

type Req = { method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown }
type Res = { status: (n: number) => Res; json: (b: unknown) => void; setHeader: (k: string, v: string) => void }

export type ParsedIngredient = { amount: number | null; unit: string; name: string; raw: string }
export type ImportedRecipe = {
  name: string
  servings: number | null
  minutes: number | null
  ingredients: ParsedIngredient[]
  steps: string[]
  image: string | null
  url: string
}

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Nur POST' })
  try {
    const auth = String(req.headers.authorization ?? '')
    if (!(await signedIn(auth))) return res.status(401).json({ error: 'Bitte melde dich an.' })
    const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as { url?: string } | undefined
    const url = await safeUrl(body?.url ?? '')
    const html = await fetchPage(url)
    const recipe = extractRecipe(html, url.toString())
    if (!recipe) return res.status(422).json({ error: 'Auf dieser Seite habe ich kein Rezept gefunden. Viele große Rezeptseiten funktionieren, kleine Blogs manchmal nicht.' })
    return res.status(200).json(recipe)
  } catch (e) {
    return res.status(400).json({ error: e instanceof Error ? e.message : 'Unbekannter Fehler' })
  }
}

async function signedIn(auth: string): Promise<boolean> {
  if (!auth.startsWith('Bearer ')) return false
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: SUPABASE_KEY } })
  return r.ok
}

function privateIp(ip: string): boolean {
  if (ip.includes(':')) {
    const v = ip.toLowerCase()
    if (v.startsWith('::ffff:')) return privateIp(v.slice(7))
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')
  }
  const [a, b] = ip.split('.').map(Number)
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
}

/** Nur öffentliche http(s)-Adressen, keine internen Netze. */
async function safeUrl(input: string): Promise<URL> {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    throw new Error('Das sieht nicht nach einem Link aus.')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Nur http- und https-Links gehen.')
  const host = url.hostname
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((x) => x.address)
  if (ips.length === 0) throw new Error('Diese Seite gibt es nicht.')
  if (ips.some(privateIp)) throw new Error('Dieser Link ist nicht erlaubt.')
  return url
}

async function fetchPage(url: URL, hops = 0): Promise<string> {
  const r = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; WeeklRecipeImport/1.0)',
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'de-DE,de;q=0.9,en;q=0.5',
    },
  })
  if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
    if (hops > 4) throw new Error('Zu viele Weiterleitungen.')
    return fetchPage(await safeUrl(new URL(r.headers.get('location')!, url).toString()), hops + 1)
  }
  if (!r.ok) throw new Error(`Die Seite antwortet nicht richtig (Fehler ${r.status}).`)
  const reader = r.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > MAX_BYTES) break
    chunks.push(value)
  }
  return new TextDecoder('utf-8').decode(Buffer.concat(chunks))
}

// ---------- Auslesen ----------

type Json = string | number | boolean | null | Json[] | { [k: string]: Json }

function findRecipe(node: Json): Record<string, Json> | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n)
      if (r) return r
    }
    return null
  }
  if (node && typeof node === 'object') {
    const t = node['@type']
    const types = Array.isArray(t) ? t : [t]
    if (types.some((x) => typeof x === 'string' && x.toLowerCase() === 'recipe')) return node
    for (const key of ['@graph', 'mainEntity', 'itemListElement']) {
      if (node[key]) {
        const r = findRecipe(node[key])
        if (r) return r
      }
    }
  }
  return null
}

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim()

const text = (v: Json | undefined): string => (typeof v === 'string' ? decode(v) : typeof v === 'number' ? String(v) : '')

/** ISO-Dauer wie PT1H30M → Minuten. */
function minutes(v: Json | undefined): number | null {
  const m = typeof v === 'string' ? v.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i) : null
  if (!m) return null
  const total = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  return total > 0 ? total : null
}

function steps(v: Json | undefined): string[] {
  if (!v) return []
  if (typeof v === 'string') return decode(v.replace(/<\/(p|li)>|<br\s*\/?>/gi, '\n')).split(/\n|(?<=\.)\s{2,}/).map((s) => s.trim()).filter(Boolean)
  if (Array.isArray(v)) return v.flatMap((x) => steps(x))
  if (typeof v === 'object') {
    if (v.itemListElement) return steps(v.itemListElement)
    return [text(v.text) || text(v.name)].filter(Boolean)
  }
  return []
}

function image(v: Json | undefined): string | null {
  if (!v) return null
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return image(v[0])
  if (typeof v === 'object') return text(v.url) || null
  return null
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }
const UNITS: [RegExp, string][] = [
  [/^(g|gr|gramm)\.?$/i, 'g'],
  [/^(kg|kilo)\.?$/i, 'kg'],
  [/^(ml)\.?$/i, 'ml'],
  [/^(l|liter)\.?$/i, 'l'],
  [/^(cl)\.?$/i, 'cl'],
  [/^(el|essl\.?|esslöffel|tbsp|tablespoons?)\.?$/i, 'EL'],
  [/^(tl|teel\.?|teelöffel|tsp|teaspoons?)\.?$/i, 'TL'],
  [/^(prise|prisen|pinch)$/i, 'Prise'],
  [/^(stk|stück|stck)\.?$/i, 'Stk'],
  [/^(bund|bd)\.?$/i, 'Bund'],
  [/^(dose|dosen|can|cans)$/i, 'Dose'],
  [/^(becher)$/i, 'Becher'],
  [/^(pck|pkg|päckchen|packung|pk)\.?$/i, 'Pck'],
  [/^(zehe|zehen)$/i, 'Zehe'],
  [/^(scheibe|scheiben)$/i, 'Scheibe'],
  [/^(tasse|tassen|cups?)$/i, 'Tasse'],
  [/^(glas|gläser)$/i, 'Glas'],
  [/^(handvoll)$/i, 'Handvoll'],
  [/^(msp|messerspitze)\.?$/i, 'Msp'],
]

function num(s: string): number | null {
  s = s.replace(',', '.')
  if (FRACTIONS[s] != null) return FRACTIONS[s]
  const mixed = s.match(/^(\d+)\s*([½¼¾⅓⅔⅛])$/)
  if (mixed) return Number(mixed[1]) + FRACTIONS[mixed[2]]
  const frac = s.match(/^(\d+)\/(\d+)$/)
  if (frac) return Number(frac[1]) / Number(frac[2])
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** "200 g Mehl (Type 405)" → { amount: 200, unit: 'g', name: 'Mehl (Type 405)' } */
export function parseIngredient(raw: string): ParsedIngredient {
  let rest = decode(raw)
  let amount: number | null = null
  const m = rest.match(/^(\d+\s+\d+\/\d+|\d+\s*[½¼¾⅓⅔⅛]|\d+(?:[.,]\d+)?(?:\/\d+)?|[½¼¾⅓⅔⅛])(?:\s*(?:-|–|bis)\s*(\d+(?:[.,]\d+)?))?\s*/)
  if (m) {
    const parts = m[1].split(/\s+/)
    amount = parts.length === 2 && parts[1].includes('/') ? Number(parts[0]) + (num(parts[1]) ?? 0) : num(m[1].replace(/\s+/g, ''))
    if (m[2]) amount = num(m[2]) // bei "2-3" die größere Menge
    rest = rest.slice(m[0].length)
  }
  let unit = ''
  const u = rest.match(/^([A-Za-zäöüÄÖÜß.]+)\s+/)
  if (u) {
    const hit = UNITS.find(([re]) => re.test(u[1]))
    if (hit) {
      unit = hit[1]
      rest = rest.slice(u[0].length)
    }
  }
  if (amount != null) amount = Math.round(amount * 100) / 100
  return { amount, unit, name: rest.replace(/^(\s*,\s*)/, '').trim() || decode(raw), raw: decode(raw) }
}

export function extractRecipe(html: string, url: string): ImportedRecipe | null {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  for (const [, body] of blocks) {
    let json: Json
    try {
      json = JSON.parse(body.trim())
    } catch {
      continue
    }
    const r = findRecipe(json)
    if (!r) continue
    const ings = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : Array.isArray(r.ingredients) ? r.ingredients : [])
      .map((x) => text(x))
      .filter(Boolean)
      .map(parseIngredient)
    const yieldRaw = Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield
    const servings = Number(String(text(yieldRaw ?? '')).match(/\d+/)?.[0]) || null
    return {
      name: text(r.name) || 'Importiertes Rezept',
      servings,
      minutes: minutes(r.totalTime) ?? ((minutes(r.prepTime) ?? 0) + (minutes(r.cookTime) ?? 0) || null),
      ingredients: ings,
      steps: steps(r.recipeInstructions),
      image: image(r.image),
      url,
    }
  }
  return null
}
