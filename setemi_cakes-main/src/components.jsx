import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { ArrowRight, ImagePlus, Images, Menu, ShoppingBag, Upload, X } from 'lucide-react'
import { useCart } from './useCart'
import { getCartCount, formatNaira } from './lib/business'
import { DEMO_MODE } from './data'

const FALLBACK = '/food-placeholder.svg'
const FOOTER_YEAR = new Date().getFullYear()

export function ImageWithFallback({ src, alt, className = '', loading = 'lazy' }) {
  const [imageSource, setImageSource] = useState(src || FALLBACK)
  return <img className={className} src={imageSource} alt={alt} loading={loading} onError={() => setImageSource(FALLBACK)} />
}

export function BrandMark({ label = 'CAKES & VARIETIES' }) {
  return <Link to="/" className="brand-mark" aria-label="SETEMI Cakes and Varieties home"><img className="brand-logo" src="/logo.png" alt="" /><span className="brand-copy">SETEMI<small>{label}</small></span></Link>
}

export function EmptyState({ icon: Icon = Images, title, description, action }) {
  return <section className="empty-state" role="status"><span className="empty-icon"><Icon size={22} /></span><h2>{title}</h2><p>{description}</p>{action}</section>
}

export function SkeletonLoader({ variant = 'lines', count = 3 }) {
  return <div className={`skeleton-loader skeleton-${variant}`} role="status" aria-label="Loading">
    {Array.from({ length: count }, (_, index) => variant === 'cards'
      ? <div className="skeleton-card" key={index}><span className="skeleton-image" /><span /><span /></div>
      : <span key={index} />)}
  </div>
}

export function GalleryPicker({ images, loading, error, onSelect, onUpload, onClose }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="gallery-picker" role="dialog" aria-modal="true" aria-labelledby="gallery-picker-title">
      <button className="icon-button modal-close" type="button" onClick={onClose} aria-label="Close image gallery"><X size={20} /></button>
      <div className="eyebrow">SETEMI IMAGE LIBRARY</div>
      <h2 id="gallery-picker-title">Choose an image</h2>
      {loading ? <SkeletonLoader variant="cards" count={4} /> : error ? <p className="form-error" role="alert">Could not load the gallery: {error}</p> : images.length ? <div className="gallery-picker-grid">{images.map((image) => <button type="button" className="gallery-picker-item" key={image.id} onClick={() => onSelect(image.public_url)}><img src={image.public_url} alt={image.file_name || 'Gallery image'} /><span>{image.file_name}</span></button>)}</div> : <EmptyState icon={ImagePlus} title="Your gallery is waiting." description="Upload an image here or visit the Gallery page to build your image library." />}
      <label className="button button-dark gallery-picker-upload"><Upload size={16} /> Upload from your device<input type="file" accept="image/jpeg,image/png,image/webp" onChange={onUpload} /></label>
    </section>
  </div>
}

export function ImagePickerField({ label, value, onChange, onOpenGallery, onUpload, disabled = false }) {
  return <div className="image-picker-field">
    <label className="field-label">{label}<input type="url" value={value} onChange={(event) => onChange(event.target.value)} placeholder="https://..." /></label>
    <div className="image-picker-actions">
      <button className="text-link" type="button" onClick={onOpenGallery} disabled={disabled}><Images size={15} /> Choose from gallery</button>
      <label className="text-link image-upload-action"><Upload size={15} /> Upload image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={onUpload} /></label>
    </div>
  </div>
}

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const { items } = useCart()
  const count = getCartCount(items)
  const navItems = [{ to: '/', label: 'Home' }, { to: '/menu', label: 'Our menu' }, { to: '/about', label: 'Our story' }, { to: '/track-order', label: 'Track order' }, { to: '/contact', label: 'Contact' }]
  return <header className="site-header"><BrandMark /><button className="mobile-menu-button" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button><nav className={`main-nav ${open ? 'open' : ''}`} aria-label="Main navigation">{navItems.map(({ to, label }) => <NavLink end={to === '/'} key={to} to={to} onClick={() => setOpen(false)}>{label}</NavLink>)}</nav><div className="header-actions"><Link to="/cart" className="cart-button" aria-label={`Shopping bag, ${count} items`}><ShoppingBag size={18} /><span>Bag</span>{count > 0 && <b>{count}</b>}</Link><Link to="/menu" className="button button-dark header-cta">Order now <ArrowRight size={15} /></Link></div></header>
}

export function ProductCard({ product, onAdd }) {
  const [added, setAdded] = useState(false)
  const category = product.category || product.categories?.name || 'SETEMI favourite'
  const image = product.image || product.image_url
  const available = product.isAvailable ?? product.is_available ?? true
  const productPath = `/products/${encodeURIComponent(product.slug || product.id)}`
  function add() {
    if (!available) return
    onAdd()
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1200)
  }
  return <article className="product-card"><Link className="product-image-wrap" to={productPath} aria-label={`View ${product.name} details`}><ImageWithFallback src={image} alt={product.name} /><span className={`availability-tag ${available ? '' : 'unavailable'}`}>{available ? 'Made to order' : 'Currently unavailable'}</span>{(product.isFeatured || product.is_featured) && <span className="featured-tag">A favourite</span>}</Link><div className="product-card-content"><div className="product-meta"><span className="product-category">{category}</span><span className="product-price">{formatNaira(product.price)}{DEMO_MODE && <small> sample</small>}</span></div><Link className="product-title-link" to={productPath}><h3>{product.name}</h3></Link><p>{product.description}</p><button className="add-product-button" onClick={add} disabled={!available} aria-label={`Add ${product.name} to bag`}>{added ? <><span>Added to bag</span><span className="add-circle success"><span>✓</span></span></> : <><span>{available ? 'Add to bag' : 'Unavailable'}</span><span className="add-circle"><span>+</span></span></>}</button></div></article>
}

export function SiteFooter() {
  return <footer className="site-footer"><div className="footer-main"><div className="footer-brand"><BrandMark /><p>Your one-stop destination for delicious treats and tasty meals.</p><span className="footer-demo">A little joy, made fresh.</span></div><div className="footer-column"><div className="eyebrow">COME ON IN</div><Link to="/menu">Our menu</Link><Link to="/about">Our story</Link><Link to="/track-order">Track an order</Link><Link to="/contact">Contact us</Link></div><div className="footer-column"><div className="eyebrow">THE DETAILS</div><span>Phone: not yet provided</span><span>Email: not yet provided</span><span>Address: not yet provided</span></div><div className="footer-invite"><span>GOOD FOOD IS<br /><em>GOOD COMPANY.</em></span><Link to="/menu" className="footer-arrow" aria-label="Explore the menu"><ArrowRight size={20} /></Link></div></div><div className="footer-bottom"><span>© {FOOTER_YEAR} SETEMI Cakes and Varieties</span><Link to="/admin/login">Admin sign in</Link>{DEMO_MODE && <span>Sample menu prices are for demonstration only.</span>}</div></footer>
}
