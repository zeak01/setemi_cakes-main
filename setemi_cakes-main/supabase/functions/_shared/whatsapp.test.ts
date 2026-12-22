import { describe, expect, it, vi } from 'vitest'
import {
  buildOrderTemplateParams,
  buildWhatsAppPayload,
  DEFAULT_ADMIN_WHATSAPP_NUMBER,
  formatOrderWhatsAppText,
  normalizeWhatsAppPhone,
  sendWhatsAppMessage,
} from './whatsapp'

const sampleOrder = {
  id: '11111111-2222-3333-4444-555555555555',
  public_reference: 'SET-0123456789ABCDEF0123456789ABCDEF',
  customer_name: 'Ada Obi',
  customer_phone: '+2348012345678',
  customer_email: 'ada@example.com',
  fulfillment: 'delivery',
  delivery_address: '12 Victoria Island, Lagos',
  total: 18500,
  payment_method: 'paystack',
  payment_status: 'unpaid',
}

const sampleItems = [
  { product_name_snapshot: 'Meat Pie', quantity: 2, unit_price_snapshot: 1500, line_total: 3000 },
  { product_name_snapshot: 'Chocolate Cake', quantity: 1, unit_price_snapshot: 15500, line_total: 15500 },
]

describe('WhatsApp Cloud API helpers', () => {
  it('normalizes the default Nigerian WhatsApp number to digits only', () => {
    expect(DEFAULT_ADMIN_WHATSAPP_NUMBER).toBe('+2347036379443')
    expect(normalizeWhatsAppPhone(DEFAULT_ADMIN_WHATSAPP_NUMBER)).toBe('2347036379443')
    expect(normalizeWhatsAppPhone(' +234 703-637-9443 ')).toBe('2347036379443')
    expect(() => normalizeWhatsAppPhone('123')).toThrow(/invalid/i)
  })

  it('formats a readable order alert message with items and admin link', () => {
    const text = formatOrderWhatsAppText(sampleOrder, sampleItems, 'https://setemi.example')

    expect(text).toContain('SET-0123456789ABCDEF0123456789ABCDEF')
    expect(text).toContain('Ada Obi')
    expect(text).toContain('+2348012345678')
    expect(text).toContain('12 Victoria Island, Lagos')
    expect(text).toContain('2x Meat Pie')
    expect(text).toContain('1x Chocolate Cake')
    expect(text).toContain('https://setemi.example/admin/orders/11111111-2222-3333-4444-555555555555')
  })

  it('builds a text payload when no template is configured', () => {
    const payload = buildWhatsAppPayload({
      to: DEFAULT_ADMIN_WHATSAPP_NUMBER,
      text: 'New order arrived',
    })

    expect(payload).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '2347036379443',
      type: 'text',
      text: {
        preview_url: false,
        body: 'New order arrived',
      },
    })
  })

  it('builds a template payload when a template name is configured', () => {
    const params = buildOrderTemplateParams(sampleOrder, sampleItems)
    const payload = buildWhatsAppPayload({
      to: DEFAULT_ADMIN_WHATSAPP_NUMBER,
      text: 'Fallback text',
      templateName: 'order_alert',
      templateLang: 'en_US',
      templateParams: params,
    })

    expect(payload).toMatchObject({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '2347036379443',
      type: 'template',
      template: {
        name: 'order_alert',
        language: { code: 'en_US' },
      },
    })
    expect((payload.template as { components: Array<{ parameters: Array<{ text: string }> }> }).components[0].parameters).toHaveLength(6)
  })

  it('posts to Meta Graph API and surfaces errors on non-2xx responses', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messages: [{ id: 'wamid.123' }] }),
    })

    await sendWhatsAppMessage(
      { accessToken: 'token-123', phoneNumberId: 'phone-id-456', apiVersion: 'v22.0' },
      { messaging_product: 'whatsapp', to: '2347036379443' },
      okFetch as unknown as typeof fetch,
    )

    expect(okFetch).toHaveBeenCalledWith(
      'https://graph.facebook.com/v22.0/phone-id-456/messages',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer token-123',
        }),
      }),
    )

    const errorFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'Invalid OAuth access token.' } }),
    })

    await expect(
      sendWhatsAppMessage(
        { accessToken: 'bad', phoneNumberId: 'phone-id-456' },
        { messaging_product: 'whatsapp', to: '2347036379443' },
        errorFetch as unknown as typeof fetch,
      ),
    ).rejects.toThrow('Invalid OAuth access token.')
  })
})
