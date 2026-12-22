export const DEMO_MODE = !import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY

export const CATEGORIES = [
  {
    name: 'Pastries & Snacks',
    kicker: 'A LITTLE TREAT',
    description: 'Flaky, golden, and made for sharing.',
    image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Fast Foods',
    kicker: 'CRAVING SORTED',
    description: 'Satisfying favourites, any time of day.',
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Rice Meals',
    kicker: 'A PROPER MEAL',
    description: 'Comforting classics, full of flavour.',
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=80',
  },
]

export const PRODUCTS = [
  { id: 'demo-shawarma', name: 'Chicken shawarma', category: 'Pastries & Snacks', description: 'Tender chicken, crisp vegetables and a creamy, savoury sauce, wrapped up warm.', price: 4500, image: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: true },
  { id: 'demo-meat-pie', name: 'Golden meat pie', category: 'Pastries & Snacks', description: 'A buttery, flaky pastry filled with a hearty, savoury centre.', price: 1800, image: 'https://images.unsplash.com/photo-1608039829572-78524f79c4c7?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: true },
  { id: 'demo-doughnut', name: 'Sugar-glazed doughnut', category: 'Pastries & Snacks', description: 'Soft, pillowy dough with a light, sweet finish.', price: 1200, image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: true },
  { id: 'demo-fish-roll', name: 'Fish roll', category: 'Pastries & Snacks', description: 'Crisp pastry wrapped around a savoury, well-seasoned fish filling.', price: 1500, image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: false },
  { id: 'demo-sausage-roll', name: 'Meat sausage roll', category: 'Pastries & Snacks', description: 'A classic golden roll with a generously seasoned filling.', price: 1500, image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: false },
  { id: 'demo-egg-roll', name: 'Egg roll', category: 'Pastries & Snacks', description: 'A comforting, satisfying snack for a little pause in your day.', price: 1300, image: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: false },
  { id: 'demo-fruit-salad', name: 'Fresh fruit salad', category: 'Pastries & Snacks', description: 'A bright, refreshing mix of fresh fruit.', price: 3000, image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: false },
  { id: 'demo-chips-eggs', name: 'Chips and eggs', category: 'Fast Foods', description: 'Crispy chips and eggs, freshly prepared for a hearty bite.', price: 5500, image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: true },
  { id: 'demo-indomie-eggs', name: 'Indomie and eggs', category: 'Fast Foods', description: 'A much-loved comfort classic with a freshly prepared egg.', price: 4000, image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: true },
  { id: 'demo-fried-rice', name: 'Fried rice, chicken and salad', category: 'Rice Meals', description: 'Flavourful fried rice served with chicken and a fresh side salad.', price: 8500, image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: true },
  { id: 'demo-jollof-rice', name: 'Jollof rice, chicken and salad', category: 'Rice Meals', description: 'A favourite Nigerian classic, served with chicken and fresh salad.', price: 8500, image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80', isAvailable: true, isFeatured: true },
]
