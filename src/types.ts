export type Ingredient = {
  id?: string
  recipe_id?: string
  position: number
  name: string
  amount: number | null
  unit: string
  category: string
  is_bio: boolean
}

export type Recipe = {
  id: string
  household_id: string
  name: string
  steps: string
  servings: number
  prep_minutes: number | null
  tags: string[]
  is_favorite: boolean
  source: 'eigen' | 'start' | 'link' | 'ki'
  source_url: string | null
  recipe_ingredients: Ingredient[]
}

export type PlanEntry = { day: string; recipe_id: string | null; note: string | null }

export const TAGS = ['vegetarisch', 'vegan', 'schnell', 'kinderfreundlich'] as const

export const CATEGORIES = ['Obst & Gemüse', 'Kühlregal', 'Brot & Backwaren', 'Vorrat', 'Gewürze', 'Tiefkühl', 'Sonstiges'] as const
