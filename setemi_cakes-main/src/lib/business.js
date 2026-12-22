function toFiniteNumber(value, fallback = 0) {
  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? numericValue : fallback
}

export function formatNaira(amount) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(toFiniteNumber(amount))
}

export function getCartCount(items = []) {
  if (!Array.isArray(items)) return 0
  return items.reduce((total, { quantity } = {}) => total + toFiniteNumber(quantity, 0), 0)
}

export function calculateSubtotal(items = []) {
  if (!Array.isArray(items)) return 0
  return items.reduce((total, { product, quantity } = {}) => total + toFiniteNumber(product?.price, 0) * toFiniteNumber(quantity, 0), 0)
}

export function calculateTotal(items = [], deliveryFee = 0) {
  return calculateSubtotal(items) + toFiniteNumber(deliveryFee, 0)
}

export function updateCartQuantity(items = [], productId, quantity) {
  if (!Array.isArray(items)) return []
  if (!Number.isInteger(quantity) || quantity < 0) return items
  if (quantity === 0) return items.filter(({ product }) => product?.id !== productId)
  return items.map((item) => item?.product?.id === productId ? { ...item, quantity } : item)
}

export function filterProducts(products = [], { category = 'All', search = '', sort = 'featured' } = {}) {
  const safeProducts = Array.isArray(products) ? products : []
  const query = String(search ?? '').trim().toLocaleLowerCase()
  const normalizedCategory = category ?? 'All'
  const result = safeProducts.filter((product) => {
    const isAvailable = product?.isAvailable ?? product?.is_available ?? true
    const matchesCategory = normalizedCategory === 'All' || product?.category === normalizedCategory || product?.categories?.name === normalizedCategory
    const matchesQuery = !query || `${product?.name ?? ''} ${product?.description ?? ''}`.toLocaleLowerCase().includes(query)
    return isAvailable && matchesCategory && matchesQuery
  })
  return result.sort((a, b) => {
    const aName = String(a?.name ?? '')
    const bName = String(b?.name ?? '')
    const aPrice = toFiniteNumber(a?.price, 0)
    const bPrice = toFiniteNumber(b?.price, 0)
    if (sort === 'name') return aName.localeCompare(bName)
    if (sort === 'price-asc') return aPrice - bPrice
    if (sort === 'price-desc') return bPrice - aPrice
    return Number(Boolean(b?.isFeatured ?? b?.is_featured)) - Number(Boolean(a?.isFeatured ?? a?.is_featured))
  })
}

export function isValidCheckout(form = {}) {
  const details = form ?? {}
  if (!details.fullName?.trim()) return 'Please enter your full name.'
  const phone = details.phone?.trim() ?? ''
  if (!/^[+()\d\s.-]{7,30}$/.test(phone) || (phone.match(/\d/g) ?? []).length < 7) return 'Please enter a valid phone number.'
  if (!details.email?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) return 'Please enter a valid email address.'
  if (details.fulfillment === 'delivery' && !details.address?.trim()) return 'Please enter your delivery address.'
  return ''
}

export function getAllowedOrderTransitions(status, fulfillment) {
  const transitions = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['preparing', 'cancelled'],
    preparing: [fulfillment === 'pickup' ? 'ready_for_pickup' : 'out_for_delivery', 'cancelled'],
    ready_for_pickup: ['completed', 'cancelled'],
    out_for_delivery: ['completed', 'cancelled'],
    completed: [],
    cancelled: [],
  }
  return transitions[String(status ?? '')] ?? []
}

export function isValidOrderReference(reference) {
  return /^SET-(?:[A-F0-9]{32}|[A-F0-9]{8}-[A-F0-9]{3})$/.test(String(reference ?? '').trim().toUpperCase())
}

export function createDemoReference() {
  return `DEMO-${Date.now().toString().slice(-7)}`
}
