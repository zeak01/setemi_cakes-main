import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, ImagePlus, Images, LockKeyhole, Mail, Menu as MenuIcon, MessageSquare, Minus, Plus, Search, ShoppingBag, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { DEMO_MODE } from './data'
import { useCart } from './useCart'
import { supabase } from './lib/supabase'
import { calculateSubtotal, calculateTotal, createDemoReference, filterProducts, formatNaira, getAllowedOrderTransitions, getCartCount, isValidCheckout, isValidOrderReference, updateCartQuantity } from './lib/business'
import { BrandMark, EmptyState, GalleryPicker, ImagePickerField, ImageWithFallback, ProductCard, SiteFooter, SiteHeader, SkeletonLoader } from './components'
import SiteSeo from './components/SiteSeo'
import { useStoreData } from './hooks/useStoreData'

const FOOD_IMAGE = 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1800&q=90'
const HERO_SLIDES = [
  {
    image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=2200&q=90',
    eyebrow: 'A TABLE WORTH GATHERING AROUND',
    title: <>A little more<br /><em>extraordinary.</em></>,
    description: 'Thoughtful bites, warm hospitality and something lovely for every kind of occasion.',
    action: 'Discover the menu',
    alt: 'A beautifully prepared dining spread',
  },
  {
    image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=2200&q=90',
    eyebrow: 'THE ART OF A GOOD TREAT',
    title: <>Made with care.<br /><em>Enjoyed slowly.</em></>,
    description: 'From golden pastries to sweet little pauses, find a favourite worth coming back for.',
    action: 'Explore the treats',
    alt: 'Freshly baked artisan bread',
  },
  {
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=2200&q=90',
    eyebrow: 'COMFORT, BEAUTIFULLY SERVED',
    title: <>Come hungry.<br /><em>Leave happy.</em></>,
    description: 'Comforting classics and satisfying meals, prepared to make an ordinary day feel special.',
    action: 'Find your next meal',
    alt: 'A colorful, freshly prepared rice meal',
  },
]
gsap.registerPlugin(ScrollTrigger)

function HomePage() {
  const { addItem } = useCart()
  const { products, loading, error } = useStoreData()
  const featured = products.filter((product) => product.isFeatured || product.is_featured).slice(0, 4)
  const [activeSlide, setActiveSlide] = useState(0)
  const [heroSlides, setHeroSlides] = useState(HERO_SLIDES)
  const slide = heroSlides[activeSlide] ?? heroSlides[0]

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    supabase.from('site_settings').select('setting_value').eq('setting_key', 'hero_slides').maybeSingle().then(({ data, error: settingsError }) => {
      if (settingsError) {
        console.error('Could not load hero slides:', settingsError.message)
        return
      }
      const images = data?.setting_value?.images
      if (active && Array.isArray(images) && images.length === HERO_SLIDES.length && images.every((image) => typeof image === 'string' && image.trim())) {
        setHeroSlides(HERO_SLIDES.map((item, index) => ({ ...item, image: images[index] })))
      }
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = window.setInterval(() => setActiveSlide((current) => (current + 1) % HERO_SLIDES.length), 6500)
    return () => window.clearInterval(timer)
  }, [])

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const context = gsap.context(() => {
      gsap.from('.hero-copy > *', { y: 16, opacity: 0, duration: 0.55, stagger: 0.08, ease: 'power2.out' })
      gsap.utils.toArray('.section-heading, .category-card, .product-card, .manifesto > *, .home-cta > *').forEach((element) => {
        gsap.from(element, {
          y: 18,
          opacity: 0.4,
          duration: 0.55,
          ease: 'power2.out',
          scrollTrigger: { trigger: element, start: 'top 88%', once: true },
        })
      })
    })
    return () => context.revert()
  }, [featured.length])

  return (
    <>
      <section className="hero hero-carousel" aria-label="SETEMI highlights">
        {heroSlides.map((item, index) => <ImageWithFallback key={`${index}-${item.image}`} className={`hero-slide-image ${index === activeSlide ? 'active' : ''}`} src={item.image} alt={item.alt} loading={index === activeSlide ? 'eager' : 'lazy'} />)}
        <div className="hero-shade" />
        <div className="hero-copy" key={activeSlide}>
          <div className="eyebrow"><span className="eyebrow-mark" /> {slide.eyebrow}</div>
          <h1>{slide.title}</h1>
          <p>{slide.description}</p>
          <div className="hero-actions">
            <Link to="/menu" className="button button-cream">{slide.action} <ArrowRight size={17} /></Link>
            <Link to="/about" className="hero-story-link">A taste of SETEMI <ArrowDownRight size={16} /></Link>
          </div>
        </div>
        <div className="hero-carousel-footer">
          <span className="hero-caption">{String(activeSlide + 1).padStart(2, '0')} / 0{heroSlides.length} <i /> MADE FOR THE MOMENTS THAT MATTER</span>
          <div className="hero-carousel-controls" aria-label="Hero image controls">
            <button type="button" aria-label="Previous highlight" onClick={() => setActiveSlide((activeSlide + HERO_SLIDES.length - 1) % HERO_SLIDES.length)}><ChevronLeft size={18} /></button>
            {heroSlides.map((item, index) => <button key={item.eyebrow} type="button" className={`hero-dot ${index === activeSlide ? 'active' : ''}`} aria-label={`Show highlight ${index + 1}`} aria-pressed={index === activeSlide} onClick={() => setActiveSlide(index)} />)}
            <button type="button" aria-label="Next highlight" onClick={() => setActiveSlide((activeSlide + 1) % HERO_SLIDES.length)}><ChevronRight size={18} /></button>
          </div>
        </div>
      </section>

      <section className="hospitality-strip" aria-label="The SETEMI experience">
        <div><span>01</span><strong>Made for the moment</strong><small>A treat, a meal, a reason to gather.</small></div>
        <div><span>02</span><strong>Thoughtfully prepared</strong><small>Comforting favourites, with care.</small></div>
        <div><span>03</span><strong>Easy to enjoy</strong><small>Browse, order and follow your request.</small></div>
      </section>

      <section className="category-section section-pad" id="favourites">
        <div className="section-heading">
          <div><div className="eyebrow">A LITTLE SOMETHING FOR EVERY CRAVING</div><h2>Find your <em>favourite.</em></h2></div>
          <Link to="/menu" className="text-link">View the full menu <ArrowUpRight size={16} /></Link>
        </div>
        {DEMO_MODE && <p className="demo-note"><Sparkles size={14} /> Demo menu — sample prices are for display only and must be replaced by SETEMI.</p>}
        {loading ? <SkeletonLoader variant="cards" count={4} /> : error ? <div className="form-error" role="alert">{error}</div> : featured.length ? <div className="product-grid">{featured.map((product) => <ProductCard key={product.id} product={product} onAdd={() => addItem(product)} />)}</div> : <EmptyState icon={ShoppingBag} title="Our favourites are on their way." description="SETEMI's selected products will appear here as soon as they're added from the dashboard." />}
      </section>

      <section className="occasion-section">
        <div className="occasion-photo"><ImageWithFallback src="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1300&q=85" alt="A warm table set for a special gathering" /></div>
        <div className="occasion-copy"><div className="eyebrow">A LITTLE SOMETHING TO CELEBRATE</div><h2>Make room for<br /><em>something lovely.</em></h2><p>Planning a gathering, a thoughtful treat or simply a good meal? Let SETEMI help make the occasion feel a little more special.</p><Link to="/contact" className="text-link">Plan something with us <ArrowUpRight size={16} /></Link></div>
      </section>

      <section className="manifesto section-pad">
        <div className="manifesto-mark">✳</div>
        <div className="eyebrow">THE SETEMI WAY</div>
        <h2>Little moments.<br /><em>Made delicious.</em></h2>
        <p>Every craving deserves something lovely. We bring together comforting classics and tasty treats, made with care for the moments that matter — big or small.</p>
        <Link to="/about" className="button button-cream">Get to know us <ArrowRight size={17} /></Link>
      </section>
      <section className="home-cta">
        <div><div className="eyebrow">READY WHEN YOU ARE</div><h2>Your next favourite<br /><em>is on the menu.</em></h2></div>
        <Link to="/menu" className="button button-dark">Order something good <ArrowRight size={17} /></Link>
      </section>
    </>
  )
}

