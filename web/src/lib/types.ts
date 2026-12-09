export type Category = { id: number; name: string }
export type Product = {
  id: string; sku: string; name: string; category_id: number
  price: number; stock: number; image_path: string | null
}
export type CartLine = { product: Product; qty: number }
export type PaymentMethod = 'cash' | 'card' | 'transfer'
export type Invoice = {
  id: string; number: string; customer_name: string; customer_doc: string | null
  payment_method: PaymentMethod; subtotal: number; tax: number; total: number; created_at: string
}
export type InvoiceItem = {
  id: string; product_name: string; sku: string; qty: number; unit_price: number; line_total: number
}
export type Metric1m = {
  window_start: string; window_end: string; total_sales: number; invoices_count: number; items_sold: number
}
export type ProductMetric = { sku: string; name: string; units: number; revenue: number }
export const TAX_RATE = 0.15
export const money = (n: number) =>
  new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(n)
