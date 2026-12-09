import { isConfigured, isLocal, supabase } from './supabase'
import {
  TAX_RATE, type CartLine, type Category, type Invoice, type InvoiceItem,
  type Metric1m, type PaymentMethod, type Product, type ProductMetric,
} from './types'

/* ---------- Modo demo local (sin Supabase configurado) ---------- */
const demoCats: Category[] = [
  { id: 1, name: 'Bebidas' }, { id: 2, name: 'Snacks' }, { id: 3, name: 'Panadería' }, { id: 4, name: 'Abarrotes' },
]
const demoProducts: Product[] = [
  ['BEB-001', 'Cola 500ml', 1, 1.25], ['BEB-002', 'Agua mineral 600ml', 1, 0.8], ['BEB-003', 'Jugo de naranja', 1, 1.6],
  ['BEB-004', 'Café frío', 1, 2.2], ['SNK-001', 'Papas fritas', 2, 1.1], ['SNK-002', 'Galletas de chocolate', 2, 1.45],
  ['SNK-003', 'Barra de granola', 2, 0.95], ['SNK-004', 'Maní salado', 2, 0.75], ['PAN-001', 'Pan de sal (6u)', 3, 1.5],
  ['PAN-002', 'Croissant', 3, 1.3], ['PAN-003', 'Donut glaseada', 3, 1.0], ['PAN-004', 'Pastel de queso', 3, 2.8],
  ['ABA-001', 'Arroz 1kg', 4, 1.35], ['ABA-002', 'Huevos (docena)', 4, 3.2], ['ABA-003', 'Leche entera 1L', 4, 1.15],
  ['ABA-004', 'Aceite 1L', 4, 3.9],
].map(([sku, name, category_id, price], i) => ({
  id: `demo-${i}`, sku: sku as string, name: name as string, category_id: category_id as number,
  price: price as number, stock: 100, image_path: null,
}))
const demoInvoices: { inv: Invoice; items: InvoiceItem[] }[] = []

/* ---------- API ---------- */
export async function fetchCatalog(): Promise<{ categories: Category[]; products: Product[] }> {
  if (!isConfigured) return { categories: demoCats, products: demoProducts }
  const [c, p] = await Promise.all([
    supabase.from('categories').select('*').order('id'),
    supabase.from('products').select('*').eq('active', true).order('name'),
  ])
  if (c.error) throw c.error
  if (p.error) throw p.error
  return { categories: c.data, products: p.data.map(x => ({ ...x, price: Number(x.price) })) }
}

export async function createInvoice(
  customer: { name: string; doc: string }, payment: PaymentMethod, lines: CartLine[],
): Promise<{ invoice: Invoice; items: InvoiceItem[] }> {
  if (!isConfigured) {
    const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0)
    const tax = Math.round(subtotal * TAX_RATE * 100) / 100
    const inv: Invoice = {
      id: crypto.randomUUID(), number: `F-${String(demoInvoices.length + 1).padStart(8, '0')}`,
      customer_name: customer.name || 'Consumidor final', customer_doc: customer.doc || null,
      payment_method: payment, subtotal, tax, total: subtotal + tax, created_at: new Date().toISOString(),
    }
    const items = lines.map((l, i) => ({
      id: String(i), product_name: l.product.name, sku: l.product.sku, qty: l.qty,
      unit_price: l.product.price, line_total: l.product.price * l.qty,
    }))
    lines.forEach(l => { l.product.stock -= l.qty })
    demoInvoices.unshift({ inv, items })
    return { invoice: inv, items }
  }
  const { data, error } = await supabase.rpc('create_invoice', {
    p_customer_name: customer.name, p_customer_doc: customer.doc, p_payment_method: payment,
    p_items: lines.map(l => ({ product_id: l.product.id, qty: l.qty })),
  })
  if (error) throw error
  const invoice = normalizeInvoice(data as Invoice)
  return { invoice, items: await fetchItems(invoice.id) }
}

const normalizeInvoice = (i: Invoice): Invoice =>
  ({ ...i, subtotal: Number(i.subtotal), tax: Number(i.tax), total: Number(i.total) })

export async function fetchItems(invoiceId: string): Promise<InvoiceItem[]> {
  if (!isConfigured) return demoInvoices.find(d => d.inv.id === invoiceId)?.items ?? []
  const { data, error } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoiceId)
  if (error) throw error
  return data.map(x => ({ ...x, unit_price: Number(x.unit_price), line_total: Number(x.line_total) }))
}

export async function fetchInvoices(page = 0, pageSize = 10): Promise<{ rows: Invoice[]; total: number }> {
  const from = page * pageSize
  if (!isConfigured) {
    const all = demoInvoices.map(d => d.inv)
    return { rows: all.slice(from, from + pageSize), total: all.length }
  }
  const { data, error, count } = await supabase.from('invoices').select('*', { count: 'exact' })
    .order('created_at', { ascending: false }).range(from, from + pageSize - 1)
  if (error) throw error
  return { rows: data.map(normalizeInvoice), total: count ?? 0 }
}

export async function fetchMetrics(): Promise<{ minutes: Metric1m[]; top: ProductMetric[] }> {
  if (!isConfigured) return { minutes: [], top: [] }
  const [m, t] = await Promise.all([
    supabase.from('sales_metrics_1m').select('*').order('window_start', { ascending: false }).limit(30),
    supabase.from('product_metrics').select('*').order('revenue', { ascending: false }).limit(8),
  ])
  if (m.error) throw m.error
  if (t.error) throw t.error
  return {
    minutes: m.data.map(x => ({ ...x, total_sales: Number(x.total_sales) })).reverse(),
    top: t.data.map(x => ({ ...x, units: Number(x.units), revenue: Number(x.revenue) })),
  }
}

/** Suscribe a cambios de tablas vía Supabase Realtime. Devuelve la función de limpieza. */
export function subscribe(tables: string[], onChange: () => void): () => void {
  if (!isConfigured) return () => {}
  if (isLocal) {            // sin Realtime en local: se consulta cada 3 segundos
    const timer = setInterval(onChange, 3000)
    return () => clearInterval(timer)
  }
  const ch = supabase.channel(`rt-${tables.join('-')}-${Math.random()}`)
  tables.forEach(table =>
    ch.on('postgres_changes', { event: '*', schema: 'public', table }, onChange))
  ch.subscribe()
  return () => { void supabase.removeChannel(ch) }
}