function MenuPage() {
  const { addItem } = useCart()
  const { products, categories, loading, error } = useStoreData()
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category') ?? 'All'
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('featured')
  const filtered = useMemo(() => filterProducts(products, { category, search, sort }), [products, category, search, sort])

  return (
    <main className="page-shell menu-page">
      <div className="page-intro"><div className="eyebrow">GOOD THINGS ARE COOKING</div><h1>Our <em>menu.</em></h1><p>A little comfort, a little joy — find what you're craving.</p></div>
      {DEMO_MODE && <p className="demo-note"><Sparkles size={14} /> Demonstration menu and prices. Confirm actual prices with SETEMI before ordering.</p>}
      <div className="menu-controls">
        <label className="search-box"><Search size={18} /><input aria-label="Search menu" placeholder="Search something delicious..." value={search} onChange={(event) => setSearch(event.target.value)} />{search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}><X size={16} /></button>}</label>
        <label className="sort-control"><span>Sort by</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured</option><option value="name">Name, A–Z</option><option value="price-asc">Price, low to high</option><option value="price-desc">Price, high to low</option></select><ChevronDown size={15} /></label>
      </div>
      <div className="filter-row" aria-label="Filter products by category">
        {['All', ...categories.map(({ name }) => name)].map((name) => <button className={`filter-chip ${category === name ? 'active' : ''}`} key={name} onClick={() => setSearchParams(name === 'All' ? {} : { category: name })}>{name}</button>)}
      </div>
      {loading ? <SkeletonLoader variant="cards" count={4} /> : error ? <div className="form-error" role="alert">{error}</div> : filtered.length ? <div className="product-grid menu-grid">{filtered.map((product) => <ProductCard key={product.id} product={product} onAdd={() => addItem(product)} />)}</div> : <EmptyState icon={Search} title="Nothing on the plate just yet." description={products.length ? 'Try another search or category.' : 'Our menu is being prepared. Please check back soon.'} action={<button className="button button-dark" onClick={() => { setSearch(''); setSearchParams({}) }}>Show all items</button>} />}
      <section className="menu-invitation"><div><div className="eyebrow">MAKING IT A GATHERING?</div><h2>Good things are<br /><em>better together.</em></h2><p>Have a special occasion or a larger order in mind? Get in touch to discuss what you need.</p></div><Link to="/contact" className="button button-dark">Talk to SETEMI <ArrowRight size={17} /></Link></section>
    </main>
  )
}

function ProductDetailPage() {
  const { slug } = useParams()
  const { addItem } = useCart()
  const { products, loading, error } = useStoreData()
  const [added, setAdded] = useState(false)
  const product = products.find((item) => item.slug === slug || item.id === slug)
  const image = product?.image || product?.image_url
  const category = product?.category || product?.categories?.name || 'SETEMI favourite'
  const available = product?.isAvailable ?? product?.is_available ?? true

  function addProduct() {
    if (!product || !available) return
    addItem(product)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1400)
  }

  if (loading) return <main className="page-shell product-detail-page"><SkeletonLoader /></main>
  if (error) return <main className="page-shell product-detail-page"><div className="form-error" role="alert">{error}</div><Link className="continue-link" to="/menu"><ChevronLeft size={15} /> Back to the menu</Link></main>
  if (!product) return <main className="page-shell product-detail-page"><EmptyState icon={ShoppingBag} title="We couldn't find that product." description="It may no longer be on the menu. Browse the menu to see what's available." action={<Link className="button button-dark" to="/menu">Explore the menu <ArrowRight size={17} /></Link>} /></main>

  return <main className="page-shell product-detail-page">
    <Link className="continue-link product-detail-back" to="/menu"><ChevronLeft size={15} /> Back to the menu</Link>
    <section className="product-detail-layout">
      <div className="product-detail-image"><ImageWithFallback src={image} alt={product.name} loading="eager" /></div>
      <div className="product-detail-copy">
        <div className="eyebrow">{category}</div>
        <h1>{product.name}</h1>
        <strong className="product-detail-price">{formatNaira(product.price)}{DEMO_MODE && <small> sample price</small>}</strong>
        <p className="product-detail-description">{product.description || 'Prepared with care by SETEMI Cakes and Varieties.'}</p>
        <div className={`product-detail-availability ${available ? '' : 'unavailable'}`}>{available ? 'Made to order' : 'Currently unavailable'}</div>
        <button className="button button-dark product-detail-add" type="button" onClick={addProduct} disabled={!available}>
          {added ? 'Added to your bag' : available ? 'Add to bag' : 'Currently unavailable'}
          {available && <ArrowRight size={17} />}
        </button>
        <p className="product-detail-note">{supabase ? 'The product subtotal is paid securely through Paystack. Delivery fees and fulfilment details are confirmed separately by SETEMI.' : 'Availability, final pricing and any delivery fees will be confirmed by SETEMI before fulfilment.'}</p>
      </div>
    </section>
  </main>
}

function CartPage() {
  const { items, setItems, removeItem, clearCart } = useCart()
  const subtotal = calculateSubtotal(items)
  return (
    <main className="page-shell cart-page">
      <div className="page-intro"><div className="eyebrow">GOOD CHOICES, RIGHT HERE</div><h1>Your <em>bag.</em></h1><p>Take a look at the lovely things you've picked.</p></div>
      {items.length === 0 ? <div className="empty-state"><span className="empty-icon"><ShoppingBag size={22} /></span><h2>Your bag is taking a little break.</h2><p>There's plenty to make your day. Go on, have a look.</p><Link className="button button-dark" to="/menu">Explore the menu <ArrowRight size={17} /></Link></div> : <div className="cart-layout">
        <div className="cart-list">
          {items.map(({ product, quantity }) => <article className="cart-row" key={product.id}>
            <ImageWithFallback src={product.image || product.image_url} alt={product.name} />
            <div className="cart-item-copy"><span className="product-category">{product.category}</span><h2>{product.name}</h2><span className="cart-price">{formatNaira(product.price)} {DEMO_MODE && <small>each · sample price</small>}</span>
              <div className="quantity-control"><button aria-label={`Decrease ${product.name} quantity`} onClick={() => setItems((current) => updateCartQuantity(current, product.id, quantity - 1))}><Minus size={14} /></button><span>{quantity}</span><button aria-label={`Increase ${product.name} quantity`} onClick={() => setItems((current) => updateCartQuantity(current, product.id, quantity + 1))}><Plus size={14} /></button></div>
            </div>
            <div className="cart-line-total"><strong>{formatNaira(product.price * quantity)}</strong><button className="icon-button remove-button" aria-label={`Remove ${product.name}`} onClick={() => removeItem(product.id)}><Trash2 size={16} /></button></div>
          </article>)}
          <button className="text-link clear-cart" onClick={clearCart}>Clear bag</button>
        </div>
        <aside className="order-summary"><div className="eyebrow">YOUR ORDER</div><h2>A good choice.</h2><div className="summary-line"><span>Subtotal</span><strong>{formatNaira(subtotal)}</strong></div><div className="summary-line"><span>Delivery</span><span>Confirmed with SETEMI</span></div><div className="summary-total"><span>{supabase ? 'Paystack charge' : 'Estimated total'}</span><strong>{formatNaira(subtotal)}</strong></div><p>{supabase ? 'Paystack collects the product subtotal only. Delivery fees are confirmed separately.' : 'Delivery fees and final prices will be confirmed by SETEMI before your order is fulfilled.'}</p><Link to="/checkout" className="button button-dark full-button">Continue to checkout <ArrowRight size={17} /></Link><Link to="/menu" className="continue-link"><ChevronLeft size={15} /> Keep exploring</Link></aside>
      </div>}
      <div className="cart-note"><span className="eyebrow">A NOTE FROM SETEMI</span><p>{supabase ? 'The product subtotal is paid securely through Paystack at checkout. Delivery fees and fulfilment details are confirmed separately by SETEMI.' : 'Your request is reviewed by the team. Product availability, final prices, delivery charges and payment arrangements are confirmed with you before fulfilment.'}</p></div>
    </main>
  )
}

