import type { Household } from './supabase'
import type { RecipeDraft } from './useFamilyData'
import { guessCategory } from './useShopping'

export type ImportedRecipe = {
  name: string
  servings: number | null
  minutes: number | null
  ingredients: { amount: number | null; unit: string; name: string; raw: string }[]
  steps: string[]
  image: string | null
  url: string
}

const KEY = 'weekl.importDraft'
const MEAT = /\b(hähnchen|huhn|hühner|pute|puten|rind|rinder|schwein|speck|schinken|salami|wurst|würstchen|hack(fleisch)?|lamm|kalb|ente|gans|wild|reh|chorizo|bacon|lachs|thunfisch|fisch|garnele|shrimps?|krabben|sardellen?|anchovis|gelatine|chicken|beef|pork|ham|tuna|salmon)/i

export function hasMeat(r: ImportedRecipe): string[] {
  return r.ingredients.filter((i) => MEAT.test(i.name)).map((i) => i.name)
}

export function toDraft(r: ImportedRecipe, h: Household): RecipeDraft {
  const meat = hasMeat(r).length > 0
  return {
    name: r.name.slice(0, 120),
    steps: r.steps.join('\n'),
    servings: r.servings && r.servings <= 24 ? r.servings : h.default_servings,
    prep_minutes: r.minutes && r.minutes <= 1440 ? r.minutes : null,
    tags: meat ? [] : ['vegetarisch'],
    is_favorite: false,
    source: 'link',
    source_url: r.url,
    recipe_ingredients: r.ingredients.map((i, position) => ({
      position,
      name: i.name.slice(0, 120),
      amount: i.amount,
      unit: i.unit,
      category: guessCategory(i.name),
      is_bio: h.prefer_bio,
    })),
  }
}

export function storeImport(d: RecipeDraft, meat: string[]) {
  sessionStorage.setItem(KEY, JSON.stringify({ d, meat }))
}

export function readImport(): { d: RecipeDraft; meat: string[] } | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

export function clearImport() {
  sessionStorage.removeItem(KEY)
}
