import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

export type ShoppingItem = {
  id: string
  source: 'plan' | 'manual'
  name: string
  amount: number | null
  unit: string
  category: string
  is_bio: boolean
  recipe_names: string[]
  replaced_from: string | null
  done: boolean
  created_at: string
}

const GUESS: [RegExp, string][] = [
  [/tk[- ]|tiefkühl|gefror/i, 'Tiefkühl'],
  [/salz|pfeffer|gewürz|curry|paprikapulver|edelsüß|rosenscharf|zimt|oregano|thymian getrocknet|kreuzkümmel|kurkuma|muskat|chiliflocken|garam masala|lorbeer/i, 'Gewürze'],
  [/nudel|spaghetti|penne|pasta|lasagne|tagliatelle|fusilli|reis|risotto|couscous|bulgur|quinoa|polenta|grieß|mehl|stärke|backpulver|hefe|linsen|bohnen|kichererbsen|haferflocken|öl\b|olivenöl|essig|dose|glas|passiert|tomatenmark|kokosmilch|brühe|fond|sojasauce|senf|zucker|honig|sirup|nüsse|nuss|mandeln|samen|kerne|müsli|tee|kaffee|kakao|schokolade/i, 'Vorrat'],
  [/apfel|banane|birne|beere|zitrone|limette|orange|tomate|gurke|salat|zwiebel|schalotte|knoblauch|kartoffel|süßkartoffel|karotte|möhre|paprika|zucchini|aubergine|brokkoli|blumenkohl|spinat|mangold|kräuter|petersilie|basilikum|koriander|schnittlauch|dill|minze|rosmarin|thymian|pilz|champignon|avocado|lauch|porree|sellerie|kohl|kürbis|ingwer|chili|rote bete|fenchel|spargel|erbsen|mais|obst|gemüse/i, 'Obst & Gemüse'],
  [/milch|joghurt|quark|käse|parmesan|butter|sahne|crème|creme fraîche|ei(er)?\b|tofu|tempeh|feta|mozzarella|ricotta|schmand|hummus|frischkäse/i, 'Kühlregal'],
  [/brot|brötchen|semmel|toast|knäcke|tortilla|wraps?\b|pita|blätterteig|pizzateig/i, 'Brot & Backwaren'],
]
export function guessCategory(name: string): string {
  return GUESS.find(([re]) => re.test(name))?.[1] ?? 'Sonstiges'
}

/** Einkaufsliste und Vorrat der Familie, live synchronisiert. */
export function useShopping(householdId: string) {
  const [items, setItems] = useState<ShoppingItem[] | null>(null)
  const [pantry, setPantry] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([
      supabase.from('shopping_items').select('*').order('created_at'),
      supabase.from('pantry_items').select('name').order('name'),
    ])
    if (s.error) return setError(s.error.message)
    if (p.error) return setError(p.error.message)
    setError(null)
    setItems(s.data as ShoppingItem[])
    setPantry((p.data as { name: string }[]).map((x) => x.name))
  }, [])

  /** Liste aus dem Wochenplan neu berechnen (z. B. nach Rezept-Änderungen oder an einem neuen Tag). */
  const sync = useCallback(async () => {
    const { error } = await supabase.rpc('sync_shopping_list')
    if (error) setError(error.message)
    await load()
  }, [load])

  useEffect(() => {
    // Beim Start einmal abgleichen und laden (asynchron)
    // oxlint-disable-next-line react/set-state-in-effect
    sync()
    const later = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => load(), 250)
    }
    const filter = `household_id=eq.${householdId}`
    const channel = supabase
      .channel(`shopping-${householdId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items', filter }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pantry_items', filter }, later)
      // Löschungen kommen bei Supabase ohne Familien-Filter an (nur die ID), daher separat hören
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'shopping_items' }, later)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'pantry_items' }, later)
      .subscribe()
    const onVisible = () => document.visibilityState === 'visible' && sync()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearTimeout(timer.current)
    }
  }, [householdId, load, sync])

  const toggle = useCallback(async (item: ShoppingItem) => {
    const done = !item.done
    setItems((xs) => xs?.map((x) => (x.id === item.id ? { ...x, done } : x)) ?? null)
    const { error } = await supabase.from('shopping_items').update({ done, done_at: done ? new Date().toISOString() : null }).eq('id', item.id)
    if (error) setError(error.message)
  }, [])

  const add = useCallback(
    async (text: string) => {
      const m = text.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l|stk|bund|pck|glas|dose)?\s+(.+)$/i)
      const row = m
        ? { amount: Number(m[1].replace(',', '.')), unit: m[2] ?? '', name: m[3] }
        : { amount: null, unit: '', name: text.trim() }
      if (!row.name) return
      const { error } = await supabase.from('shopping_items').insert({
        household_id: householdId,
        source: 'manual',
        ...row,
        category: guessCategory(row.name),
      })
      if (error) setError(error.message)
      await load()
    },
    [householdId, load],
  )

  const clearDone = useCallback(async () => {
    setItems((xs) => xs?.filter((x) => !(x.done && x.source === 'manual')) ?? null)
    const { error } = await supabase.from('shopping_items').delete().eq('household_id', householdId).eq('source', 'manual').eq('done', true)
    if (error) setError(error.message)
    await load()
  }, [householdId, load])

  const remove = useCallback(
    async (item: ShoppingItem) => {
      setItems((xs) => xs?.filter((x) => x.id !== item.id) ?? null)
      const { error } = await supabase.from('shopping_items').delete().eq('id', item.id)
      if (error) setError(error.message)
    },
    [],
  )

  const addPantry = useCallback(
    async (name: string) => {
      const n = name.trim()
      if (!n) return
      const { error } = await supabase.from('pantry_items').upsert({ household_id: householdId, name: n })
      if (error) setError(error.message)
      await load()
    },
    [householdId, load],
  )

  const removePantry = useCallback(
    async (name: string) => {
      const { error } = await supabase.from('pantry_items').delete().eq('household_id', householdId).eq('name', name)
      if (error) setError(error.message)
      await load()
    },
    [householdId, load],
  )

  return { items, pantry, error, sync, toggle, add, clearDone, remove, addPantry, removePantry }
}

export type Shopping = ReturnType<typeof useShopping>