function CheckoutPage() {
  const { items, clearCart } = useCart()
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', fulfillment: 'pickup', address: '', notes: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const subtotal = calculateSubtotal(items)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!items.length) {
      setError('Your bag is empty. Add something from the menu before checking out.')
      return
    }
    const validation = isValidCheckout(form)
    if (validation) {
      setError(validation)
      return
    }
    setSubmitting(true)
    try {
      if (supabase) {
        const response = await fetch('/api/paystack/initialize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer: form,
            items: items.map(({ product, quantity }) => ({ product_id: product.id, quantity })),
          }),
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Paystack checkout could not be started.')
        if (!result.authorizationUrl) throw new Error('Paystack did not return a payment link.')
        sessionStorage.setItem('setemi.payment.emailNotice', result.emailNotice || '')
        window.location.assign(result.authorizationUrl)
        return
      }

      const order = { reference: createDemoReference(), subtotal, total: subtotal, demo: true }
      sessionStorage.setItem(`setemi.confirmation.${order.reference}`, JSON.stringify({
        ...order,
        itemCount: getCartCount(items),
        emailProvided: Boolean(form.email.trim()),
        paymentStatus: 'unpaid',
      }))
      clearCart()
      setSubmitted(true)
      navigate(`/order-confirmation/${encodeURIComponent(order.reference)}`, { replace: true })
    } catch (submitError) {
      setError(submitError.message || "We couldn't submit this order. Please try again or contact SETEMI.")
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) return null
  if (!items.length) return <main className="page-shell"><div className="empty-state"><span className="empty-icon"><ShoppingBag size={22} /></span><h2>Your bag is empty.</h2><p>Pick something from the menu to get started.</p><Link className="button button-dark" to="/menu">Explore the menu <ArrowRight size={17} /></Link></div></main>

  return (
    <main className="page-shell checkout-page">
      <div className="page-intro"><div className="eyebrow">ALMOST THERE</div><h1>Let's make it <em>yours.</em></h1><p>Share a few details and SETEMI will take it from here.</p></div>
      {DEMO_MODE && <div className="notice-banner"><Sparkles size={17} /><span>Demo mode — no order is sent to SETEMI or saved. This checkout only previews the request flow.</span></div>}
      {!supabase && <div className="notice-banner notice-warn"><LockKeyhole size={17} /><span>Payment is not configured. This checkout records a demo order only; no payment is taken.</span></div>}
      {error && <div className="form-error" role="alert">{error}</div>}
      <form className="checkout-layout" onSubmit={handleSubmit}>
        <div className="checkout-form">
          <section className="form-section"><div className="form-section-title"><span>01</span><div><h2>Who are we making this for?</h2><p>We'll use these details to follow up on your order and send email updates.</p></div></div>
            <label className="field-label">Full name<input autoComplete="name" required maxLength="100" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Your name" /></label>
            <div className="field-row"><label className="field-label">Phone number<input type="tel" autoComplete="tel" required maxLength="30" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+234..." /></label><label className="field-label">Email address<input type="email" autoComplete="email" required maxLength="254" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label></div>
          </section>
          <section className="form-section"><div className="form-section-title"><span>02</span><div><h2>How should we get it to you?</h2><p>Final arrangements will be confirmed by SETEMI.</p></div></div>
            <div className="fulfillment-options"><label className={`fulfillment-option ${form.fulfillment === 'pickup' ? 'selected' : ''}`}><input type="radio" name="fulfillment" value="pickup" checked={form.fulfillment === 'pickup'} onChange={(e) => setForm({ ...form, fulfillment: e.target.value })} /><span className="radio-dot" /><span><strong>I'll pick it up</strong><small>Pickup arrangements to be confirmed</small></span></label><label className={`fulfillment-option ${form.fulfillment === 'delivery' ? 'selected' : ''}`}><input type="radio" name="fulfillment" value="delivery" checked={form.fulfillment === 'delivery'} onChange={(e) => setForm({ ...form, fulfillment: e.target.value })} /><span className="radio-dot" /><span><strong>Delivery</strong><small>Availability and fee to be confirmed</small></span></label></div>
            {form.fulfillment === 'delivery' && <label className="field-label">Delivery address<textarea required rows="3" maxLength="500" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, area, city" /></label>}
            <label className="field-label">Anything else? <span className="optional">(optional)</span><textarea rows="3" maxLength="500" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Add a note for the team..." /></label>
          </section>
        </div>
        <aside className="order-summary checkout-summary"><div className="eyebrow">YOUR ORDER</div><h2>The good stuff.</h2><div className="summary-items">{items.map(({ product, quantity }) => <div className="summary-product" key={product.id}><span>{quantity} × {product.name}</span><strong>{formatNaira(product.price * quantity)}</strong></div>)}</div><div className="summary-line"><span>Subtotal</span><strong>{formatNaira(subtotal)}</strong></div><div className="summary-line"><span>Delivery</span><span>To be confirmed</span></div><div className="summary-total"><span>Paystack charge</span><strong>{formatNaira(calculateTotal(items, 0))}</strong></div><p>Paystack will charge the current product subtotal shown above. Delivery fees are not included and will be confirmed separately. Product availability and fulfilment details will be confirmed by SETEMI.</p><button className="button button-dark full-button" type="submit" disabled={submitting}>{submitting ? 'Preparing secure payment...' : supabase ? <>Continue to secure payment <ArrowRight size={17} /></> : <>Preview demo order <ArrowRight size={17} /></>}</button><div className="secure-note"><LockKeyhole size={14} /> Payment is securely processed by Paystack.</div></aside>
      </form>
      <section className="checkout-next-steps"><div className="eyebrow">WHAT HAPPENS NEXT</div><div className="checkout-step-grid"><article><span>01</span><h2>Pay securely</h2><p>Paystack processes the current product subtotal and records your order.</p></article><article><span>02</span><h2>SETEMI confirms</h2><p>The team confirms availability and delivery or pickup arrangements with you.</p></article><article><span>03</span><h2>Follow your order</h2><p>Use your order reference and checkout phone number to view status updates.</p></article></div></section>
    </main>
  )
}

function PaymentCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { clearCart } = useCart()
  const reference = searchParams.get('reference') || searchParams.get('trxref') || ''
  const hasValidReference = isValidOrderReference(reference) && reference.toUpperCase().startsWith('SET-')
  const [message, setMessage] = useState(hasValidReference ? 'Confirming your payment with Paystack...' : 'We could not find a valid Paystack transaction reference.')
  const [failed, setFailed] = useState(!hasValidReference)

  useEffect(() => {
    if (!hasValidReference) return undefined

    let active = true
    fetch('/api/paystack/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference }),
    })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Payment could not be verified.')
        if (!active) return
        const emailNotice = sessionStorage.getItem('setemi.payment.emailNotice') || ''
        sessionStorage.removeItem('setemi.payment.emailNotice')
        sessionStorage.setItem(`setemi.confirmation.${result.reference}`, JSON.stringify({
          ...result,
          demo: false,
          emailProvided: true,
          emailNotice: [emailNotice, result.emailNotice].filter(Boolean).join(' '),
        }))
        clearCart()
        navigate(`/order-confirmation/${encodeURIComponent(result.reference)}`, { replace: true })
      })
      .catch((error) => {
        if (!active) return
        setMessage(`${error.message} If you completed payment, do not pay again; contact SETEMI with order reference ${reference}.`)
        setFailed(true)
      })
    return () => { active = false }
  }, [clearCart, hasValidReference, navigate, reference])

  return <main className="page-shell confirmation-page"><div className="eyebrow">PAYSTACK CHECKOUT</div><h1>{failed ? <>Payment <em>not confirmed.</em></> : <>Checking your <em>payment.</em></>}</h1><p className="confirmation-copy" role={failed ? 'alert' : 'status'}>{message}</p>{failed && <div className="confirmation-actions"><Link to="/track-order" className="button button-dark">Track an order</Link><Link to="/contact" className="continue-link">Contact SETEMI</Link></div>}</main>
}

function OrderConfirmationPage() {
  const { reference } = useParams()
  const [order] = useState(() => {
    const stored = sessionStorage.getItem(`setemi.confirmation.${reference}`)
    return stored ? JSON.parse(stored) : null
  })
  if (!order) return <main className="page-shell"><EmptyState icon={ShoppingBag} title="We couldn't find that confirmation." description="For your privacy, order details are available only in the browser used to submit the order." action={<Link className="button button-dark" to="/menu">Back to the menu</Link>} /></main>
  return <main className="page-shell confirmation-page"><div className="confirmation-check"><Check size={26} /></div><div className="eyebrow">{order.demo ? 'DEMO CHECKOUT PREVIEW' : 'PAYMENT RECEIVED'}</div><h1>{order.demo ? <>Checkout <em>preview.</em></> : <>Thank you, <em>that's lovely.</em></>}</h1><p className="confirmation-copy">{order.demo ? 'No order has been sent or saved. Configure Supabase to accept order requests.' : 'Your Paystack payment is confirmed. SETEMI will follow up to confirm availability and fulfilment details; delivery fees are not included in this payment.'}</p>{order.demo && <div className="notice-banner"><Sparkles size={17} /><span>This demo confirmation is temporary and only available in this browser session. It has not been sent to SETEMI.</span></div>}{order.emailNotice && <div className="notice-banner notice-warn" role="status"><Mail size={17} /><span>{order.emailNotice}</span></div>}{!order.demo && !order.emailNotice && <div className="notice-banner"><Mail size={17} /><span>A payment confirmation email has been sent to the email address provided at checkout.</span></div>}<div className="confirmation-card"><div className="summary-line"><span>Reference</span><strong>{order.reference}</strong></div><div className="summary-line"><span>Items</span><strong>{order.itemCount}</strong></div><div className="summary-total"><span>Paid</span><strong>{formatNaira(order.total)}</strong></div><p>The delivery fee is not included and will be confirmed separately.</p></div><div className="confirmation-actions">{!order.demo && <Link to={`/track-order?reference=${encodeURIComponent(order.reference)}`} className="button button-dark">Track your order <ArrowRight size={17} /></Link>}<Link to="/menu" className="text-link">Back to the menu <ArrowRight size={17} /></Link></div></main>
}

const ORDER_STEPS = ['pending', 'confirmed', 'preparing']
const ORDER_STATUS_LABELS = {
  pending: 'Request received',
  confirmed: 'Order confirmed',
  preparing: 'Being prepared',
  ready_for_pickup: 'Ready for pickup',
  out_for_delivery: 'Out for delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

function formatOrderDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })
}

