import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  emailButton,
  emailFinePrint,
  emailHeading,
  emailLayout,
  emailParagraph,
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
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const resendApiKey = Deno.env.get('RESEND_API_KEY')
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL')
  const adminEmail = Deno.env.get('ADMIN_NOTIFICATION_EMAIL')
  if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !fromEmail || !adminEmail) {
    return response({ error: 'Contact acknowledgement email is not configured.' }, 500)
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return response({ error: 'Invalid request body.' }, 400)
  }
  if (!isRecord(payload)) return response({ error: 'Invalid request body.' }, 400)
  const id = payload.id
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return response({ error: 'A valid contact message id is required.' }, 400)
  }

  const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
  const { data: contact, error: contactError } = await service.from('contact_messages')
    .select('name,email,created_at')
    .eq('id', id)
    .maybeSingle()
  if (contactError) return response({ error: 'Could not load the contact message.' }, 500)
  if (!contact) return response({ error: 'Contact message not found.' }, 404)

  const ageMs = Date.now() - new Date(contact.created_at).getTime()
  if (ageMs < 0 || ageMs > 15 * 60 * 1000) {
    return response({ error: 'Contact acknowledgement is no longer available.' }, 403)
  }

  const siteUrl = Deno.env.get('SITE_URL')?.replace(/\/+$/, '')
  const replyHref = `mailto:${encodeURIComponent(adminEmail)}?subject=${encodeURIComponent('Re: SETEMI website enquiry')}`
  const html = emailLayout(
    `${emailHeading('MESSAGE RECEIVED', 'Thank you for getting in touch')}${emailParagraph(`Hello ${escapeHtml(contact.name)},`)}${emailParagraph('Your message has safely reached the SETEMI team. We appreciate you taking the time to write to us and will follow up if a reply is needed.')}${emailButton('Reply to the SETEMI team', replyHref)}${emailFinePrint('This is an automatic acknowledgement. If you need to add information, simply reply to this email.')}`,
    'We have received your message',
    siteUrl,
  )

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `contact-ack:${id}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [contact.email],
        reply_to: adminEmail,
        subject: 'SETEMI | We received your message',
        html,
      }),
    })
    const result = await resendResponse.json()
    if (!resendResponse.ok) throw new Error(result.message ?? 'Resend rejected the message.')
    return response({ sent: true })
  } catch (error) {
    console.error('Contact acknowledgement delivery failed:', error)
    return response({ error: 'The contact acknowledgement email could not be sent.' }, 502)
  }
})