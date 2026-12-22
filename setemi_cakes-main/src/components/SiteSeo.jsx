import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { createStructuredData, DEFAULT_DESCRIPTION, PAGE_METADATA, SITE_NAME } from '../lib/seo'

function updateMeta(selector, attribute, value) {
  let element = document.head.querySelector(selector)
  if (!element) {
    element = document.createElement('meta')
    document.head.append(element)
  }
  element.setAttribute(attribute, value)
}

function getPublicOrigin() {
  const configuredOrigin = import.meta.env.VITE_SITE_URL
  return (configuredOrigin || window.location.origin).replace(/\/+$/, '')
}

export default function SiteSeo() {
  const { pathname } = useLocation()

  useEffect(() => {
    const origin = getPublicOrigin()
    const metadata = PAGE_METADATA[pathname]
    const privatePage = pathname.startsWith('/admin')
      || pathname === '/cart'
      || pathname === '/checkout'
      || pathname.startsWith('/order-confirmation/')
    const title = metadata?.title ?? `${SITE_NAME} | Order Online`
    const description = metadata?.description ?? DEFAULT_DESCRIPTION
    const pageUrl = new URL(pathname, `${origin}/`).href
    const imageUrl = new URL('/logo.png', `${origin}/`).href
    const robots = privatePage
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large'

    document.title = title
    updateMeta('meta[name="description"]', 'content', description)
    updateMeta('meta[name="robots"]', 'content', robots)
    updateMeta('meta[property="og:site_name"]', 'content', SITE_NAME)
    updateMeta('meta[property="og:title"]', 'content', title)
    updateMeta('meta[property="og:description"]', 'content', description)
    updateMeta('meta[property="og:type"]', 'content', 'website')
    updateMeta('meta[property="og:url"]', 'content', pageUrl)
    updateMeta('meta[property="og:image"]', 'content', imageUrl)
    updateMeta('meta[property="og:image:alt"]', 'content', SITE_NAME)
    updateMeta('meta[name="twitter:card"]', 'content', 'summary')
    updateMeta('meta[name="twitter:title"]', 'content', title)
    updateMeta('meta[name="twitter:description"]', 'content', description)
    updateMeta('meta[name="twitter:image"]', 'content', imageUrl)

    let canonical = document.head.querySelector('link[rel="canonical"]')
    if (privatePage) {
      canonical?.remove()
    } else {
      if (!canonical) {
        canonical = document.createElement('link')
        canonical.rel = 'canonical'
        document.head.append(canonical)
      }
      canonical.href = pageUrl
    }

    let structuredData = document.getElementById('setemi-structured-data')
    if (!privatePage) {
      const schema = createStructuredData(origin)
      if (!structuredData) {
        structuredData = document.createElement('script')
        structuredData.id = 'setemi-structured-data'
        structuredData.type = 'application/ld+json'
        document.head.append(structuredData)
      }
      structuredData.textContent = JSON.stringify(schema).replace(/</g, '\\u003c')
    } else {
      structuredData?.remove()
    }
  }, [pathname])

  return null
}
