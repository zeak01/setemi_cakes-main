import { createHmac, timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

export function createServiceClient() {
  const url = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.')
  }
  return createClient(url, serviceRoleKey, { auth: { persistSession: false } })
}

export function isAllowedOrigin(origin) {
  if (!origin) return false
  let normalizedOrigin
  try {
    normalizedOrigin = new URL(origin).origin
  } catch {
    return false
  }

  const configuredOrigins = [
    process.env.SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
  ]
    .filter(Boolean)
    .map((value) => {
      try {
        return new URL(value.startsWith('http') ? value : `https://${value}`).origin
      } catch {
        return null
      }
    })
    .filter(Boolean)
  if (process.env.NODE_ENV !== 'production') {
    configuredOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173')
  }
  return configuredOrigins.includes(normalizedOrigin)
}

export function paymentKoboForTotal(total) {
  const numericTotal = Number(total)
  if (!Number.isFinite(numericTotal) || numericTotal <= 0) {
    throw new Error('The order total is invalid.')
  }
  const amountKobo = Math.round(numericTotal * 100)
  if (!Number.isSafeInteger(amountKobo)) {
    throw new Error('The order total is outside the supported range.')
  }
  return amountKobo
}

export function isValidPaystackSignature(rawBody, signature, secretKey) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== 'string' || !secretKey) return false
  if (!/^[a-f0-9]{128}$/i.test(signature)) return false
  const expected = createHmac('sha512', secretKey).update(rawBody).digest()
  const received = Buffer.from(signature, 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

export async function sendOrderEmails(service, reference, events) {
  const requests = events.map(({ functionName, body }) => ({
    functionName,
    result: service.functions.invoke(functionName, { body }),
  }))
  const results = await Promise.allSettled(requests.map(({ result }) => result))
  const failures = []
  results.forEach((result, index) => {
    const functionName = requests[index].functionName
    const message = result.status === 'rejected' ? result.reason?.message : result.value?.error?.message
    if (message) {
      console.error(`Could not invoke ${functionName} for ${reference}:`, message)
      failures.push(functionName === 'send-order-email' ? 'customer email' : 'administrator notification')
    }
  })
  return [...new Set(failures)]
}

export async function completePaystackPayment(reference) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY
  if (!secretKey) throw new Error('PAYSTACK_SECRET_KEY must be configured.')

  const service = createServiceClient()
  const { data: order, error: orderError } = await service.from('orders')
    .select('id,public_reference,customer_email,total,payment_method,payment_status')
    .eq('public_reference', reference)
    .maybeSingle()
  if (orderError) throw new Error(`Could not load the order: ${orderError.message}`)
  if (!order) throw new Error('Order not found.')
  if (order.payment_method !== 'paystack') throw new Error('This order was not initialized for Paystack.')
  if (order.payment_status === 'refunded') throw new Error('This order has already been refunded.')

  if (order.payment_status !== 'paid') {
    const paystackResponse = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    })
    const verification = await paystackResponse.json().catch(() => null)
    const transaction = verification?.data
    if (!paystackResponse.ok || verification?.status !== true || !transaction) {
      throw new Error(verification?.message || 'Paystack could not verify this payment.')
    }
    if (
      transaction.status !== 'success'
      || transaction.reference !== reference
      || transaction.amount !== paymentKoboForTotal(order.total)
      || transaction.currency !== 'NGN'
      || String(transaction.customer?.email ?? '').trim().toLowerCase() !== String(order.customer_email ?? '').trim().toLowerCase()
    ) {
      throw new Error('The Paystack transaction did not match this order.')
    }

    const { data: updatedOrder, error: updateError } = await service.from('orders')
      .update({ payment_status: 'paid', payment_method: 'paystack' })
      .eq('id', order.id)
      .eq('payment_status', 'unpaid')
      .select('id')
      .maybeSingle()
    if (updateError) throw new Error(`Could not update payment status: ${updateError.message}`)
    if (!updatedOrder) {
      const { data: currentOrder, error: reloadError } = await service.from('orders')
        .select('payment_status')
        .eq('id', order.id)
        .maybeSingle()
      if (reloadError) throw new Error(`Could not confirm payment status: ${reloadError.message}`)
      if (currentOrder?.payment_status !== 'paid') throw new Error('The order payment status changed before confirmation.')
    }
  }

  const emailFailures = await sendOrderEmails(service, reference, [
    { functionName: 'send-order-email', body: { reference, event: 'payment_changed', value: 'paid' } },
  ])
  const { data: items, error: itemsError } = await service.from('order_items')
    .select('quantity')
    .eq('order_id', order.id)
  if (itemsError) throw new Error(`Payment was confirmed, but order details could not be loaded: ${itemsError.message}`)

  return {
    reference,
    total: Number(order.total),
    itemCount: (items ?? []).reduce((total, item) => total + Number(item.quantity), 0),
    paymentStatus: 'paid',
    emailNotice: emailFailures.length ? 'Payment succeeded, but the customer payment email could not be sent.' : '',
  }
}
