export const DEFAULT_ADMIN_WHATSAPP_NUMBER = '+2347036379443'
export const DEFAULT_WHATSAPP_API_VERSION = 'v22.0'

export interface OrderAlertDetails {
  id: string
  public_reference: string
  customer_name: string
  customer_phone: string
  customer_email: string | null
  fulfillment: string
  delivery_address: string | null
  total: number | string
  payment_method: string
  payment_status: string
}

export interface OrderAlertItem {
  product_name_snapshot: string
  quantity: number | string
  unit_price_snapshot: number | string
  line_total: number | string
}

export interface WhatsAppConfig {
  accessToken: string
  phoneNumberId: string
  apiVersion?: string
}

export interface WhatsAppPayloadOptions {
  to: string
  text: string
  templateName?: string
  templateLang?: string
  templateParams?: string[]
}

/**
 * Normalizes a phone number into digits-only E.164 format expected by Meta's WhatsApp Cloud API.
 */
export function normalizeWhatsAppPhone(phone: string): string {
  const digits = String(phone ?? '').replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) {
    throw new Error('Invalid WhatsApp phone number.')
  }
  return digits
}

function formatNaira(value: unknown): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(Number(value))
}

/**
 * Formats a concise, readable order alert message for WhatsApp.
 */
export function formatOrderWhatsAppText(
  order: OrderAlertDetails,
  items: OrderAlertItem[],
  siteUrl?: string,
): string {
  const itemLines = items.length
    ? items.map((item) => `- ${Number(item.quantity)}x ${item.product_name_snapshot} (${formatNaira(item.line_total)})`)
    : ['- No line items recorded']

  const lines = [
    `*New SETEMI Order: ${order.public_reference}*`,
    `Customer: ${order.customer_name}`,
    `Phone: ${order.customer_phone}`,
    `Email: ${order.customer_email || 'Not provided'}`,
    `Fulfilment: ${order.fulfillment}`,
    ...(order.delivery_address ? [`Delivery address: ${order.delivery_address}`] : []),
    `Payment: ${order.payment_method} (${order.payment_status})`,
    '',
    '*Items:*',
    ...itemLines,
    '',
    `*Total: ${formatNaira(order.total)}*`,
  ]

  if (siteUrl) {
    lines.push(`Admin: ${siteUrl}/admin/orders/${encodeURIComponent(order.id)}`)
  }

  return lines.join('\n')
}

/**
 * Builds template parameters for a pre-approved Meta WhatsApp order alert template.
 */
export function buildOrderTemplateParams(
  order: OrderAlertDetails,
  items: OrderAlertItem[],
): string[] {
  const itemsSummary = items.length
    ? items.map((item) => `${Number(item.quantity)}x ${item.product_name_snapshot}`).join(', ')
    : 'No items'

  return [
    order.public_reference,
    order.customer_name,
    order.customer_phone,
    order.fulfillment,
    formatNaira(order.total),
    itemsSummary.slice(0, 500),
  ]
}

/**
 * Builds the request payload for Meta's WhatsApp Cloud API messages endpoint.
 */
export function buildWhatsAppPayload({
  to,
  text,
  templateName,
  templateLang = 'en',
  templateParams = [],
}: WhatsAppPayloadOptions): Record<string, unknown> {
  const normalizedTo = normalizeWhatsAppPhone(to)
  const cleanTemplateName = templateName?.trim()

  if (cleanTemplateName) {
    return {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: normalizedTo,
      type: 'template',
      template: {
        name: cleanTemplateName,
        language: { code: templateLang.trim() || 'en' },
        ...(templateParams.length
          ? {
              components: [
                {
                  type: 'body',
                  parameters: templateParams.map((value) => ({ type: 'text', text: value })),
                },
              ],
            }
          : {}),
      },
    }
  }

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: normalizedTo,
    type: 'text',
    text: {
      preview_url: false,
      body: text,
    },
  }
}

/**
 * Sends a WhatsApp message via Meta's WhatsApp Cloud API.
 */
export async function sendWhatsAppMessage(
  config: WhatsAppConfig,
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<unknown> {
  const version = config.apiVersion?.trim() || DEFAULT_WHATSAPP_API_VERSION
  const endpoint = `https://graph.facebook.com/${encodeURIComponent(version)}/${encodeURIComponent(config.phoneNumberId)}/messages`

  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const result = await res.json().catch(() => null)
  if (!res.ok) {
    const message = result?.error?.message || `Meta WhatsApp API returned ${res.status}.`
    throw new Error(message)
  }

  return result
}
