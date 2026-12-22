import { getSeoOrigin, xmlEscape } from './seo-origin.js'

const publicPaths = ['/', '/menu', '/about', '/contact']

export default function handler(request, response) {
  try {
    const origin = getSeoOrigin(request)
    const urls = publicPaths
      .map((path) => `  <url><loc>${xmlEscape(new URL(path, `${origin}/`).href)}</loc></url>`)
      .join('\n')

    response.setHeader('Content-Type', 'application/xml; charset=utf-8')
    response.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400')
    response.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`)
  } catch (error) {
    console.error('Could not generate sitemap:', error)
    response.status(500).send('Sitemap could not be generated.')
  }
}
