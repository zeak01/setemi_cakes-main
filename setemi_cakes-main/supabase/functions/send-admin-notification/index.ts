import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  emailButton,
  emailFinePrint,
  emailHeading,
  emailInfoRows,
  emailLayout,
  escapeHtml,
} from '../_shared/email.ts'
import {
  buildOrderTemplateParams,
  buildWhatsAppPayload,
  DEFAULT_ADMIN_WHATSAPP_NUMBER,
  formatOrderWhatsAppText,
  sendWhatsAppMessage,
} from '../_shared/whatsapp.ts'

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
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const resendApiKey = Deno.env.get('RESEND_API_KEY')
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL')
  const adminEmail = Deno.env.get('ADMIN_NOTIFICATION_EMAIL')
  const whatsappAccessToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN')
  const whatsappPhoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID')
  const adminWhatsAppNumber = Deno.env.get('ADMIN_WHATSAPP_NUMBER')?.trim() || DEFAULT_ADMIN_WHATSAPP_NUMBER
  const whatsappTemplateName = Deno.env.get('WHATSAPP_ORDER_TEMPLATE_NAME')
  const whatsappTemplateLang = Deno.env.get('WHATSAPP_ORDER_TEMPLATE_LANG') || 'en'
  const whatsappApiVersion = Deno.env.get('WHATSAPP_API_VERSION')

  if (!supabaseUrl || !serviceRoleKey) {
    return response({ error: 'Supabase service configuration is missing.' }, 500)
  }

  const emailConfigured = Boolean(resendApiKey && fromEmail && adminEmail)
  const whatsappConfigured = Boolean(whatsappAccessToken && whatsappPhoneNumberId)

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return response({ error: 'Invalid request body.' }, 400)
  }
  if (!isRecord(payload)) return response({ error: 'Invalid request body.' }, 400)

  const body = payload
  const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
  let eventKey = ''
  let subject = ''
  let html = ''
  let replyTo = ''
  let whatsappPayload: Record<string, unknown> | null = null
  const siteUrl = Deno.env.get('SITE_URL')?.replace(/\/+$/, '')

  if (body.type === 'order' && typeof body.reference === 'string' && /^SET-[A-F0-9]{32}$/.test(body.reference)) {
    if (!emailConfigured && !whatsappConfigured) {
      return response({ error: 'Administrator notification channels are not configured.' }, 500)
    }
    const { data: order, error } = await service.from('orders')
      .select('id,public_reference,customer_name,customer_phone,customer_email,fulfillment,delivery_address,total,order_status,payment_method,payment_status,created_at')
      .eq('public_reference', body.reference)
      .maybeSingle()
    if (error) return response({ error: 'Could not load the order for administrator notification.' }, 500)
    if (!order) return response({ error: 'Order not found.' }, 404)
    const ageMs = Date.now() - new Date(order.created_at).getTime()
    if (order.order_status !== 'pending' || ageMs < 0 || ageMs > 15 * 60 * 1000) {
      return response({ error: 'Order notification is no longer available.' }, 403)
    }

    eventKey = `admin-order:${order.id}`
    subject = `New order | ${order.public_reference}`
    replyTo = order.customer_email || ''
    const { data: items, error: itemsError } = await service.from('order_items')
      .select('product_name_snapshot,quantity,unit_price_snapshot,line_total')
      .eq('order_id', order.id)
      .order('id')
    if (itemsError) return response({ error: 'Could not load order items for administrator notification.' }, 500)
    const orderItems = items ?? []
    const money = (value: unknown) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(Number(value))
    const itemRows = orderItems.map((item) => `
      <tr>
        <td style="padding:11px 12px;border-bottom:1px solid #e8e1d6;font-size:13px;line-height:1.5;color:#29271f">${escapeHtml(item.product_name_snapshot)}<br><span style="font-size:11px;color:#777267">${Number(item.quantity)} × ${escapeHtml(money(item.unit_price_snapshot))}</span></td>
        <td align="right" style="padding:11px 12px;border-bottom:1px solid #e8e1d6;font-size:13px;font-weight:bold;color:#29271f">${escapeHtml(money(item.line_total))}</td>
      </tr>`).join('')
    const itemTable = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0;border:1px solid #e8e1d6;border-collapse:collapse"><tr><th align="left" style="padding:10px 12px;background:#f8f4ec;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:#777267">Order items</th><th align="right" style="padding:10px 12px;background:#f8f4ec;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:#777267">Total</th></tr>${itemRows}</table>`
    const orderLink = siteUrl ? emailButton('Open admin orders', `${siteUrl}/admin/orders/${encodeURIComponent(order.id)}`) : ''
    html = emailLayout(
      `${emailHeading('ADMIN ORDER ALERT', 'A new order has arrived', 'Review the customer and payment details below.')}${emailInfoRows([
        { label: 'Reference', value: escapeHtml(order.public_reference) },
        { label: 'Customer', value: escapeHtml(order.customer_name) },
        { label: 'Phone', value: escapeHtml(order.customer_phone) },
        { label: 'Email', value: escapeHtml(order.customer_email || 'Not provided') },
        { label: 'Fulfilment', value: escapeHtml(order.fulfillment) },
        ...(order.delivery_address ? [{ label: 'Delivery address', value: escapeHtml(order.delivery_address) }] : []),
        { label: 'Payment', value: `${escapeHtml(order.payment_method)} · ${escapeHtml(order.payment_status)}` },
      ])}${itemTable}${emailInfoRows([{ label: 'Order total', value: escapeHtml(money(order.total)) }])}${orderLink}${emailFinePrint('This is an automated notification for the SETEMI team.')}`,
      `New order ${order.public_reference} from ${order.customer_name}`,
      siteUrl,
    )

    if (whatsappConfigured) {
      whatsappPayload = buildWhatsAppPayload({
        to: adminWhatsAppNumber,
        text: formatOrderWhatsAppText(order, orderItems, siteUrl),
        templateName: whatsappTemplateName,
        templateLang: whatsappTemplateLang,
        templateParams: buildOrderTemplateParams(order, orderItems),
      })
    }
  } else if (body.type === 'contact' && typeof body.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.id)) {
    if (!emailConfigured) {
      return response({ error: 'Administrator email service is not configured.' }, 500)
    }
    const { data: contact, error } = await service.from('contact_messages')
      .select('id,name,email,message,created_at')
      .eq('id', body.id)
      .maybeSingle()
    if (error) return response({ error: 'Could not load the contact message for administrator notification.' }, 500)
    if (!contact) return response({ error: 'Contact message not found.' }, 404)
    const ageMs = Date.now() - new Date(contact.created_at).getTime()
    if (ageMs < 0 || ageMs > 15 * 60 * 1000) return response({ error: 'Contact notification is no longer available.' }, 403)

    eventKey = `admin-contact:${contact.id}`
    subject = `Website enquiry | ${contact.name}`
    replyTo = contact.email
    const received = new Date(contact.created_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' })
    html = emailLayout(
      `${emailHeading('ADMIN MESSAGE ALERT', 'A new website enquiry', 'A visitor sent a message through the SETEMI contact form.')}${emailInfoRows([
        { label: 'From', value: escapeHtml(contact.name) },
        { label: 'Email', value: escapeHtml(contact.email) },
        { label: 'Received', value: escapeHtml(received) },
      ])}<div style="padding:18px;background:#f8f4ec;border:1px solid #e8e1d6;font-size:14px;line-height:1.75;color:#29271f;white-space:pre-wrap">${escapeHtml(contact.message)}</div>${emailButton('Reply to this enquiry', `mailto:${encodeURIComponent(contact.email)}`)}`,
      `New contact message from ${contact.name}`,
      siteUrl,
    )
  } else {
    return response({ error: 'Unsupported notification request.' }, 400)
  }

  const sendEmail = async () => {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': eventKey,
      },
      body: JSON.stringify({ from: fromEmail, to: [adminEmail], ...(replyTo ? { reply_to: replyTo } : {}), subject, html }),
    })
    const result = await resendResponse.json()
    if (!resendResponse.ok) throw new Error(result.message ?? 'Resend rejected the message.')
  }

  const tasks: Array<{ channel: 'email' | 'whatsapp'; promise: Promise<unknown> }> = []
  if (emailConfigured) {
    tasks.push({ channel: 'email', promise: sendEmail() })
  }
  if (whatsappPayload && whatsappAccessToken && whatsappPhoneNumberId) {
    tasks.push({
      channel: 'whatsapp',
      promise: sendWhatsAppMessage(
        {
          accessToken: whatsappAccessToken,
          phoneNumberId: whatsappPhoneNumberId,
          apiVersion: whatsappApiVersion,
        },
        whatsappPayload,
      ),
    })
  }

  const results = await Promise.allSettled(tasks.map((task) => task.promise))
  const channelStatus: Record<string, { sent: boolean; skipped?: boolean; error?: string }> = {
    email: emailConfigured ? { sent: true } : { sent: false, skipped: true },
    whatsapp: body.type === 'order'
      ? (whatsappConfigured ? { sent: true } : { sent: false, skipped: true })
      : { sent: false, skipped: true },
  }

  let hasFailure = false
  results.forEach((result, index) => {
    const { channel } = tasks[index]
    if (result.status === 'rejected') {
      hasFailure = true
      const message = result.reason instanceof Error ? result.reason.message : String(result.reason)
      console.error(`Administrator ${channel} delivery failed:`, result.reason)
      channelStatus[channel] = { sent: false, error: message }
    }
  })

  if (hasFailure) {
    return response({ error: 'Administrator notification could not be sent to all channels.', ...channelStatus }, 502)
  }

  return response({ sent: true, ...channelStatus })
})