function TrackOrderPage() {
  const [searchParams] = useSearchParams()
  const [reference, setReference] = useState(searchParams.get('reference') ?? '')
  const [phone, setPhone] = useState('')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function findOrder(event) {
    event.preventDefault()
    setOrder(null)
    setError('')
    if (!supabase) {
      setError('Order tracking is unavailable in demo mode. Only orders submitted with a connected Supabase project can be tracked.')
      return
    }
    const cleanReference = reference.trim().toUpperCase()
    const cleanPhone = phone.trim()
    if (!isValidOrderReference(cleanReference) || cleanPhone.length < 7 || cleanPhone.length > 30 || (cleanPhone.match(/\d/g) ?? []).length < 7) {
      setError('Enter the order reference and the phone number used at checkout.')
      return
    }
    setLoading(true)
    try {
      const { data, error: lookupError } = await supabase.rpc('track_public_order', {
        p_public_reference: cleanReference,
        p_customer_phone: cleanPhone,
      })
      if (lookupError) throw new Error(lookupError.message)
      if (!data) {
        setError('We could not find an order with those details. Check the reference and phone number and try again.')
        return
      }
      setOrder(data)
      setReference(cleanReference)
    } catch (lookupError) {
      setError(`We couldn't retrieve the order status: ${lookupError.message}`)
    } finally {
      setLoading(false)
    }
  }

  const milestoneStatuses = order
    ? [...ORDER_STEPS, order.fulfillment === 'pickup' ? 'ready_for_pickup' : 'out_for_delivery', 'completed']
    : []
  const currentStep = milestoneStatuses.indexOf(order?.status)

  return <main className="page-shell tracking-page">
    <div className="page-intro"><div className="eyebrow">A LITTLE UPDATE, RIGHT THIS WAY</div><h1>Track your <em>order.</em></h1><p>Enter the reference from your confirmation and the phone number used at checkout to see the latest update.</p></div>
    {!supabase && <div className="notice-banner notice-warn"><LockKeyhole size={17} /><span>Demo mode does not save orders. Tracking becomes available after Supabase is configured.</span></div>}
    <div className="tracking-layout">
      <form className="tracking-form" onSubmit={findOrder}>
        <div className="eyebrow">ORDER LOOKUP</div>
        <h2>Where's the good stuff?</h2>
        <label className="field-label">Order reference<input autoComplete="off" maxLength="36" required value={reference} onChange={(event) => setReference(event.target.value.toUpperCase())} placeholder="SET-XXXXXXXXXXXX" /></label>
        <label className="field-label">Phone number used at checkout<input type="tel" autoComplete="tel" maxLength="30" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+234..." /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-dark full-button" type="submit" disabled={loading || !supabase}>{loading ? 'Checking order...' : <>Find my order <ArrowRight size={17} /></>}</button>
        <p className="tracking-privacy"><LockKeyhole size={13} /> We use these details only to verify your order. Customer contact and delivery details are never shown on this page.</p>
      </form>
      <section className="tracking-result" aria-live="polite">
        {loading ? <SkeletonLoader /> : !order ? <div className="tracking-empty"><span className="tracking-icon"><ShoppingBag size={21} /></span><h2>Your order update will appear here.</h2><p>Tracking is available for live orders submitted through this storefront.</p></div> : <>
          <div className="tracking-result-heading"><div><div className="eyebrow">ORDER {order.reference}</div><h2>{ORDER_STATUS_LABELS[order.status] ?? order.status.replaceAll('_', ' ')}</h2></div><span className={`status-pill status-${order.status}`}>{ORDER_STATUS_LABELS[order.status] ?? order.status}</span></div>
          <div className="tracking-meta"><span>{order.fulfillment === 'pickup' ? 'Pickup order' : 'Delivery order'}</span><span>Placed {formatOrderDate(order.created_at)}</span><strong>{formatNaira(order.total)}</strong></div>
          {order.items?.length > 0 && <div className="tracking-items">{order.items.map((item, index) => <div className="tracking-item" key={`${item.name}-${index}`}><ImageWithFallback src={item.image_url} alt={item.name} /><span>{item.quantity} × {item.name}</span><strong>{formatNaira(item.unit_price * item.quantity)}</strong></div>)}</div>}
          {order.status === 'cancelled' ? <div className="tracking-cancelled"><strong>This order was cancelled.</strong><span>If you need more information, please contact SETEMI.</span></div> : <ol className="order-timeline">
            {milestoneStatuses.map((status, index) => {
              const event = order.history?.find((entry) => entry.status === status)
              const complete = currentStep >= 0 && index <= currentStep
              return <li className={complete ? 'complete' : ''} key={status}>
                <span className="timeline-marker">{complete ? <Check size={13} /> : null}</span>
                <div><strong>{ORDER_STATUS_LABELS[status]}</strong>{event?.created_at && <small>{formatOrderDate(event.created_at)}</small>}</div>
              </li>
            })}
          </ol>}
          <button type="button" className="text-link tracking-refresh" onClick={findOrder} disabled={loading}>{loading ? 'Refreshing...' : <>Refresh status <ArrowRight size={14} /></>}</button>
        </>}
      </section>
    </div>
    <div className="tracking-help"><span className="eyebrow">NEED A HAND?</span><p>For help with an order, contact the SETEMI team with your reference.</p><Link to="/contact" className="text-link">Get in touch <ArrowUpRight size={15} /></Link></div>
  </main>
}

function AboutPage() {
  return <main className="page-shell about-page">
    <section className="about-lead"><div className="about-intro"><div className="eyebrow">A LITTLE ABOUT US</div><h1>Good food brings<br /><em>us together.</em></h1><p>SETEMI Cakes and Varieties brings pastries, snacks and freshly prepared meals together in one welcoming place — for everyday moments, thoughtful treats and occasions worth sharing.</p><Link to="/menu" className="button button-dark">Find your favourite <ArrowRight size={17} /></Link></div><ImageWithFallback src={FOOD_IMAGE} alt="A table filled with lovingly prepared food" loading="eager" /></section>
    <section className="about-story"><div className="eyebrow">THE SETEMI WAY</div><h2>A good meal is<br /><em>more than a meal.</em></h2><p>At SETEMI Cakes and Varieties, our story is built on a passion for delicious food, quality service, and customer satisfaction. We believe that every meal, snack, and sweet treat should create a memorable experience. That is why we offer a delightful variety of freshly prepared pastries and fast foods to satisfy every craving. From tasty shawarma, meat pies, fish rolls, doughnuts, and egg rolls to delicious fried rice, jollof rice, chicken, chips, and noodles, we bring flavour and convenience to your table. Our mission is simple: to serve delicious treats, exceed expectations, and make every visit worthwhile. With SETEMI Cakes & Varieties, you can place your orders as you wish.</p></section>
    <section className="about-values"><div className="eyebrow">WHAT MATTERS TO US</div><h2>Food that feels<br /><em>like a little joy.</em></h2><div className="value-grid"><article><span>01</span><h3>Care in every choice</h3><p>We make space for comforting favourites and considered little treats.</p></article><article><span>02</span><h3>Made for sharing</h3><p>Good food has a way of bringing people closer, whatever the occasion.</p></article><article><span>03</span><h3>A welcoming experience</h3><p>Clear choices, a simple order request and updates along the way.</p></article></div><Link to="/contact" className="button button-dark">Come say hello <ArrowRight size={17} /></Link></section>
  </main>
}

function ContactPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [emailNotice, setEmailNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const message = Object.fromEntries(data.entries())
    if (!message.name?.trim() || !message.email?.trim() || !message.message?.trim()) {
      setError('Please complete your name, email and message.')
      return
    }
    if (!supabase) {
      setError('Contact messages cannot be saved yet. Please try again later.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const { data: savedMessageId, error: saveError } = await supabase.rpc('create_public_contact_message', {
        p_name: String(message.name).trim(),
        p_email: String(message.email).trim(),
        p_message: String(message.message).trim(),
      })
      if (saveError) setError(`Your message was not sent: ${saveError.message}`)
      else {
        setSent(true)
        const [adminResult, acknowledgementResult] = await Promise.allSettled([
          supabase.functions.invoke('send-admin-notification', {
            body: { type: 'contact', id: savedMessageId },
          }),
          supabase.functions.invoke('send-contact-email', {
            body: { id: savedMessageId },
          }),
        ])
        const adminFailed = adminResult.status === 'rejected' || Boolean(adminResult.value.error)
        const acknowledgementFailed = acknowledgementResult.status === 'rejected' || Boolean(acknowledgementResult.value.error)
        if (adminFailed && acknowledgementFailed) {
          setEmailNotice('Your message was saved, but neither the team notification nor the acknowledgement email could be sent.')
        } else if (adminFailed) {
          setEmailNotice('Your acknowledgement email was sent, but the SETEMI team notification could not be sent.')
        } else if (acknowledgementFailed) {
          setEmailNotice('The SETEMI team was notified, but we could not send the acknowledgement email.')
        }
      }
    } catch (submitError) {
      setError(`Your message was not sent: ${submitError.message}`)
    } finally {
      setSubmitting(false)
    }
  }
  return <main className="page-shell contact-page"><div className="page-intro"><div className="eyebrow">WE'D LOVE TO HEAR FROM YOU</div><h1>Say <em>hello.</em></h1><p>Questions about the menu or an upcoming order? We would love to help make your SETEMI experience a lovely one.</p></div><div className="contact-layout"><div className="contact-details"><div className="eyebrow">GET IN TOUCH</div><h2>Let's talk<br /><em>something tasty.</em></h2><p>Our verified telephone, email and address details will be added here once SETEMI provides them.</p><div className="placeholder-contact"><span>Phone</span><strong>Business contact not provided</strong></div><div className="placeholder-contact"><span>Email</span><strong>Business email not provided</strong></div><div className="contact-track-card"><div className="eyebrow">ALREADY ORDERED?</div><h3>Your update is just a few details away.</h3><Link to="/track-order" className="text-link">Track your order <ArrowRight size={15} /></Link></div></div><form className="contact-form" onSubmit={submit}>{sent ? <div className="inline-success"><Check size={20} /><h2>Thank you for reaching out.</h2><p>Your note has been received by the SETEMI website.</p>{emailNotice && <p className="form-error" role="alert">{emailNotice}</p>}</div> : <><div className="eyebrow">SEND A NOTE</div><label className="field-label">Your name<input name="name" maxLength="100" required /></label><label className="field-label">Email address<input name="email" type="email" maxLength="254" required /></label><label className="field-label">What's on your mind?<textarea name="message" rows="5" maxLength="2000" required /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-dark" type="submit" disabled={submitting}>{submitting ? 'Sending message...' : <>Send a message <ArrowRight size={17} /></>}</button><p className="contact-form-note">Your message will be stored securely for the SETEMI team.</p></>}</form></div><section className="contact-faq"><div className="eyebrow">A FEW HELPFUL NOTES</div><h2>Before you <em>reach out.</em></h2><div className="faq-grid"><article><h3>Can I track an order?</h3><p>Yes. Enter your order reference and checkout phone number on the tracking page.</p></article><article><h3>Are delivery fees included?</h3><p>Delivery availability and fees are confirmed with you before fulfilment.</p></article><article><h3>How does payment work?</h3><p>Paystack charges the product subtotal at checkout. Delivery fees are confirmed separately.</p></article></div></section></main>
}

function LoginPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    if (!supabase) {
      setError('Admin sign-in is unavailable until Supabase is configured. Demo mode does not create a fake administrator session.')
      return
    }
    setLoading(true)
    setError('')
    const { data, error: signInError } = await supabase.auth.signInWithPassword(form)
    if (signInError) {
      setError('Sign-in failed. Check the email and password and try again.')
      setLoading(false)
      return
    }
    const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle()
    if (profileError || profile?.role !== 'admin') {
      await supabase.auth.signOut()
      setError(profileError ? `Could not verify administrator access: ${profileError.message}` : 'This account is not authorised as an administrator.')
      setLoading(false)
      return
    }
    navigate('/admin', { replace: true })
  }
  return <main className="admin-login-page"><div className="login-card"><BrandMark /><div className="eyebrow">ADMINISTRATION</div><h1>Welcome <em>back.</em></h1><p>Sign in to manage your SETEMI storefront.</p>{!supabase && <div className="notice-banner notice-warn"><LockKeyhole size={17} /><span>Connect Supabase and securely create an administrator account to enable sign-in.</span></div>}<form onSubmit={submit}><label className="field-label">Email address<input type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label className="field-label">Password<input type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-dark full-button" disabled={loading}>{loading ? 'Signing in...' : 'Sign in securely'} <ArrowRight size={17} /></button></form><Link to="/" className="continue-link"><ChevronLeft size={15} /> Return to SETEMI</Link></div></main>
}

function useAdminSession() {
  const [state, setState] = useState({ loading: Boolean(supabase), isAdmin: false, email: '' })
  useEffect(() => {
    if (!supabase) return undefined
    let alive = true
    async function verify(session) {
      if (!session?.user) {
        if (alive) setState({ loading: false, isAdmin: false, email: '' })
        return
      }
      const { data, error } = await supabase.from('profiles').select('role').eq('id', session.user.id).maybeSingle()
      if (alive) setState({ loading: false, isAdmin: !error && data?.role === 'admin', email: session.user.email ?? '' })
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error('Could not restore admin session', error)
      return verify(data?.session)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => { verify(session) })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])
  return state
}

function AdminLayout({ children, active, email }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) console.error('Could not sign out:', error.message)
    navigate('/admin/login', { replace: true })
  }
  const links = [{ to: '/admin', text: 'Overview' }, { to: '/admin/products', text: 'Products' }, { to: '/admin/orders', text: 'Orders' }, { to: '/admin/gallery', text: 'Gallery' }, { to: '/admin/messages', text: 'Messages' }, { to: '/admin/hero', text: 'Hero images' }]
  return <div className="admin-shell"><aside className={`admin-sidebar ${menuOpen ? 'open' : ''}`}><BrandMark label="ADMIN STUDIO" /><div className="admin-nav-label">WORKSPACE</div><nav>{links.map((item) => <Link key={item.to} className={`admin-nav-link ${active === item.to ? 'active' : ''}`} to={item.to} onClick={() => setMenuOpen(false)}>{item.text}<ArrowRight size={15} /></Link>)}</nav><div className="sidebar-bottom"><span className="admin-avatar">{email.slice(0, 1).toUpperCase()}</span><div><strong>{email}</strong><small>Administrator</small></div><button className="icon-button" onClick={signOut} aria-label="Sign out"><ArrowUpRight size={16} /></button></div></aside><main className="admin-main"><header className="admin-topbar"><button className="icon-button mobile-menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle admin navigation">{menuOpen ? <X size={20} /> : <MenuIcon size={20} />}</button><span>SETEMI <span>/</span> {active.split('/').pop() || 'overview'}</span><Link to="/" className="view-site-link">View storefront <ArrowUpRight size={15} /></Link></header>{children}</main></div>
}

function ProtectedAdmin({ route }) {
  const session = useAdminSession()
  if (session.loading) return <div className="full-loader"><SkeletonLoader count={4} /></div>
  if (!session.isAdmin) return <Navigate to="/admin/login" replace state={{ from: route }} />
  return <AdminContent route={route} email={session.email} />
}

