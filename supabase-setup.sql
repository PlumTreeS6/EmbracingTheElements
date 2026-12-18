-- Embracing the Elements: run this once in Supabase > SQL Editor.
create table inventory (sku text primary key, qty int not null check (qty >= 0));
create table orders (
  id bigserial primary key, ref text unique not null,
  status text not null default 'awaiting_payment_check', -- awaiting_payment_check | paid | shipped | picked_up | cancelled
  customer jsonb not null, delivery jsonb not null, items jsonb not null,
  subtotal numeric, shipping numeric, total numeric, pay_method text,
  created_at timestamptz not null default now());

-- Lock both tables. Visitors may only read stock counts and place orders through the function below.
alter table inventory enable row level security;
alter table orders enable row level security;
create policy "anyone can read stock" on inventory for select using (true);

-- Places an order and subtracts stock in ONE transaction, so two shoppers can never buy the last item.
create function place_order(p_order jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  for it in select * from jsonb_array_elements(p_order->'items') loop
    if (it->>'qty')::int < 1 then raise exception 'bad_qty'; end if;
    update inventory set qty = qty - (it->>'qty')::int
      where sku = it->>'sku' and qty >= (it->>'qty')::int;
    if not found then raise exception 'out_of_stock:%', it->>'sku'; end if;
  end loop;
  insert into orders (ref, customer, delivery, items, subtotal, shipping, total, pay_method)
  values (p_order->>'ref', p_order->'customer', p_order->'delivery', p_order->'items',
    (p_order->>'subtotal')::numeric, (p_order->>'shipping')::numeric, (p_order->>'total')::numeric, p_order->>'payMethod');
  return p_order->>'ref';
end $$;
revoke execute on function place_order(jsonb) from public;
grant execute on function place_order(jsonb) to anon;

-- Owner only: if a payment never arrives, run  select cancel_order('EE-XXXX');  to put the items back.
create function cancel_order(p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; it jsonb;
begin
  select * into o from orders where ref = p_ref and status <> 'cancelled';
  if not found then raise exception 'no open order %', p_ref; end if;
  for it in select * from jsonb_array_elements(o.items) loop
    update inventory set qty = qty + (it->>'qty')::int where sku = it->>'sku';
  end loop;
  update orders set status = 'cancelled' where id = o.id;
end $$;
revoke execute on function cancel_order(text) from public, anon, authenticated;

-- Starting stock (same SKUs as products.js). Edit counts any time in Table Editor.
insert into inventory (sku, qty) values
  ('soap-sea', 18),
  ('soap-swirl', 14),
  ('soap-lavender', 20),
  ('soap-rosemary', 12),
  ('soap-citrus', 4),
  ('soap-calendula', 16),
  ('soap-charcoal', 10),
  ('balm-lip', 3),
  ('balm-salve', 8),
  ('balm-butter', 6),
  ('board-round-handle', 1),
  ('board-walnut-inlay', 1),
  ('board-maple-endgrain', 3),
  ('board-checker', 4),
  ('board-everyday', 6),
  ('charc-liveedge', 3),
  ('charc-round', 5),
  ('charc-large', 2);
