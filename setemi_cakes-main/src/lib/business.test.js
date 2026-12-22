import { describe, expect, it } from 'vitest'
import { calculateSubtotal, calculateTotal, filterProducts, formatNaira, getCartCount, isValidCheckout, isValidOrderReference, updateCartQuantity } from './business'

const item = { product: { id: 'pie', name: 'Meat pie', description: 'Golden pastry', price: 1500, category: 'Pastries & Snacks', isFeatured: false, isAvailable: true }, quantity: 2 }

describe('business calculations', () => {
  it('formats prices in Nigerian naira', () => {
    expect(formatNaira(1500)).toBe('₦1,500')
  })
  it('calculates cart quantity and subtotal', () => {
    expect(getCartCount([item])).toBe(2)
    expect(calculateSubtotal([item])).toBe(3000)
    expect(calculateTotal([item], 500)).toBe(3500)
  })
  it('updates cart quantities and removes a line at zero', () => {
    expect(updateCartQuantity([item], 'pie', 3)[0].quantity).toBe(3)
    expect(updateCartQuantity([item], 'pie', 0)).toEqual([])
    expect(updateCartQuantity([item], 'pie', -1)).toEqual([item])
  })
  it('filters unavailable products and matches descriptions', () => {
    const products = [item.product, { ...item.product, id: 'no', name: 'Unavailable', isAvailable: false }]
    expect(filterProducts(products, { search: 'golden' }).map(({ id }) => id)).toEqual(['pie'])
    expect(filterProducts(products, { category: 'Rice Meals' })).toEqual([])
  })
  it('sorts prices and names', () => {
    const products = [item.product, { ...item.product, id: 'donut', name: 'Doughnut', price: 1000 }]
    expect(filterProducts(products, { sort: 'price-asc' }).map(({ id }) => id)).toEqual(['donut', 'pie'])
    expect(filterProducts(products, { sort: 'name' }).map(({ name }) => name)).toEqual(['Doughnut', 'Meat pie'])
  })
  it('handles invalid or missing values without crashing', () => {
    expect(calculateSubtotal(null)).toBe(0)
    expect(calculateTotal([{ product: { price: '2000' }, quantity: 2 }], '200')).toBe(4200)
    expect(getCartCount(undefined)).toBe(0)
    expect(updateCartQuantity(undefined, 'pie', 1)).toEqual([])
    expect(filterProducts(null, { category: 'Rice Meals' })).toEqual([])
    expect(isValidCheckout()).toMatch(/full name/i)
  })
  it('validates required checkout details', () => {
    expect(isValidCheckout({ fullName: '', phone: '' })).toMatch(/full name/i)
    expect(isValidCheckout({ fullName: 'Ada', phone: '123' })).toMatch(/phone/i)
    expect(isValidCheckout({ fullName: 'Ada', phone: '---------' })).toMatch(/phone/i)
    expect(isValidCheckout({ fullName: 'Ada', phone: '+234 801 234 5678', fulfillment: 'delivery', address: '' })).toMatch(/address/i)
    expect(isValidCheckout({ fullName: 'Ada', phone: '+234 801 234 5678', email: 'not-an-email', fulfillment: 'pickup' })).toMatch(/email/i)
    expect(isValidCheckout({ fullName: 'Ada', phone: '+234 801 234 5678', fulfillment: 'pickup' })).toMatch(/email/i)
    expect(isValidCheckout({ fullName: 'Ada', phone: '+234 801 234 5678', email: 'ada@example.com', fulfillment: 'pickup' })).toBe('')
  })
  it('accepts new and legacy order references for tracking', () => {
    expect(isValidOrderReference('SET-0123456789ABCDEF0123456789ABCDEF')).toBe(true)
    expect(isValidOrderReference('set-12345678-9ab')).toBe(true)
    expect(isValidOrderReference('SET-1234')).toBe(false)
    expect(isValidOrderReference(null)).toBe(false)
  })
})
