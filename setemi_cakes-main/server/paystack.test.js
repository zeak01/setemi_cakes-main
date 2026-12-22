import { createHmac } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAllowedOrigin, isValidPaystackSignature, paymentKoboForTotal } from './paystack.js'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Paystack helpers', () => {
  it('allows the Vercel production domain as a checkout origin', () => {
    vi.stubEnv('SITE_URL', '')
    vi.stubEnv('VERCEL_URL', 'setemi-cakes-git-main.vercel.app')
    vi.stubEnv('VERCEL_BRANCH_URL', '')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'setemi-cakes.vercel.app')

    expect(isAllowedOrigin('https://setemi-cakes.vercel.app')).toBe(true)
    expect(isAllowedOrigin('https://unrelated.example')).toBe(false)
  })

  it('converts an NGN order total to integer kobo', () => {
    expect(paymentKoboForTotal(1500)).toBe(150000)
    expect(paymentKoboForTotal('1250.5')).toBe(125050)
    expect(() => paymentKoboForTotal(0)).toThrow(/invalid/i)
    expect(() => paymentKoboForTotal(Number.POSITIVE_INFINITY)).toThrow(/invalid/i)
  })

  it('checks webhook signatures using the raw request body', () => {
    const body = Buffer.from('{"event":"charge.success"}')
    const secret = 'paystack-test-secret'
    const signature = createHmac('sha512', secret).update(body).digest('hex')

    expect(isValidPaystackSignature(body, signature, secret)).toBe(true)
    expect(isValidPaystackSignature(body, signature, 'wrong-secret')).toBe(false)
    expect(isValidPaystackSignature(body, 'bad-signature', secret)).toBe(false)
    expect(isValidPaystackSignature('not-a-buffer', signature, secret)).toBe(false)
  })
})
