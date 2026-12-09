-- =====================================================================
-- POS Realtime Demo — esquema mínimo
-- =====================================================================

create table public.categories (
  id   serial primary key,
  name text not null unique
);

create table public.products (
  id          uuid primary key default gen_random_uuid(),
  sku         text not null unique,
  name        text not null,
  category_id int  not null references public.categories(id),
  price       numeric(10,2) not null check (price >= 0),
  stock       int  not null default 0 check (stock >= 0),
  image_path  text,                       -- ruta dentro del bucket product-images
  active      boolean not null default true
);

create sequence public.invoice_seq start 1;

create table public.invoices (
  id             uuid primary key default gen_random_uuid(),
  number         text not null unique,
  customer_name  text not null default 'Consumidor final',
  customer_doc   text,
  payment_method text not null check (payment_method in ('cash','card','transfer')),
  subtotal       numeric(12,2) not null,
  tax            numeric(12,2) not null,
  total          numeric(12,2) not null,
  created_at     timestamptz not null default now()
);

create table public.invoice_items (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices(id) on delete cascade,
  product_id   uuid not null references public.products(id),
  product_name text not null,
  sku          text not null,
  qty          int  not null check (qty > 0),
  unit_price   numeric(10,2) not null,
  line_total   numeric(12,2) not null
);
create index on public.invoice_items(invoice_id);

-- Outbox: cada venta deja un evento que el bridge publica en Kafka
create table public.sales_events (
  id           bigint generated always as identity primary key,
  payload      jsonb not null,
  created_at   timestamptz not null default now(),
  published_at timestamptz
);
create index on public.sales_events(id) where published_at is null;

-- Resultados de Spark Structured Streaming (los consume el dashboard)
create table public.sales_metrics_1m (
  window_start   timestamptz primary key,
  window_end     timestamptz not null,
  total_sales    numeric(14,2) not null,
  invoices_count int not null,
  items_sold     int not null,
  updated_at     timestamptz not null default now()
);

create table public.product_metrics (
  sku        text primary key,
  name       text not null,
  units      bigint not null,
  revenue    numeric(14,2) not null,
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- RPC atómico: crea factura, descuenta stock y encola evento
-- items = [{"product_id": "...", "qty": 2}, ...]
-- =====================================================================
create or replace function public.create_invoice(
  p_customer_name  text,
  p_customer_doc   text,
  p_payment_method text,
  p_items          jsonb
) returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tax_rate constant numeric := 0.15;
  v_inv      public.invoices;
  v_item     jsonb;
  v_prod     public.products;
  v_qty      int;
  v_subtotal numeric(12,2) := 0;
  v_tax      numeric(12,2);
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'La factura no tiene productos';
  end if;

  insert into public.invoices(number, customer_name, customer_doc, payment_method, subtotal, tax, total)
  values ('F-' || lpad(nextval('public.invoice_seq')::text, 8, '0'),
          coalesce(nullif(trim(p_customer_name), ''), 'Consumidor final'),
          nullif(trim(p_customer_doc), ''), p_payment_method, 0, 0, 0)
  returning * into v_inv;

  -- orden fijo por producto: evita interbloqueos entre cajas simultáneas
  for v_item in select value from jsonb_array_elements(p_items) order by value->>'product_id' loop
    v_qty := (v_item->>'qty')::int;
    select * into v_prod from public.products
      where id = (v_item->>'product_id')::uuid and active for update;
    if not found then raise exception 'Producto no existe'; end if;
    if v_prod.stock < v_qty then
      raise exception 'Stock insuficiente para %', v_prod.name;
    end if;

    update public.products set stock = stock - v_qty where id = v_prod.id;
    insert into public.invoice_items(invoice_id, product_id, product_name, sku, qty, unit_price, line_total)
    values (v_inv.id, v_prod.id, v_prod.name, v_prod.sku, v_qty, v_prod.price, v_prod.price * v_qty);
    v_subtotal := v_subtotal + v_prod.price * v_qty;
  end loop;

  v_tax := round(v_subtotal * v_tax_rate, 2);
  update public.invoices set subtotal = v_subtotal, tax = v_tax, total = v_subtotal + v_tax
    where id = v_inv.id returning * into v_inv;

  insert into public.sales_events(payload)
  select jsonb_build_object(
    'invoice_id', v_inv.id, 'number', v_inv.number,
    'payment_method', v_inv.payment_method,
    'subtotal', v_inv.subtotal, 'tax', v_inv.tax, 'total', v_inv.total,
    'created_at', v_inv.created_at,
    'items', (select jsonb_agg(jsonb_build_object(
        'sku', sku, 'name', product_name, 'qty', qty,
        'unit_price', unit_price, 'line_total', line_total))
      from public.invoice_items where invoice_id = v_inv.id));

  return v_inv;
end $$;

revoke all on function public.create_invoice(text,text,text,jsonb) from public;
grant execute on function public.create_invoice(text,text,text,jsonb) to anon, authenticated;

-- =====================================================================
-- RLS (demo: lectura pública; escritura solo vía RPC)
-- =====================================================================
alter table public.categories      enable row level security;
alter table public.products        enable row level security;
alter table public.invoices        enable row level security;
alter table public.invoice_items   enable row level security;
alter table public.sales_events    enable row level security;   -- sin políticas: privado
alter table public.sales_metrics_1m enable row level security;
alter table public.product_metrics enable row level security;

create policy "demo read" on public.categories       for select to anon, authenticated using (true);
create policy "demo read" on public.products         for select to anon, authenticated using (true);
create policy "demo read" on public.invoices         for select to anon, authenticated using (true);
create policy "demo read" on public.invoice_items    for select to anon, authenticated using (true);
create policy "demo read" on public.sales_metrics_1m for select to anon, authenticated using (true);
create policy "demo read" on public.product_metrics  for select to anon, authenticated using (true);

-- Realtime para productos (stock) y métricas de Spark
alter publication supabase_realtime add table public.products, public.sales_metrics_1m, public.product_metrics, public.invoices;

-- =====================================================================
-- Storage: bucket público para imágenes de productos
-- =====================================================================
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;