function AdminContent({ route, email }) {
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [orderDetail, setOrderDetail] = useState(null)
  const [orderItems, setOrderItems] = useState([])
  const [categories, setCategories] = useState([])
  const [heroImages, setHeroImages] = useState(HERO_SLIDES.map(({ image }) => image))
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [savingHeroImages, setSavingHeroImages] = useState(false)
  const [uploadingHeroIndex, setUploadingHeroIndex] = useState(-1)
  const [galleryImages, setGalleryImages] = useState([])
  const [galleryLoading, setGalleryLoading] = useState(false)
  const [galleryPickerTarget, setGalleryPickerTarget] = useState(null)
  const [uploadingGallery, setUploadingGallery] = useState(false)
  const [contactMessages, setContactMessages] = useState([])
  const [galleryError, setGalleryError] = useState('')
  const [messagesError, setMessagesError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const { orderId } = useParams()
  const { pathname } = useLocation()

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      if (pathname === '/admin/hero') {
        const { data, error } = await supabase.from('site_settings').select('setting_value').eq('setting_key', 'hero_slides').maybeSingle()
        if (active) {
          if (error) setMessage(`Could not load hero images: ${error.message}`)
          else {
            const images = data?.setting_value?.images
            setHeroImages(Array.isArray(images) && images.length === HERO_SLIDES.length && images.every((image) => typeof image === 'string' && image.trim()) ? images : HERO_SLIDES.map(({ image }) => image))
          }
          setLoading(false)
        }
        return
      }
      if (pathname === '/admin/gallery') {
        const { data, error } = await supabase.from('gallery_images').select('id,storage_path,public_url,file_name,content_type,file_size,created_at').order('created_at', { ascending: false })
        if (active) {
          setGalleryError(error?.message ?? '')
          if (error) setMessage(`Could not load gallery: ${error.message}`)
          else setGalleryImages(data ?? [])
          setLoading(false)
        }
        return
      }
      if (pathname === '/admin/messages') {
        const { data, error } = await supabase.from('contact_messages').select('id,name,email,message,created_at').order('created_at', { ascending: false })
        if (active) {
          setMessagesError(error?.message ?? '')
          if (error) setMessage(`Could not load contact messages: ${error.message}`)
          else setContactMessages(data ?? [])
          setLoading(false)
        }
        return
      }
      if (orderId) {
        setOrderDetail(null)
        setOrderItems([])
        const [orderResult, itemResult] = await Promise.all([
          supabase.from('orders').select('id,public_reference,customer_name,customer_phone,customer_email,total,subtotal,delivery_fee,delivery_address,order_notes,order_status,payment_status,fulfillment,created_at').eq('id', orderId).maybeSingle(),
          supabase.from('order_items').select('id,product_name_snapshot,image_url_snapshot,unit_price_snapshot,quantity,line_total').eq('order_id', orderId),
        ])
        if (!active) return
        if (orderResult.error || itemResult.error) setMessage(`Could not load order details: ${(orderResult.error || itemResult.error).message}`)
        else {
          setOrderDetail(orderResult.data)
          setOrderItems(itemResult.data ?? [])
        }
        setLoading(false)
        return
      }
      const isProducts = pathname === '/admin/products'
      const isDashboard = pathname === '/admin'
      const [primary, productResult] = await Promise.all([
        isProducts || isDashboard
          ? supabase.from('products').select('id,name,slug,description,price,image_url,category_id,is_available,is_featured,categories(name)').order('name')
          : supabase.from('orders').select('id,public_reference,customer_name,customer_phone,total,order_status,payment_status,fulfillment,created_at').order('created_at', { ascending: false }),
        isDashboard ? supabase.from('products').select('id,is_available') : Promise.resolve({ data: null, error: null }),
      ])
      if (!active) return
      if (primary.error || productResult.error) setMessage(`Could not load administrator data: ${(primary.error || productResult.error).message}`)
      else if (isProducts) setProducts(primary.data ?? [])
      else if (isDashboard) {
        const { data: dashboardOrders, error: ordersError } = await supabase.from('orders').select('id,public_reference,customer_name,customer_phone,total,order_status,payment_status,fulfillment,created_at').order('created_at', { ascending: false })
        if (ordersError) setMessage(`Could not load orders: ${ordersError.message}`)
        else setOrders(dashboardOrders ?? [])
        setProducts(productResult.data ?? [])
      } else setOrders(primary.data ?? [])
      setLoading(false)
    }
    if (orderId || ['/admin/products', '/admin/orders', '/admin', '/admin/hero', '/admin/gallery', '/admin/messages'].includes(pathname)) load()
    return () => { active = false }
  }, [pathname, orderId])

  async function saveProduct(event) {
    event.preventDefault()
    const featuredCount = products.filter((product) => product.is_featured && product.id !== form.id).length
    if (form.is_featured && featuredCount >= 4) {
      setMessage('The homepage can show up to four favourites. Remove one before adding another.')
      return
    }
    setSaving(true)
    setMessage('')
    const record = { name: form.name.trim(), slug: form.slug.trim().toLowerCase(), description: form.description.trim(), price: Number(form.price), image_url: form.image_url.trim() || null, category_id: form.category_id || null, is_available: form.is_available, is_featured: form.is_featured }
    const result = form.id ? await supabase.from('products').update(record).eq('id', form.id) : await supabase.from('products').insert(record)
    if (result.error) setMessage(`Product was not saved: ${result.error.message}`)
    else {
      setForm(null)
      const { data } = await supabase.from('products').select('id,name,slug,description,price,image_url,category_id,is_available,is_featured,categories(name)').order('name')
      if (data) setProducts(data)
      setMessage('Product saved.')
    }
    setSaving(false)
  }
  async function saveHeroImages(event) {
    event.preventDefault()
    setSavingHeroImages(true)
    setMessage('')
    try {
      const { error } = await supabase.from('site_settings').upsert({
        setting_key: 'hero_slides',
        setting_value: { images: heroImages },
      })
      if (error) setMessage(`Hero images were not saved: ${error.message}`)
      else setMessage('Hero images saved. The storefront carousel will use them on its next refresh.')
    } catch (error) {
      setMessage(`Hero images were not saved: ${error.message}`)
    } finally {
      setSavingHeroImages(false)
    }
  }
  async function uploadHeroImage(index, event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setUploadingHeroIndex(index)
    setMessage('')
    try {
      const publicUrl = await uploadGalleryFile(file)
      setHeroImages((current) => current.map((image, imageIndex) => imageIndex === index ? publicUrl : image))
      setMessage(`Slide ${index + 1} image uploaded to the gallery. Save the changes to publish it on the storefront.`)
    } catch (error) {
      setMessage(`Hero image upload failed: ${error.message}`)
    } finally {
      setUploadingHeroIndex(-1)
    }
  }
  async function uploadGalleryFile(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.')
    if (file.size > 5 * 1024 * 1024) throw new Error('Images must be 5 MB or smaller.')
    const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type]
    const path = `gallery/${globalThis.crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, { cacheControl: '31536000', upsert: false })
    if (uploadError) throw new Error(uploadError.message)
    const { data: publicData } = supabase.storage.from('product-images').getPublicUrl(path)
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError) {
      const { error: cleanupError } = await supabase.storage.from('product-images').remove([path])
      throw new Error(`${userError.message}${cleanupError ? `; uploaded file cleanup failed: ${cleanupError.message}` : ''}`)
    }
    const { data: image, error: galleryError } = await supabase.from('gallery_images').insert({
      storage_path: path,
      public_url: publicData.publicUrl,
      file_name: file.name.slice(0, 255),
      content_type: file.type,
      file_size: file.size,
      uploaded_by: userData.user?.id ?? null,
    }).select('id,storage_path,public_url,file_name,content_type,file_size,created_at').single()
    if (galleryError) {
      const { error: cleanupError } = await supabase.storage.from('product-images').remove([path])
      throw new Error(`${galleryError.message}${cleanupError ? `; uploaded file cleanup failed: ${cleanupError.message}` : ''}`)
    }
    setGalleryError('')
    setGalleryImages((current) => [image, ...current.filter((entry) => entry.id !== image.id)])
    return image.public_url
  }
  async function loadGallery() {
    setGalleryLoading(true)
    const { data, error } = await supabase.from('gallery_images').select('id,storage_path,public_url,file_name,content_type,file_size,created_at').order('created_at', { ascending: false })
    setGalleryError(error?.message ?? '')
    if (error) setMessage(`Could not load gallery: ${error.message}`)
    else setGalleryImages(data ?? [])
    setGalleryLoading(false)
  }
  function openGalleryPicker(target) {
    setGalleryPickerTarget(target)
    loadGallery()
  }
  function applyGalleryImage(publicUrl) {
    if (galleryPickerTarget?.type === 'hero') {
      setHeroImages((current) => current.map((image, index) => index === galleryPickerTarget.index ? publicUrl : image))
    } else if (galleryPickerTarget?.type === 'product') {
      setForm((current) => ({ ...current, image_url: publicUrl }))
    }
    setGalleryPickerTarget(null)
  }
  async function uploadFromGalleryPicker(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setUploadingGallery(true)
    try {
      applyGalleryImage(await uploadGalleryFile(file))
    } catch (error) {
      setMessage(`Image upload failed: ${error.message}`)
    } finally {
      setUploadingGallery(false)
    }
  }
  async function uploadProductImage(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setUploadingGallery(true)
    try {
      const publicUrl = await uploadGalleryFile(file)
      setForm((current) => ({ ...current, image_url: publicUrl }))
    } catch (error) {
      setMessage(`Product image upload failed: ${error.message}`)
    } finally {
      setUploadingGallery(false)
    }
  }
  async function addGalleryImage(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setUploadingGallery(true)
    setMessage('')
    try {
      await uploadGalleryFile(file)
      setMessage(`${file.name} uploaded to the gallery.`)
    } catch (error) {
      setMessage(`Image upload failed: ${error.message}`)
    } finally {
      setUploadingGallery(false)
    }
  }
  async function deleteGalleryImage(image) {
    if (!window.confirm(`Delete ${image.file_name} from the gallery? Images used by products, categories, orders, or hero slides cannot be deleted.`)) return
    const [{ data: productsUsingImage, error: productsError }, { data: categoriesUsingImage, error: categoriesError }, { data: orderItemsUsingImage, error: orderItemsError }, { data: heroSetting, error: heroError }] = await Promise.all([
      supabase.from('products').select('id').eq('image_url', image.public_url).limit(1),
      supabase.from('categories').select('id').eq('image_url', image.public_url).limit(1),
      supabase.from('order_items').select('id').eq('image_url_snapshot', image.public_url).limit(1),
      supabase.from('site_settings').select('setting_value').eq('setting_key', 'hero_slides').maybeSingle(),
    ])
    if (productsError || categoriesError || orderItemsError || heroError) {
      setMessage(`Could not check image references: ${(productsError || categoriesError || orderItemsError || heroError).message}`)
      return
    }
    if (productsUsingImage?.length || categoriesUsingImage?.length || orderItemsUsingImage?.length || heroSetting?.setting_value?.images?.includes(image.public_url)) {
      setMessage('This image is in use by a product, category, order, or hero slide. Update that content before deleting it.')
      return
    }
    const { error: storageError } = await supabase.storage.from('product-images').remove([image.storage_path])
    if (storageError) {
      setMessage(`Image was not removed from storage: ${storageError.message}`)
      return
    }
    const { error } = await supabase.from('gallery_images').delete().eq('id', image.id)
    if (error) setMessage(`Image file removed, but its gallery record was not deleted: ${error.message}`)
    else {
      setGalleryImages((current) => current.filter((entry) => entry.id !== image.id))
      setMessage('Image deleted from the gallery.')
    }
  }
  async function deleteContactMessage(contactMessage) {
    if (!window.confirm(`Delete the contact message from ${contactMessage.name}?`)) return
    const { error } = await supabase.from('contact_messages').delete().eq('id', contactMessage.id)
    if (error) setMessage(`Contact message was not deleted: ${error.message}`)
    else {
      setContactMessages((current) => current.filter((entry) => entry.id !== contactMessage.id))
      setMessage('Contact message deleted.')
    }
  }
  async function updateStatus(order, nextStatus) {
    const { error } = await supabase.rpc('set_order_status', { p_order_id: order.id, p_new_status: nextStatus })
    if (error) setMessage(`Order status was not updated: ${error.message}`)
    else {
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, order_status: nextStatus } : item))
      setOrderDetail((current) => current?.id === order.id ? { ...current, order_status: nextStatus } : current)
      const { error: emailError } = await supabase.functions.invoke('send-order-email', {
        body: { reference: order.public_reference, event: 'status_changed', value: nextStatus },
      })
      setMessage(`Order ${order.public_reference} updated to ${nextStatus}.${emailError ? ` Customer email failed: ${emailError.message}` : ''}`)
    }
  }
  async function updatePaymentStatus(order, nextStatus) {
    const { error } = await supabase.rpc('set_order_payment_status', { p_order_id: order.id, p_new_status: nextStatus })
    if (error) {
      setMessage(`Payment status was not updated: ${error.message}`)
      return
    }
    setOrders((current) => current.map((item) => item.id === order.id ? { ...item, payment_status: nextStatus } : item))
    setOrderDetail((current) => current?.id === order.id ? { ...current, payment_status: nextStatus } : current)
    const { error: emailError } = await supabase.functions.invoke('send-order-email', {
      body: { reference: order.public_reference, event: 'payment_changed', value: nextStatus },
    })
    setMessage(`Order ${order.public_reference} payment marked ${nextStatus}.${emailError ? ` Customer email failed: ${emailError.message}` : ''}`)
  }
  async function archiveProduct(product) {
    if (!window.confirm(`Archive ${product.name}? It will no longer be available for ordering.`)) return
    const { error } = await supabase.from('products').update({ is_available: false }).eq('id', product.id)
    if (error) setMessage(`Product was not archived: ${error.message}`)
    else {
      setProducts((current) => current.map((item) => item.id === product.id ? { ...item, is_available: false } : item))
      setMessage(`${product.name} is now unavailable.`)
    }
  }
  function startProduct(product = null) {
    if (!categories.length) {
      supabase.from('categories').select('id,name').order('name').then(({ data, error }) => {
        if (error) setMessage(`Could not load categories: ${error.message}`)
        else setCategories(data ?? [])
      })
    }
    setForm(product ? { ...product, description: product.description ?? '', image_url: product.image_url ?? '' } : { name: '', slug: '', description: '', price: '', image_url: '', category_id: '', is_available: true, is_featured: false })
  }
  const title = orderId ? 'Order details' : route === '/admin/products' ? 'Products' : route === '/admin/orders' ? 'Orders' : route === '/admin/hero' ? 'Hero images' : route === '/admin/gallery' ? 'Gallery' : route === '/admin/messages' ? 'Contact messages' : 'Overview'
  const filteredOrders = orders.filter((order) => (statusFilter === 'all' || order.order_status === statusFilter) && `${order.public_reference} ${order.customer_name} ${order.customer_phone}`.toLowerCase().includes(search.toLowerCase()))
  const filteredProducts = products.filter((product) => `${product.name} ${product.slug}`.toLowerCase().includes(search.toLowerCase()))

  return <AdminLayout active={route} email={email}><div className="admin-content"><div className="admin-page-heading"><div><div className="eyebrow">YOUR BUSINESS, AT A GLANCE</div><h1>{title}<em>.</em></h1></div>{route === '/admin/products' && <button className="button button-dark" onClick={() => startProduct()}><Plus size={16} /> Add product</button>}</div>{message && <div className="admin-message" role="status">{message}<button onClick={() => setMessage('')} aria-label="Dismiss"><X size={15} /></button></div>}
    {route === '/admin' && <><div className="admin-stat-grid"><div className="admin-stat"><span>Total orders</span>{loading ? <SkeletonLoader count={1} /> : <strong>{orders.length}</strong>}<small>All recorded orders</small></div><div className="admin-stat"><span>Pending</span>{loading ? <SkeletonLoader count={1} /> : <strong>{orders.filter((order) => order.order_status === 'pending').length}</strong>}<small>Awaiting confirmation</small></div><div className="admin-stat"><span>Completed orders</span>{loading ? <SkeletonLoader count={1} /> : <strong>{orders.filter((order) => order.order_status === 'completed').length}</strong>}<small>Successfully fulfilled</small></div><div className="admin-stat"><span>Active products</span>{loading ? <SkeletonLoader count={1} /> : <strong>{products.filter((product) => product.is_available).length}</strong>}<small>Currently available</small></div></div><div className="admin-panel"><div className="admin-panel-heading"><div><div className="eyebrow">LATEST ACTIVITY</div><h2>Recent orders</h2></div><Link to="/admin/orders" className="text-link">All orders <ArrowRight size={15} /></Link></div>{loading ? <SkeletonLoader /> : orders.length ? <OrderTable orders={orders.slice(0, 6)} onStatus={updateStatus} onPaymentStatus={updatePaymentStatus} /> : <EmptyState icon={ShoppingBag} title="No orders just yet." description="Submitted customer orders will appear here as soon as someone places an order." />}</div></>}
    {route === '/admin/orders' && orderId && <><Link to="/admin/orders" className="order-detail-back"><ChevronLeft size={15} /> Back to orders</Link>{loading ? <div className="admin-panel"><SkeletonLoader /></div> : !orderDetail ? <EmptyState icon={ShoppingBag} title="Order not found." description="This order may have been removed or is no longer available." action={<Link className="button button-dark" to="/admin/orders">View all orders</Link>} /> : <div className="admin-order-detail"><section className="admin-panel"><div className="admin-panel-heading"><div><div className="eyebrow">ORDER {orderDetail.public_reference}</div><h2>{ORDER_STATUS_LABELS[orderDetail.order_status] ?? orderDetail.order_status}</h2></div><span className={`status-pill status-${orderDetail.order_status}`}>{ORDER_STATUS_LABELS[orderDetail.order_status] ?? orderDetail.order_status}</span></div><div className="admin-order-items">{orderItems.map((item) => <article className="admin-order-item" key={item.id}><ImageWithFallback src={item.image_url_snapshot} alt={item.product_name_snapshot} /><div><strong>{item.product_name_snapshot}</strong><small>{item.quantity} × {formatNaira(item.unit_price_snapshot)}</small></div><b>{formatNaira(item.line_total)}</b></article>)}</div><div className="summary-line"><span>Subtotal</span><strong>{formatNaira(orderDetail.subtotal)}</strong></div><div className="summary-line"><span>Delivery</span><strong>{formatNaira(orderDetail.delivery_fee)}</strong></div><div className="summary-total"><span>Total</span><strong>{formatNaira(orderDetail.total)}</strong></div></section><aside className="admin-order-summary"><h2>Customer details</h2><p><strong>{orderDetail.customer_name}</strong><br />{orderDetail.customer_phone}<br />{orderDetail.customer_email || 'No email provided'}</p><p>{orderDetail.fulfillment === 'pickup' ? 'Pickup' : `Delivery${orderDetail.delivery_address ? ` · ${orderDetail.delivery_address}` : ''}`}</p>{orderDetail.order_notes && <p>Note: {orderDetail.order_notes}</p>}<small>Placed {formatOrderDate(orderDetail.created_at)}</small><label className="field-label">Update order status<select aria-label={`Update ${orderDetail.public_reference} status`} value={orderDetail.order_status} onChange={(event) => updateStatus(orderDetail, event.target.value)}>{[orderDetail.order_status, ...getAllowedOrderTransitions(orderDetail.order_status, orderDetail.fulfillment)].map((status) => <option key={status} value={status}>{ORDER_STATUS_LABELS[status] ?? status.replaceAll('_', ' ')}</option>)}</select></label><label className="field-label">Payment status<select aria-label={`Update ${orderDetail.public_reference} payment status`} value={orderDetail.payment_status} onChange={(event) => updatePaymentStatus(orderDetail, event.target.value)}>{[orderDetail.payment_status, ...(orderDetail.payment_status === 'unpaid' ? ['paid'] : orderDetail.payment_status === 'paid' ? ['refunded'] : [])].map((status) => <option key={status} value={status}>{status}</option>)}</select></label></aside></div>}</>}
    {route === '/admin/products' && <div className="admin-panel"><div className="admin-tools"><label className="search-box"><Search size={17} /><input aria-label="Search products" placeholder="Find a product..." value={search} onChange={(e) => setSearch(e.target.value)} /></label><span>{products.length} products · {products.filter((product) => product.is_featured).length}/4 homepage favourites</span></div>{loading ? <SkeletonLoader /> : filteredProducts.length ? <div className="admin-product-list">{filteredProducts.map((product) => <div className="admin-product-row" key={product.id}><ImageWithFallback src={product.image_url} alt="" /><div><strong>{product.name}</strong><small>{product.categories?.name || 'Uncategorised'} · {product.is_available ? 'Available' : 'Unavailable'}{product.is_featured ? ' · Homepage favourite' : ''}</small></div><strong>{formatNaira(product.price)}</strong><button className="text-link" onClick={() => startProduct(product)}>Edit</button><button className="text-link" onClick={() => archiveProduct(product)} disabled={!product.is_available}>Archive</button></div>)}</div> : <EmptyState icon={Images} title={products.length ? 'No products match.' : 'Your menu is ready for its first product.'} description={products.length ? 'Try another name or slug, or clear your search.' : 'Add your treats and favourites so customers can discover and order them.'} action={!products.length && <button className="button button-dark" type="button" onClick={() => startProduct()}><Plus size={16} /> Add your first product</button>} />}</div>}
    {route === '/admin/orders' && !orderId && <div className="admin-panel"><div className="admin-tools"><label className="search-box"><Search size={17} /><input aria-label="Search orders" placeholder="Reference, name or phone..." value={search} onChange={(e) => setSearch(e.target.value)} /></label><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter orders by status"><option value="all">All statuses</option>{['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'completed', 'cancelled'].map((status) => <option key={status} value={status}>{ORDER_STATUS_LABELS[status] ?? status.replaceAll('_', ' ')}</option>)}</select></div>{loading ? <SkeletonLoader /> : filteredOrders.length ? <OrderTable orders={filteredOrders} onStatus={updateStatus} onPaymentStatus={updatePaymentStatus} /> : <EmptyState icon={ShoppingBag} title="No orders to show." description={orders.length ? 'No orders match this search or status filter. Try changing the filters.' : 'Customer order requests will appear here when they come in.'} />}</div>}
    {route === '/admin/gallery' && <div className="admin-panel"><div className="admin-tools"><span>{galleryImages.length} images</span><label className="button button-dark image-upload-action"><Upload size={16} /> {uploadingGallery ? 'Uploading...' : 'Upload images'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingGallery} onChange={addGalleryImage} /></label></div>{loading ? <SkeletonLoader variant="cards" count={4} /> : galleryError ? <div className="form-error" role="alert">Could not load the gallery: {galleryError}</div> : galleryImages.length ? <div className="admin-gallery-grid">{galleryImages.map((image) => <article className="admin-gallery-card" key={image.id}><img src={image.public_url} alt={image.file_name} /><div className="admin-gallery-caption"><strong title={image.file_name}>{image.file_name}</strong><small>{new Date(image.created_at).toLocaleDateString()} · {(image.file_size / 1024 / 1024).toFixed(1)} MB</small><button className="text-link" type="button" onClick={() => deleteGalleryImage(image)}><Trash2 size={15} /> Delete image</button></div></article>)}</div> : <EmptyState icon={ImagePlus} title="Your gallery is empty." description="Upload images once and reuse them across your product listings and homepage carousel." action={<label className="button button-dark image-upload-action"><Upload size={16} /> Upload your first image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingGallery} onChange={addGalleryImage} /></label>} />}</div>}
    {route === '/admin/messages' && <div className="admin-panel"><div className="admin-tools"><span>{contactMessages.length} messages</span></div>{loading ? <SkeletonLoader /> : messagesError ? <div className="form-error" role="alert">Could not load contact messages: {messagesError}</div> : contactMessages.length ? <div className="contact-message-list">{contactMessages.map((contactMessage) => <article className="contact-message-card" key={contactMessage.id}><div className="contact-message-heading"><div><strong>{contactMessage.name}</strong><a href={`mailto:${encodeURIComponent(contactMessage.email)}`}><Mail size={14} /> {contactMessage.email}</a></div><time>{new Date(contactMessage.created_at).toLocaleString()}</time></div><p>{contactMessage.message}</p><button className="text-link" type="button" onClick={() => deleteContactMessage(contactMessage)}><Trash2 size={15} /> Delete message</button></article>)}</div> : <EmptyState icon={MessageSquare} title="No messages yet." description="Messages submitted through the Contact page will appear here." />}</div>}
    {route === '/admin/hero' && <div className="hero-admin-panel"><div className="hero-admin-intro"><div className="eyebrow">STOREFRONT PRESENTATION</div><h2>Choose your first impression.</h2><p>Update the three full-screen carousel images on the homepage. Paste a public image URL or upload a JPG, PNG or WebP image up to 5 MB. Changes are applied after you save.</p></div>{loading ? <SkeletonLoader variant="cards" count={3} /> : <form onSubmit={saveHeroImages}><div className="hero-admin-grid">{heroImages.map((image, index) => <article className="hero-admin-card" key={index}><div className="hero-admin-preview"><img src={image} alt={`Preview of carousel slide ${index + 1}`} onError={(event) => { event.currentTarget.src = '/food-placeholder.svg' }} /><span>SLIDE 0{index + 1}</span></div><ImagePickerField label="Image URL" value={image} onChange={(value) => setHeroImages((current) => current.map((currentImage, imageIndex) => imageIndex === index ? value : currentImage))} onOpenGallery={() => openGalleryPicker({ type: 'hero', index })} onUpload={(event) => uploadHeroImage(index, event)} disabled={uploadingHeroIndex !== -1} />{uploadingHeroIndex === index && <span className="uploading-note">Uploading image...</span>}</article>)}</div><div className="hero-admin-actions"><span>Recommended: wide landscape images at least 1600 px across.</span><button className="button button-dark" type="submit" disabled={savingHeroImages || loading || uploadingHeroIndex !== -1}>{savingHeroImages ? 'Saving carousel images...' : <>Save carousel images <Check size={17} /></>}</button></div></form>}</div>}
  </div>{form && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setForm(null) }}><section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title"><button className="icon-button modal-close" onClick={() => setForm(null)} aria-label="Close"><X size={20} /></button><div className="eyebrow">PRODUCT MANAGEMENT</div><h2 id="product-modal-title">{form.id ? 'Edit product' : 'Add a product'}</h2><form onSubmit={saveProduct}><label className="field-label">Product name<input required maxLength="100" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: form.id ? form.slug : e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-') })} /></label><label className="field-label">Slug<input required pattern="[a-z0-9-]+" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></label>  <label className="field-label">Description<textarea rows="3" maxLength="500" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><label className="field-label">Category<select value={form.category_id ?? ''} onChange={(e) => setForm({ ...form, category_id: e.target.value })}><option value="">Uncategorised</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="field-label">Price in naira<input type="number" min="1" step="1" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label><ImagePickerField label="Image URL" value={form.image_url} onChange={(value) => setForm((current) => ({ ...current, image_url: value }))} onOpenGallery={() => openGalleryPicker({ type: 'product' })} onUpload={uploadProductImage} disabled={uploadingGallery} />{uploadingGallery && <span className="uploading-note">Uploading image...</span>}<label className="checkbox-field"><input type="checkbox" checked={form.is_available} onChange={(e) => setForm({ ...form, is_available: e.target.checked })} /> Available for ordering</label><label className="checkbox-field"><input type="checkbox" checked={form.is_featured} disabled={!form.is_featured && products.filter((product) => product.is_featured).length >= 4} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} /> Feature on the homepage (up to four)</label><button className="button button-dark full-button" disabled={saving || uploadingGallery}>{saving ? 'Saving...' : 'Save product'} <ArrowRight size={17} /></button></form></section></div>}{galleryPickerTarget && <GalleryPicker images={galleryImages} loading={galleryLoading || uploadingGallery} error={galleryError} onSelect={applyGalleryImage} onUpload={uploadFromGalleryPicker} onClose={() => setGalleryPickerTarget(null)} />}</AdminLayout>
}

function OrderTable({ orders, onStatus, onPaymentStatus }) {
  return <div className="table-scroll"><table className="admin-table"><thead><tr><th>Reference</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th><th>Update</th></tr></thead><tbody>{orders.map((order) => {
    const allowedStatuses = getAllowedOrderTransitions(order.order_status, order.fulfillment)
    return <tr key={order.id}><td><Link className="order-reference-link" to={`/admin/orders/${order.id}`} aria-label={`View order ${order.public_reference}`}><strong>{order.public_reference}</strong></Link></td><td>{order.customer_name}<small>{order.customer_phone}</small></td><td>{new Date(order.created_at).toLocaleDateString()}</td><td>{formatNaira(order.total)}</td><td><select aria-label={`Update ${order.public_reference} payment status`} value={order.payment_status} onChange={(event) => onPaymentStatus(order, event.target.value)}>{[order.payment_status, ...(order.payment_status === 'unpaid' ? ['paid'] : order.payment_status === 'paid' ? ['refunded'] : [])].map((status) => <option key={status} value={status}>{status}</option>)}</select></td><td><span className={`status-pill status-${order.order_status}`}>{ORDER_STATUS_LABELS[order.order_status] ?? order.order_status.replaceAll('_', ' ')}</span></td><td><select aria-label={`Update ${order.public_reference} status`} value={order.order_status} onChange={(e) => onStatus(order, e.target.value)}>{[order.order_status, ...allowedStatuses].map((status) => <option key={status} value={status}>{ORDER_STATUS_LABELS[status] ?? status.replaceAll('_', ' ')}</option>)}</select></td></tr>
  })}</tbody></table></div>
}

function NotFoundPage() {
  return <main className="page-shell not-found"><div className="eyebrow">A LITTLE DETOUR</div><h1>Well, this is<br /><em>unexpected.</em></h1><p>We couldn't find that page, but there are plenty of good things waiting on the menu.</p><Link className="button button-dark" to="/menu">Explore the menu <ArrowRight size={17} /></Link></main>
}

function App() {
  const location = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [location.pathname])
  const isAdmin = location.pathname.startsWith('/admin')
  return <div className={isAdmin ? 'app app-admin' : 'app'}>
    <SiteSeo />
    {!isAdmin && <SiteHeader />}
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/menu" element={<MenuPage />} />
      <Route path="/products/:slug" element={<ProductDetailPage />} />
      <Route path="/cart" element={<CartPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/payment/callback" element={<PaymentCallbackPage key={location.search} />} />
      <Route path="/order-confirmation/:reference" element={<OrderConfirmationPage key={location.pathname} />} />
      <Route path="/track-order" element={<TrackOrderPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/admin/login" element={<LoginPage />} />
      <Route path="/admin" element={<ProtectedAdmin route="/admin" />} />
      <Route path="/admin/products" element={<ProtectedAdmin route="/admin/products" />} />
      <Route path="/admin/orders" element={<ProtectedAdmin route="/admin/orders" />} />
      <Route path="/admin/orders/:orderId" element={<ProtectedAdmin route="/admin/orders" />} />
      <Route path="/admin/gallery" element={<ProtectedAdmin route="/admin/gallery" />} />
      <Route path="/admin/messages" element={<ProtectedAdmin route="/admin/messages" />} />
      <Route path="/admin/hero" element={<ProtectedAdmin route="/admin/hero" />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    {!isAdmin && <SiteFooter />}
  </div>
}

export default App
