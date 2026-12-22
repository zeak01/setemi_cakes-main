create policy "Public can read hero slide settings" on public.site_settings
  for select to anon, authenticated using (setting_key = 'hero_slides');

grant select on public.site_settings to anon, authenticated;

insert into public.site_settings (setting_key, setting_value)
values (
  'hero_slides',
  jsonb_build_object(
    'images',
    jsonb_build_array(
      'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=2200&q=90',
      'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=2200&q=90',
      'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=2200&q=90'
    )
  )
)
on conflict (setting_key) do nothing;
