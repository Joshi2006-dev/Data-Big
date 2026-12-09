-- Índice para paginar/ordenar el historial rápido con millones de filas
create index if not exists invoices_created_at_idx on public.invoices (created_at desc);

-- Genera p_count ventas históricas variadas (1-4 líneas, 1-3 unidades por línea).
-- No toca el stock ni encola eventos: es solo historial.
create or replace function public.seed_sales_history(p_count int, p_days int default 365)
returns int
language plpgsql
as $$
declare
  v_names text[] := array['Consumidor final','María Pérez','Juan Torres','Ana Castillo','Luis Mendoza',
    'Carla Vera','Pedro Rojas','Sofía Ríos','Diego Salazar','Lucía Herrera','Miguel Ortiz','Valeria Cruz',
    'Andrés Paredes','Camila Luna','Jorge Navarro','Elena Ponce','Ricardo Silva','Paola Vega',
    'Tienda La Esquina','Restaurante El Sabor'];
  v_np int;
begin
  select count(*) into v_np from public.products where active;

  create temp table _p on commit drop as
    select row_number() over (order by sku)::int as idx, id, name, sku, price
    from public.products where active;

  create temp table _inv on commit drop as
    select gen_random_uuid() as id,
           nextval('public.invoice_seq') as n,
           least(now(), date_trunc('day', now()) - floor(random() * p_days) * interval '1 day'
                 + (8 + random() * 13) * interval '1 hour') as created_at,
           v_names[1 + floor(random() * array_length(v_names, 1))::int] as customer_name,
           case when random() < 0.4 then lpad(floor(random() * 1e10)::bigint::text, 10, '0') end as customer_doc,
           case when r < 0.45 then 'cash' when r < 0.85 then 'card' else 'transfer' end as payment_method,
           1 + floor(random() * 4)::int as nlines
    from (select random() as r from generate_series(1, p_count)) s;

  create temp table _lines on commit drop as
    select distinct on (i.id, pidx) i.id as invoice_id, pidx, qty
    from (select i.id, g.k,
                 1 + floor(random() * v_np)::int as pidx,
                 1 + floor(random() * 3)::int as qty
          from _inv i cross join lateral generate_series(1, i.nlines) g(k)) i;

  create temp table _items on commit drop as
    select l.invoice_id, p.id as product_id, p.name, p.sku, l.qty, p.price as unit_price,
           p.price * l.qty as line_total
    from _lines l join _p p on p.idx = l.pidx;

  insert into public.invoices(id, number, customer_name, customer_doc, payment_method, subtotal, tax, total, created_at)
  select i.id, 'F-' || lpad(i.n::text, 8, '0'), i.customer_name, i.customer_doc, i.payment_method,
         t.sub, round(t.sub * 0.15, 2), t.sub + round(t.sub * 0.15, 2), i.created_at
  from _inv i join (select invoice_id, sum(line_total) as sub from _items group by 1) t on t.invoice_id = i.id;

  insert into public.invoice_items(invoice_id, product_id, product_name, sku, qty, unit_price, line_total)
  select invoice_id, product_id, name, sku, qty, unit_price, line_total from _items;

  return p_count;
end $$;

-- Solo para administración: que no se pueda llamar desde la API pública
revoke all on function public.seed_sales_history(int, int) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- USO (cargar 1.000.000 de ventas en 10 lotes de 100.000):
--   1) Evita inundar Realtime con 1M de INSERTs:
--        alter publication supabase_realtime drop table public.invoices;
--   2) Ejecuta esto 10 veces (o en un DO con loop):
--        select public.seed_sales_history(100000);
--   3) Restablece Realtime y estadísticas:
--        alter publication supabase_realtime add table public.invoices;
--        analyze public.invoices; analyze public.invoice_items;
-- ---------------------------------------------------------------------
