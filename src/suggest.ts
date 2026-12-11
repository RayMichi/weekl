import { dayKey, daysBetween, fromKey, weeksAgoText } from './dates'
import type { Household } from './supabase'
import type { PlanEntry, Recipe } from './types'

export function allowed(r: Recipe, h: Household): boolean {
  return !h.vegetarian || r.tags.includes('vegetarisch') || r.tags.includes('vegan')
}

/** Wann gab es das Gericht zuletzt (vor `before`)? */
export function lastEaten(plan: PlanEntry[], before: Date): Map<string, string> {
  const limit = dayKey(before)
  const m = new Map<string, string>()
  for (const p of plan) {
    if (!p.recipe_id || p.day >= limit) continue
    const prev = m.get(p.recipe_id)
    if (!prev || p.day > prev) m.set(p.recipe_id, p.day)
  }
  return m
}

export type Suggestion = { recipe: Recipe; why: string }

/** 3 Vorschläge: lange nicht gegessen, ein Favorit, und etwas Schnelles oder noch nie Gekochtes. */
export function suggestions(recipes: Recipe[], plan: PlanEntry[], h: Household, forDay: string): Suggestion[] {
  const day = fromKey(forDay)
  const last = lastEaten(plan, day)
  const week = new Set(
    plan.filter((p) => p.recipe_id && Math.abs(daysBetween(fromKey(p.day), day)) <= 6).map((p) => p.recipe_id),
  )
  const pool = recipes.filter((r) => allowed(r, h) && !week.has(r.id))
  const age = (r: Recipe) => {
    const d = last.get(r.id)
    return d ? daysBetween(fromKey(d), day) : Infinity
  }
  const picked: Suggestion[] = []
  const take = (r: Recipe | undefined, why: string) => {
    if (r && !picked.some((p) => p.recipe.id === r.id)) picked.push({ recipe: r, why })
  }
  const eaten = pool.filter((r) => Number.isFinite(age(r))).sort((a, b) => age(b) - age(a))
  if (eaten[0] && age(eaten[0]) >= 14) take(eaten[0], `LANGE NICHT GEGESSEN · ${weeksAgoText(age(eaten[0])).toUpperCase()}`)
  const favs = pool.filter((r) => r.is_favorite).sort((a, b) => age(b) - age(a))
  take(favs.find((r) => !picked.some((p) => p.recipe.id === r.id)), 'FAVORIT')
  const fresh = pool.filter((r) => !Number.isFinite(age(r)))
  // Stabil pro Tag gemischt, damit die Vorschläge nicht bei jedem Öffnen springen
  const seed = [...forDay].reduce((a, c) => a + c.charCodeAt(0), 0)
  const shuffled = [...fresh].sort((a, b) => ((a.name.length * 31 + seed) % 17) - ((b.name.length * 31 + seed) % 17))
  const quick = shuffled.find((r) => r.tags.includes('schnell') && !picked.some((p) => p.recipe.id === r.id))
  take(quick, 'SCHNELL GEMACHT')
  for (const r of shuffled) {
    if (picked.length >= 3) break
    take(r, 'NOCH NIE GEKOCHT')
  }
  for (const r of eaten) {
    if (picked.length >= 3) break
    take(r, `ZULETZT ${weeksAgoText(age(r)).toUpperCase()}`)
  }
  return picked.slice(0, 3)
}
