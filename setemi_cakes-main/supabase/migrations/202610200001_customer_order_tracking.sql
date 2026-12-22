create or replace function public.create_public_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_fulfillment public.fulfillment_type,
  p_delivery_address text,
  p_order_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_order public.orders%rowtype;
  item jsonb;
  current_product public.products%rowtype;
  item_quantity integer;
  computed_subtotal numeric(12,2) := 0;
begin
  if nullif(trim(p_customer_name), '') is null or length(trim(p_customer_name)) > 100 then
    raise exception 'A valid customer name is required';
  end if;
  if p_customer_phone !~ '^[+()0-9 .-]{7,30}$'
    or length(regexp_replace(p_customer_phone, '[^0-9]', '', 'g')) < 7 then
    raise exception 'A valid phone number is required';
  end if;
  if p_customer_email is not null and length(p_customer_email) > 254 then
    raise exception 'Email address is too long';
  end if;
  if p_fulfillment = 'delivery' and nullif(trim(p_delivery_address), '') is null then
    raise exception 'A delivery address is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'A valid order must contain between 1 and 50 product lines';
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    if item->>'product_id' is null or item->>'quantity' !~ '^[0-9]+$' then
      raise exception 'Order item is invalid';
    end if;
    item_quantity := (item->>'quantity')::integer;
    if item_quantity < 1 or item_quantity > 99 then
      raise exception 'Product quantity must be between 1 and 99';
    end if;
    select * into current_product
      from public.products
      where id = (item->>'product_id')::uuid and is_available = true
      for share;
    if not found then
      raise exception 'A selected product is unavailable';
    end if;
    computed_subtotal := computed_subtotal + current_product.price * item_quantity;
  end loop;

  if (select count(distinct value->>'product_id') from jsonb_array_elements(p_items)) <> jsonb_array_length(p_items) then
    raise exception 'Duplicate product lines are not allowed';
  end if;

  insert into public.orders (
    public_reference, customer_name, customer_phone, customer_email,
    fulfillment, delivery_address, order_notes, subtotal, delivery_fee, total
  ) values (
    'SET-' || upper(replace(gen_random_uuid()::text, '-', '')),
    trim(p_customer_name), trim(p_customer_phone), nullif(trim(p_customer_email), ''),
    p_fulfillment, nullif(trim(p_delivery_address), ''), nullif(trim(p_order_notes), ''),
    computed_subtotal, 0, computed_subtotal
  ) returning * into new_order;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_quantity := (item->>'quantity')::integer;
    select * into current_product from public.products where id = (item->>'product_id')::uuid;
    insert into public.order_items (order_id, product_id, product_name_snapshot, unit_price_snapshot, quantity)
    values (new_order.id, current_product.id, current_product.name, current_product.price, item_quantity);
  end loop;

  insert into public.order_status_history (order_id, previous_status, new_status)
  values (new_order.id, null, 'pending');

  return jsonb_build_object(
    'reference', new_order.public_reference,
    'subtotal', new_order.subtotal,
    'total', new_order.total
  );
end;
$$;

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
