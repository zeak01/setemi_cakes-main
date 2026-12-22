import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  emailButton,
  emailCallout,
  emailFinePrint,
  emailHeading,
  emailInfoRows,
  emailLayout,
  emailParagraph,
  emailStatus,
  escapeHtml,
} from '../_shared/email.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function response(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return response({ error: 'Method not allowed.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const resendApiKey = Deno.env.get('RESEND_API_KEY')
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL')
  const siteUrl = Deno.env.get('SITE_URL')?.replace(/\/+$/, '')
  if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !fromEmail) {
    return response({ error: 'Email service is not configured. Check SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY and RESEND_FROM_EMAIL.' }, 500)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return response({ error: 'Invalid request body.' }, 400)
  }
  if (!isRecord(body)) return response({ error: 'Invalid request body.' }, 400)
  const payload = body
  const reference = typeof payload.reference === 'string' ? payload.reference.trim().toUpperCase() : ''
  const event = typeof payload.event === 'string' ? payload.event : ''
  const value = typeof payload.value === 'string' ? payload.value : ''
  if (!reference || !/^SET-[A-F0-9]{32}$/.test(reference)) return response({ error: 'A valid order reference is required.' }, 400)
  if (!['order_received', 'status_changed', 'payment_changed'].includes(event)) return response({ error: 'Unsupported email event.' }, 400)
  if (event === 'status_changed' && !['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'completed', 'cancelled'].includes(value)) {
    return response({ error: 'Unsupported order status.' }, 400)
  }
  if (event === 'payment_changed' && !['unpaid', 'paid', 'refunded'].includes(value)) {
    return response({ error: 'Unsupported payment status.' }, 400)
  }

  const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
  if (event !== 'order_received') {
    if (!anonKey) return response({ error: 'Order update email service is not configured. Check SUPABASE_ANON_KEY.' }, 500)
    const accessToken = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    if (!accessToken) return response({ error: 'Administrator authentication required.' }, 401)
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false },
    })
    const { data: userData, error: userError } = await userClient.auth.getUser(accessToken)
    if (userError || !userData.user) return response({ error: 'Administrator authentication required.' }, 401)
    const { data: profile, error: profileError } = await service.from('profiles').select('role').eq('id', userData.user.id).maybeSingle()
    if (profileError || profile?.role !== 'admin') return response({ error: 'Administrator access required.' }, 403)
  }

  const { data: order, error: orderError } = await service.from('orders')
    .select('id,public_reference,customer_name,customer_email,total,order_status,payment_status,payment_method,created_at')
    .eq('public_reference', reference)
    .maybeSingle()
  if (orderError) return response({ error: 'Could not load the order.' }, 500)
  if (!order || !order.customer_email) return response({ skipped: true, reason: 'No customer email was provided for this order.' })

  if (event === 'order_received') {
    const ageMs = Date.now() - new Date(order.created_at).getTime()
    if (order.order_status !== 'pending' || ageMs < 0 || ageMs > 15 * 60 * 1000) return response({ error: 'Order notification is no longer available.' }, 403)
  } else if (event === 'status_changed' && order.order_status !== value) {
    return response({ error: 'The order status does not match the notification.' }, 409)
  } else if (event === 'payment_changed' && order.payment_status !== value) {
    return response({ error: 'The payment status does not match the notification.' }, 409)
  }

  const eventKey = event === 'order_received' ? `${order.id}:order_received` : `${order.id}:${event}:${value}`
  const { data: claimed, error: claimError } = await service.rpc('claim_order_email_notification', {
    p_order_id: order.id,
    p_event_key: eventKey,
  })
  if (claimError) return response({ error: 'Could not claim the email notification.' }, 500)
  if (!claimed) return response({ sent: true, duplicate: true })

  const eventLabel = event === 'order_received'
    ? 'Order received'
    : event === 'status_changed'
      ? `Order ${value.replaceAll('_', ' ')}`
      : `Payment ${value.replaceAll('_', ' ')}`
  const heading = event === 'order_received'
    ? 'Thank you for your order'
    : event === 'status_changed'
      ? `Your order is ${value.replaceAll('_', ' ')}`
      : `Payment ${value.replaceAll('_', ' ')}`
  const amount = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(Number(order.total))
  const hello = emailParagraph(`Hello ${escapeHtml(order.customer_name)},`)
  const intro = event === 'order_received'
    ? emailParagraph('We have received your order and our team will be in touch to confirm the next steps.')
    : event === 'status_changed'
      ? emailParagraph(`There is an update to your order: ${emailStatus(value)}.`)
      : emailParagraph(`Your payment status is now ${emailStatus(value)}.`)
  const paymentMessage = order.payment_method === 'paystack'
    ? order.payment_status === 'paid'
      ? 'Your payment has been confirmed securely by Paystack. Delivery fees are not included and will be confirmed separately.'
      : 'Complete the secure Paystack checkout to pay the product subtotal. Delivery fees are not included and will be confirmed separately.'
    : 'Final pricing, delivery and payment arrangements are confirmed by SETEMI.'
  const callout = event === 'payment_changed' && value === 'paid'
    ? emailCallout('Payment confirmed. Thank you for choosing SETEMI.', 'success')
    : event === 'order_received' && order.payment_method === 'paystack' && order.payment_status === 'unpaid'
      ? emailCallout(paymentMessage)
      : ''
  const trackingLink = siteUrl
    ? emailButton('Track your order', `${siteUrl}/track-order?reference=${encodeURIComponent(order.public_reference)}`)
    : ''
  const trackingMessage = siteUrl
    ? ''
    : emailFinePrint(`Your order reference is ${escapeHtml(order.public_reference)}. Keep it safe to track your order on our website.`)
  const html = emailLayout(
    `${emailHeading('SETEMI ORDER UPDATE', heading)}${hello}${intro}${callout}${emailInfoRows([
      { label: 'Order reference', value: escapeHtml(order.public_reference) },
      { label: 'Order status', value: emailStatus(order.order_status) },
      { label: 'Payment status', value: emailStatus(order.payment_status) },
      { label: 'Order total', value: escapeHtml(amount) },
    ])}${trackingLink}${emailFinePrint(escapeHtml(paymentMessage))}${trackingMessage}`,
    `${eventLabel} — reference ${order.public_reference}`,
    siteUrl,
  )

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': eventKey,
      },
      body: JSON.stringify({ from: fromEmail, to: [order.customer_email], subject: `SETEMI | ${eventLabel}`, html }),
    })
    const result = await resendResponse.json()
    if (!resendResponse.ok) throw new Error(result.message ?? 'Resend rejected the message.')
    const { error: sentUpdateError } = await service.from('order_email_notifications')
      .update({ delivery_status: 'sent', sent_at: new Date().toISOString() }).eq('event_key', eventKey)
    if (sentUpdateError) return response({ error: 'The email was sent, but its delivery record could not be updated.' }, 500)
    return response({ sent: true })
  } catch (error) {
    const { error: failureUpdateError } = await service.from('order_email_notifications')
      .update({ delivery_status: 'failed', error_message: String(error).slice(0, 500) }).eq('event_key', eventKey)
    if (failureUpdateError) console.error('Could not record failed email delivery:', failureUpdateError.message)
    console.error('Resend delivery failed:', error)
    return response({ error: 'Email could not be sent.' }, 502)
  }
})
