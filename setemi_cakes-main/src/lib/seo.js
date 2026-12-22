export const SITE_NAME = 'SETEMI Cakes and Varieties'
export const DEFAULT_DESCRIPTION = 'Explore freshly prepared meals, pastries and treats. Browse the SETEMI menu and send an order request online.'
export const PAGE_METADATA = {
  '/': {
    title: 'SETEMI Cakes and Varieties | Meals, Pastries & Treats',
    description: DEFAULT_DESCRIPTION,
  },
  '/menu': {
    title: 'Menu | SETEMI Cakes and Varieties',
    description: 'Browse the SETEMI menu of meals, pastries, snacks and treats. Find something you love and send an order request online.',
  },
  '/about': {
    title: 'About SETEMI | Food Made for the Moments That Matter',
    description: 'Learn about SETEMI Cakes and Varieties and our welcoming selection of meals, pastries and treats, prepared for everyday moments and special occasions.',
  },
  '/contact': {
    title: 'Contact SETEMI Cakes and Varieties',
    description: 'Contact the SETEMI team with questions about the menu, an order or a special occasion.',
  },
  '/track-order': {
    title: 'Track an Order | SETEMI Cakes and Varieties',
    description: 'Check the latest update for your SETEMI order using your order reference and checkout phone number.',
  },
}

export function createStructuredData(origin) {
  const imageUrl = new URL('/logo.png', `${origin}/`).href
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: SITE_NAME,
        url: `${origin}/`,
        inLanguage: 'en',
        publisher: { '@id': `${origin}/#business` },
      },
      {
        '@type': 'FoodEstablishment',
        '@id': `${origin}/#business`,
        name: SITE_NAME,
        url: `${origin}/`,
        description: DEFAULT_DESCRIPTION,
        image: imageUrl,
        logo: imageUrl,
        hasMenu: `${origin}/menu`,
        currenciesAccepted: 'NGN',
      },
    ],
  }
}
