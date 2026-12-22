import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { createStructuredData, PAGE_METADATA } from '../src/lib/seo.js'

const outputDirectory = resolve('dist')
const template = await readFile(resolve(outputDirectory, 'index.html'), 'utf8')
const siteOriginValue = process.env.VITE_SITE_URL
  || process.env.VERCEL_PROJECT_PRODUCTION_URL
  || process.env.VERCEL_URL
const siteOrigin = siteOriginValue
  ? new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(siteOriginValue) ? siteOriginValue : `https://${siteOriginValue}`).origin
  : ''

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

function setMeta(html, selector, replacement) {
  const tagPattern = new RegExp(`<meta\\s+${selector}[^>]*>`, 'i')
  return html.replace(tagPattern, replacement)
}

for (const [path, metadata] of Object.entries(PAGE_METADATA)) {
  const targetPath = path === '/' ? 'index.html' : `${path.slice(1)}/index.html`
  let html = template.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(metadata.title)}</title>`)
  html = setMeta(html, 'name="description"', `<meta name="description" content="${escapeHtml(metadata.description)}" />`)
  html = setMeta(html, 'property="og:title"', `<meta property="og:title" content="${escapeHtml(metadata.title)}" />`)
  html = setMeta(html, 'property="og:description"', `<meta property="og:description" content="${escapeHtml(metadata.description)}" />`)
  html = setMeta(html, 'name="twitter:title"', `<meta name="twitter:title" content="${escapeHtml(metadata.title)}" />`)
  html = setMeta(html, 'name="twitter:description"', `<meta name="twitter:description" content="${escapeHtml(metadata.description)}" />`)

  const canonicalUrl = siteOrigin ? new URL(path, `${siteOrigin}/`).href : ''
  const canonicalTag = canonicalUrl ? `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />` : ''
  html = html.replace(/<link\s+rel="canonical"[^>]*>/i, '')

  if (siteOrigin) {
    const pageUrl = new URL(path, `${siteOrigin}/`).href
    const imageUrl = new URL('/logo.png', `${siteOrigin}/`).href
    html = setMeta(html, 'property="og:image"', `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`)
    html = setMeta(html, 'name="twitter:image"', `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`)
    html = html.replace('</head>', `${canonicalTag}\n    <meta property="og:url" content="${escapeHtml(pageUrl)}" />\n    <script id="setemi-structured-data" type="application/ld+json">${JSON.stringify(createStructuredData(siteOrigin)).replace(/</g, '\\u003c')}</script>\n  </head>`)
  }

  const outputPath = resolve(outputDirectory, targetPath)
  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, html)
}
