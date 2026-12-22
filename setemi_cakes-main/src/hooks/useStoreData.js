import { useEffect, useState } from 'react'
import { CATEGORIES, PRODUCTS } from '../data'
import { supabase } from '../lib/supabase'

export function useStoreData() {
  const [state, setState] = useState({ products: PRODUCTS, categories: CATEGORIES, loading: Boolean(supabase), error: '' })

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    async function load() {
      const [productResult, categoryResult] = await Promise.all([
        supabase.from('products').select('id,name,slug,description,price,image_url,is_available,is_featured,categories(name)').eq('is_available', true).order('name'),
        supabase.from('categories').select('id,name,slug,description,image_url,sort_order').eq('is_active', true).order('sort_order'),
      ])
      if (!active) return
      const failed = productResult.error || categoryResult.error
      if (failed) {
        setState({ products: [], categories: [], loading: false, error: `We couldn't load the menu: ${failed.message}` })
        return
      }
      setState({
        products: productResult.data ?? [],
        categories: categoryResult.data?.map((category) => ({
          ...category,
          kicker: category.sort_order === 1 ? 'A LITTLE TREAT' : category.sort_order === 2 ? 'CRAVING SORTED' : 'A GOOD CHOICE',
          image: category.image_url,
        })) ?? [],
        loading: false,
        error: '',
      })
    }
    load()
    return () => { active = false }
  }, [])

  return state
}
