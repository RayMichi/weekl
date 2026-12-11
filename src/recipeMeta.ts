import type { Recipe } from './types'

export function recipeMeta(r: Recipe): string {
  const bits: string[] = []
  if (r.prep_minutes) bits.push(`${r.prep_minutes} Min`)
  if (r.tags.includes('vegan')) bits.push('vegan')
  else if (r.tags.includes('vegetarisch')) bits.push('vegetarisch')
  bits.push(`${r.recipe_ingredients.length} Zutaten`)
  return bits.join(' · ')
}
