alter table public.order_items
  add column image_url_snapshot text;

update public.order_items as item
set image_url_snapshot = product.image_url
from public.products as product
where item.product_id = product.id
  and item.image_url_snapshot is null;

create or replace function public.snapshot_order_item_image()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.image_url_snapshot is null and new.product_id is not null then
    select image_url into new.image_url_snapshot
    from public.products
    where id = new.product_id;
  end if;
  return new;
end;
$$;

create trigger order_items_snapshot_image
  before insert on public.order_items
  for each row execute function public.snapshot_order_item_image();

revoke all on function public.snapshot_order_item_image() from public, anon, authenticated;

create or replace function public.track_public_order(
  p_public_reference text,
  p_customer_phone text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer_order public.orders%rowtype;
begin
  if p_public_reference is null
    or p_customer_phone is null
    or p_public_reference !~ '^SET-([A-F0-9]{32}|[A-F0-9]{8}-[A-F0-9]{3})$'
    or p_customer_phone !~ '^[+()0-9 .-]{7,30}$'
    or length(regexp_replace(p_customer_phone, '[^0-9]', '', 'g')) < 7 then
    return null;
  end if;

  select * into customer_order
  from public.orders
  where public_reference = upper(trim(p_public_reference))
    and regexp_replace(customer_phone, '[^0-9]', '', 'g')
      = regexp_replace(trim(p_customer_phone), '[^0-9]', '', 'g');

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'reference', customer_order.public_reference,
    'status', customer_order.order_status,
    'fulfillment', customer_order.fulfillment,
    'created_at', customer_order.created_at,
    'updated_at', customer_order.updated_at,
    'subtotal', customer_order.subtotal,
    'total', customer_order.total,
    'items', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'name', item.product_name_snapshot,
            'image_url', item.image_url_snapshot,
            'quantity', item.quantity,
            'unit_price', item.unit_price_snapshot
          )
          order by item.id
        ),
        '[]'::jsonb
      )
      from public.order_items as item
      where item.order_id = customer_order.id
    ),
    'history', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object('status', history.new_status, 'created_at', history.created_at)
          order by history.created_at
        ),
        '[]'::jsonb
      )
      from public.order_status_history as history
      where history.order_id = customer_order.id
    )
  );
end;
$$;

revoke all on function public.track_public_order(text, text) from public;
grant execute on function public.track_public_order(text, text) to anon, authenticated;