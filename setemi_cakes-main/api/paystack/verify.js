import { completePaystackPayment, isAllowedOrigin } from '../../server/paystack.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' })
  if (!isAllowedOrigin(req.headers.origin)) return res.status(403).json({ error: 'Payment verification request origin is not allowed.' })
  const reference = typeof req.body?.reference === 'string' ? req.body.reference.trim().toUpperCase() : ''
  if (!/^SET-[A-F0-9]{32}$/.test(reference)) {
    return res.status(400).json({ error: 'A valid payment reference is required.' })
  }

  try {
    const payment = await completePaystackPayment(reference)
    return res.status(200).json(payment)
  } catch (error) {
    console.error('Paystack verification failed:', error)
    return res.status(400).json({ error: 'Payment could not be verified. Do not retry payment until you have checked with SETEMI.' })
  }
}
