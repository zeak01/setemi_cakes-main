export function getSeoOrigin(request) {
  const configuredOrigin = process.env.SITE_URL
    || process.env.VERCEL_PROJECT_PRODUCTION_URL
    || process.env.VERCEL_URL
  const forwardedHost = request.headers['x-forwarded-host']
  const requestHost = Array.isArray(forwardedHost)
    ? forwardedHost[0]
    : forwardedHost || request.headers.host
  const originValue = configuredOrigin || requestHost

  if (!originValue) throw new Error('Set SITE_URL or deploy the site with a public hostname.')

  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(originValue)
    ? originValue
    : `https://${originValue.split(',')[0].trim()}`
  const origin = new URL(candidate)

  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password) {
    throw new Error('SITE_URL must be a public HTTP or HTTPS origin.')
  }

  return origin.origin
}

export function xmlEscape(value) {
  return value.replace(/[<>&'"]/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  })[character])
}
