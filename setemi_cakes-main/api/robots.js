import { getSeoOrigin } from './seo-origin.js'

export default function handler(request, response) {
  try {
    const origin = getSeoOrigin(request)
    response.setHeader('Content-Type', 'text/plain; charset=utf-8')
    response.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400')
    response.status(200).send([
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /cart',
      'Disallow: /checkout',
      'Disallow: /order-confirmation/',
      `Sitemap: ${origin}/sitemap.xml`,
      '',
    ].join('\n'))
  } catch (error) {
    console.error('Could not generate robots.txt:', error)
    response.status(500).send('Robots policy could not be generated.')
  }
}
