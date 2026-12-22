-- Demonstration seed only. Replace sample prices and image URLs before launch.
insert into public.categories (name, slug, description, sort_order)
values
  ('Pastries & Snacks', 'pastries-snacks', 'Flaky, golden, and made for sharing.', 1),
  ('Fast Foods', 'fast-foods', 'Satisfying favourites, any time of day.', 2),
  ('Rice Meals', 'rice-meals', 'Comforting classics, full of flavour.', 3)
on conflict (slug) do nothing;

insert into public.products (name, slug, description, category_id, price, image_url, is_available, is_featured)
select p.name, p.slug, p.description, c.id, p.price, p.image_url, true, p.is_featured
from (values
  ('Chicken shawarma', 'chicken-shawarma', 'Tender chicken, crisp vegetables and a creamy, savoury sauce, wrapped up warm.', 4500::numeric, 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=800&q=80', true, 'pastries-snacks'),
  ('Golden meat pie', 'golden-meat-pie', 'A buttery, flaky pastry filled with a hearty, savoury centre.', 1800::numeric, 'https://images.unsplash.com/photo-1608039829572-78524f79c4c7?auto=format&fit=crop&w=800&q=80', true, 'pastries-snacks'),
  ('Sugar-glazed doughnut', 'sugar-glazed-doughnut', 'Soft, pillowy dough with a light, sweet finish.', 1200::numeric, 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80', true, 'pastries-snacks'),
  ('Chips and eggs', 'chips-and-eggs', 'Crispy chips and eggs, freshly prepared for a hearty bite.', 5500::numeric, 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80', true, 'fast-foods'),
  ('Indomie and eggs', 'indomie-and-eggs', 'A much-loved comfort classic with a freshly prepared egg.', 4000::numeric, 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80', true, 'fast-foods'),
  ('Jollof rice, chicken and salad', 'jollof-rice-chicken-salad', 'A favourite Nigerian classic, served with chicken and fresh salad.', 8500::numeric, 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80', true, 'rice-meals')
) as p(name, slug, description, price, image_url, is_featured, category_slug)
join public.categories c on c.slug = p.category_slug
on conflict (slug) do nothing;
