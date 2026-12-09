import { useCallback, useEffect, useMemo, useState } from 'react'
import { ReceiptText, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { fetchCatalog, subscribe } from '@/lib/api'
import type { CartLine, Category, Product } from '@/lib/types'
import { CartPanel } from './cart-panel'
import { CheckoutDialog } from './checkout-dialog'
import { ProductCard } from './product-card'
import { SalesDialog } from './sales-dialog'

export function PosView() {
  const [cats, setCats] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [cat, setCat] = useState<number | null>(null)
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [checkout, setCheckout] = useState(false)
  const [sales, setSales] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    fetchCatalog().then(r => { setCats(r.categories); setProducts([...r.products]) })
      .catch(e => setError((e as Error).message))
  }, [])
  useEffect(() => { load(); return subscribe(['products'], load) }, [load])

  const filtered = useMemo(() => products.filter(p =>
    (cat === null || p.category_id === cat) && p.name.toLowerCase().includes(q.toLowerCase())), [products, cat, q])
  const qtyOf = (id: string) => cart.find(l => l.product.id === id)?.qty ?? 0

  const add = (p: Product) => setCart(c => c.some(l => l.product.id === p.id)
    ? c.map(l => l.product.id === p.id ? { ...l, qty: Math.min(l.qty + 1, p.stock) } : l)
    : [...c, { product: p, qty: 1 }])
  const changeQty = (id: string, d: number) =>
    setCart(c => c.map(l => l.product.id === id ? { ...l, qty: Math.max(1, Math.min(l.qty + d, l.product.stock)) } : l))
  const remove = (id: string) => setCart(c => c.filter(l => l.product.id !== id))

  return (
    <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_380px]">
      <section className="flex min-h-0 flex-col gap-3">
        <div className="flex shrink-0 gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar producto…" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <Button variant="outline" onClick={() => setSales(true)}><ReceiptText className="size-4" /> Ver ventas</Button>
        </div>
        <div className="flex shrink-0 gap-2 overflow-x-auto py-1">
          <Button size="sm" variant={cat === null ? 'default' : 'outline'} onClick={() => setCat(null)}>Todos</Button>
          {cats.map(c => (
            <Button key={c.id} size="sm" variant={cat === c.id ? 'default' : 'outline'} onClick={() => setCat(c.id)}>{c.name}</Button>))}
        </div>
        {error && <p className="text-sm text-destructive">Error: {error}</p>}
        <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 content-start gap-3 overflow-y-auto p-1 pb-2 sm:grid-cols-3 xl:grid-cols-4">
          {filtered.map(p => <ProductCard key={p.id} product={p} inCart={qtyOf(p.id)} onAdd={() => add(p)} />)}
        </div>
      </section>
      <aside className="min-h-[24rem] overflow-hidden rounded-xl border bg-card lg:h-full">
        <CartPanel lines={cart} onQty={changeQty} onRemove={remove} onCheckout={() => setCheckout(true)} />
      </aside>
      <SalesDialog open={sales} onClose={() => setSales(false)} />
      <CheckoutDialog open={checkout} lines={cart} onClose={() => setCheckout(false)}
        onDone={() => { setCart([]); load() }} />
    </div>
  )
}
