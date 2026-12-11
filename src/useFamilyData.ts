import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import type { Ingredient, PlanEntry, Recipe } from './types'

export type RecipeDraft = Omit<Recipe, 'id' | 'household_id' | 'recipe_ingredients' | 'source'> & {
  id?: string
  source?: Recipe['source']
  recipe_ingredients: Ingredient[]
}

/** Rezepte und Wochenplan der Familie, live synchronisiert. */
export function useFamilyData(householdId: string) {
  const [recipes, setRecipes] = useState<Recipe[] | null>(null)
  const [plan, setPlan] = useState<PlanEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const load = useCallback(async () => {
    const [r, p] = await Promise.all([
      supabase.from('recipes').select('*, recipe_ingredients(*)').order('name'),
      supabase.from('meal_plan').select('day, recipe_id, note'),
    ])
    if (r.error) return setError(r.error.message)
    if (p.error) return setError(p.error.message)
    setError(null)
    setRecipes(
      (r.data as Recipe[]).map((x) => ({
        ...x,
        recipe_ingredients: [...(x.recipe_ingredients ?? [])].sort((a, b) => a.position - b.position),
      })),
    )
    setPlan(p.data as PlanEntry[])
  }, [])

  useEffect(() => {
    // Erstes Laden aus Supabase (asynchron)
    // oxlint-disable-next-line react/set-state-in-effect
    load()
    const later = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => load(), 250)
    }
    const filter = `household_id=eq.${householdId}`
    const channel = supabase
      .channel(`family-${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recipes', filter }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'recipe_ingredients', filter }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_plan', filter }, later)
      // Löschungen kommen bei Supabase ohne Familien-Filter an (nur die ID), daher separat hören
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'recipes' }, later)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'recipe_ingredients' }, later)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'meal_plan' }, later)
      .subscribe()
    const onVisible = () => document.visibilityState === 'visible' && later()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearTimeout(timer.current)
    }
  }, [householdId, load])

  const setDinner = useCallback(
    async (day: string, recipeId: string | null) => {
      setPlan((ps) => [...ps.filter((p) => p.day !== day), ...(recipeId ? [{ day, recipe_id: recipeId, note: null }] : [])])
      const res = recipeId
        ? await supabase.from('meal_plan').upsert({ household_id: householdId, day, recipe_id: recipeId, updated_at: new Date().toISOString() })
        : await supabase.from('meal_plan').delete().eq('household_id', householdId).eq('day', day)
      if (res.error) {
        setError(res.error.message)
        load()
        return false
      }
      return true
    },
    [householdId, load],
  )

  const toggleFavorite = useCallback(
    async (recipe: Recipe) => {
      setRecipes((rs) => rs?.map((r) => (r.id === recipe.id ? { ...r, is_favorite: !r.is_favorite } : r)) ?? null)
      const { error } = await supabase.from('recipes').update({ is_favorite: !recipe.is_favorite }).eq('id', recipe.id)
      if (error) {
        setError(error.message)
        load()
      }
    },
    [load],
  )

  const saveRecipe = useCallback(
    async (draft: RecipeDraft): Promise<string> => {
      const row = {
        name: draft.name.trim(),
        steps: draft.steps,
        servings: draft.servings,
        prep_minutes: draft.prep_minutes,
        tags: draft.tags,
        is_favorite: draft.is_favorite,
        source_url: draft.source_url,
        updated_at: new Date().toISOString(),
      }
      let id = draft.id
      if (id) {
        const { error } = await supabase.from('recipes').update(row).eq('id', id)
        if (error) throw error
        const del = await supabase.from('recipe_ingredients').delete().eq('recipe_id', id)
        if (del.error) throw del.error
      } else {
        const { data, error } = await supabase
          .from('recipes')
          .insert({ ...row, household_id: householdId, source: draft.source ?? 'eigen' })
          .select('id')
          .single()
        if (error) throw error
        id = data.id as string
      }
      const ings = draft.recipe_ingredients
        .filter((i) => i.name.trim())
        .map((i, position) => ({
          recipe_id: id,
          household_id: householdId,
          position,
          name: i.name.trim(),
          amount: i.amount,
          unit: i.unit.trim(),
          category: i.category,
          is_bio: i.is_bio,
        }))
      if (ings.length) {
        const { error } = await supabase.from('recipe_ingredients').insert(ings)
        if (error) throw error
      }
      await load()
      return id!
    },
    [householdId, load],
  )

  const deleteRecipe = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('recipes').delete().eq('id', id)
      if (error) throw error
      await load()
    },
    [load],
  )

  return { recipes, plan, error, setDinner, toggleFavorite, saveRecipe, deleteRecipe }
}

export type FamilyData = ReturnType<typeof useFamilyData>
