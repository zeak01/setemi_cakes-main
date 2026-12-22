import { useEffect, useMemo, useState } from 'react'
import { CartContext } from './cart-context'

const CART_KEY = 'setemi.cart.v1'

function readInitialCart() {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
    if (!Array.isArray(value)) return []
    return value.filter((item) => item?.product?.id && Number.isInteger(item.quantity) && item.quantity > 0)
  } catch (error) {
    console.error('Could not restore saved cart:', error)
    return []
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readInitialCart)
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items))
    } catch (error) {
      console.error('Could not persist cart:', error)
    }
  }, [items])

  function addItem(product) {
    if (!product || product.isAvailable === false || product.is_available === false) return
    setItems((current) => {
      const existing = current.find((item) => item.product.id === product.id)
      return existing
        ? current.map((item) => item.product.id === product.id ? { ...item, product, quantity: item.quantity + 1 } : item)
        : [...current, { product, quantity: 1 }]
    })
  }
  function removeItem(productId) {
    setItems((current) => current.filter((item) => item.product.id !== productId))
  }
  function clearCart() {
    setItems([])
  }

  const value = useMemo(() => ({ items, setItems, addItem, removeItem, clearCart }), [items])
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
