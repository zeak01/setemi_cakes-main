import { describe, expect, it } from 'vitest'
import { emailButton, emailInfoRows, emailLayout, escapeHtml } from './email'

describe('transactional email templates', () => {
  it('escapes customer-controlled values', () => {
    expect(escapeHtml('<Ada & Co>')).toBe('&lt;Ada &amp; Co&gt;')
    expect(emailInfoRows([{ label: 'Name', value: escapeHtml('<Ada>') }])).toContain('&lt;Ada&gt;')
  })

  it('renders a responsive branded shell and escaped preheader', () => {
    const html = emailLayout('<p>Order received</p>', '<New order & update>', 'https://setemi.example')

    expect(html).toContain('SETEMI')
    expect(html).toContain('max-width:600px')
    expect(html).toContain('&lt;New order &amp; update&gt;')
    expect(html).toContain('https://setemi.example')
  })

  it('escapes links and button labels', () => {
    const html = emailButton('Track <order>', 'https://setemi.example/track?a=1&b=2')

    expect(html).toContain('Track &lt;order&gt;')
    expect(html).toContain('https://setemi.example/track?a=1&amp;b=2')
  })
})
