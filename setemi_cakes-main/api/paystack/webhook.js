import { isValidPaystackSignature, completePaystackPayment } from '../../server/paystack.js'

export const config = { api: { bodyParser: false } }

async function readRawBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  return Buffer.concat(chunks)
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed.')

  const secretKey = process.env.PAYSTACK_SECRET_KEY
  if (!secretKey) return res.status(503).send('Paystack webhook is not configured.')

  try {
    const rawBody = await readRawBody(req)
    const signature = req.headers['x-paystack-signature']
    if (!isValidPaystackSignature(rawBody, signature, secretKey)) {
      return res.status(401).send('Invalid signature.')
    }

    const event = JSON.parse(rawBody.toString('utf8'))
    if (event.event !== 'charge.success') return res.status(200).send('Event ignored.')
    const reference = event.data?.reference
    if (typeof reference !== 'string' || !/^SET-[A-F0-9]{32}$/.test(reference)) {
      return res.status(400).send('Invalid transaction reference.')
    }

    const payment = await completePaystackPayment(reference)
    if (payment.emailNotice) {
      console.error(`Paystack payment email delivery failed for ${reference}.`)
      return res.status(500).send('Payment verified; email delivery will be retried.')
    }
    return res.status(200).send('Payment verified.')
  } catch (error) {
    console.error('Paystack webhook processing failed:', error)
    return res.status(500).send('Webhook processing failed.')
  }
}
