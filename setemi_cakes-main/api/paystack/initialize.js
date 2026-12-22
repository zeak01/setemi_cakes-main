import {
  createServiceClient,
  isAllowedOrigin,
  paymentKoboForTotal,
  sendOrderEmails,
} from '../../server/paystack.js'

function respond(res, status, body) {
  return res.status(status).json(body)
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return respond(res, 405, { error: 'Method not allowed.' })
  if (!isAllowedOrigin(req.headers.origin)) return respond(res, 403, { error: 'Checkout request origin is not allowed.' })

  const secretKey = process.env.PAYSTACK_SECRET_KEY
  if (!secretKey) return respond(res, 503, { error: 'Paystack checkout is not configured.' })
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Checkout is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.')
    return respond(res, 503, { error: 'Checkout cannot create orders because the server database is not configured. Please contact SETEMI.' })
  }

  let payload = req.body
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload)
    } catch {
      return respond(res, 400, { error: 'Invalid request body.' })
    }
  }
  if (!isRecord(payload) || !isRecord(payload.customer) || !Array.isArray(payload.items)) {
    return respond(res, 400, { error: 'Customer details and order items are required.' })
  }

  const { customer, items } = payload
  const name = typeof customer.fullName === 'string' ? customer.fullName.trim() : ''
  const phone = typeof customer.phone === 'string' ? customer.phone.trim() : ''
  const email = typeof customer.email === 'string' ? customer.email.trim() : ''
  const fulfillment = customer.fulfillment
  const address = typeof customer.address === 'string' ? customer.address.trim() : ''
  const notes = typeof customer.notes === 'string' ? customer.notes.trim() : ''
  if (!name || name.length > 100 || !email || email.length > 254 || !phone || phone.length > 30) {
    return respond(res, 400, { error: 'Please provide valid customer details.' })
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return respond(res, 400, { error: 'Please provide a valid email address.' })
  if (!/^[+()0-9 .-]{7,30}$/.test(phone) || (phone.match(/\d/g) ?? []).length < 7) {
    return respond(res, 400, { error: 'Please provide a valid phone number.' })
  }
  if (!['pickup', 'delivery'].includes(fulfillment)) return respond(res, 400, { error: 'Please select pickup or delivery.' })
  if (fulfillment === 'delivery' && (!address || address.length > 500)) {
    return respond(res, 400, { error: 'A valid delivery address is required.' })
  }
  if (notes.length > 500 || items.length < 1 || items.length > 50) {
    return respond(res, 400, { error: 'The order details are invalid.' })
  }
  if (items.some((item) => !isRecord(item) || typeof item.product_id !== 'string' || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99)) {
    return respond(res, 400, { error: 'One or more order items are invalid.' })
  }

  try {
    const service = createServiceClient()
    const { data: order, error: orderError } = await service.rpc('create_public_order', {
      p_customer_name: name,
      p_customer_phone: phone,
      p_customer_email: email,
      p_fulfillment: fulfillment,
      p_delivery_address: fulfillment === 'delivery' ? address : null,
      p_order_notes: notes || null,
      p_items: items.map(({ product_id, quantity }) => ({ product_id, quantity })),
    })
    if (orderError) {
      console.error('Could not create checkout order:', orderError.message)
      return respond(res, 400, { error: 'The order could not be created. Please review the items and try again.' })
    }

    const reference = order?.reference
    if (typeof reference !== 'string' || !/^SET-[A-F0-9]{32}$/.test(reference)) {
      console.error('Order creation returned an invalid reference.')
      return respond(res, 500, { error: 'The order could not be prepared for payment.' })
    }
    const amount = paymentKoboForTotal(order.total)
    const { error: paymentMethodError } = await service.from('orders')
      .update({ payment_method: 'paystack' })
      .eq('public_reference', reference)
    if (paymentMethodError) {
      console.error('Could not mark order for Paystack payment:', paymentMethodError.message)
      return respond(res, 500, { error: 'The order was created but could not be prepared for payment. Contact SETEMI before retrying.' })
    }

    const origin = new URL(req.headers.origin).origin
    const paystackResponse = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        amount,
        currency: 'NGN',
        reference,
        callback_url: `${origin}/payment/callback`,
        metadata: { order_reference: reference },
      }),
    })
    const initialization = await paystackResponse.json().catch(() => null)
    if (
      !paystackResponse.ok
      || initialization?.status !== true
      || !initialization.data?.authorization_url
      || initialization.data.reference !== reference
    ) {
      console.error('Paystack initialization failed:', initialization?.message || paystackResponse.status)
      return respond(res, 502, { error: 'Paystack could not start the payment. Please try again or contact SETEMI with your order details.' })
    }

    const emailFailures = await sendOrderEmails(service, reference, [
      { functionName: 'send-order-email', body: { reference, event: 'order_received' } },
      { functionName: 'send-admin-notification', body: { type: 'order', reference } },
    ])
    const emailNotice = emailFailures.length
      ? `Your order is ready for payment, but the ${emailFailures.join(' and ')} could not be sent.`
      : ''

    return respond(res, 200, {
      authorizationUrl: initialization.data.authorization_url,
      reference,
      emailNotice,
    })
  } catch (error) {
    console.error('Checkout initialization failed:', error)
    return respond(res, 500, { error: 'Checkout could not be started. Please try again or contact SETEMI.' })
  }
}
