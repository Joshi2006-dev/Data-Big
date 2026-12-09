import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { TAX_RATE, money, type CartLine } from '@/lib/types'

export const totals = (lines: CartLine[]) => {
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0)
  const tax = Math.round(subtotal * TAX_RATE * 100) / 100
  return { subtotal, tax, total: subtotal + tax }
}

export function CartPanel({ lines, onQty, onRemove, onCheckout }: {
  lines: CartLine[]; onQty: (id: string, delta: number) => void
  onRemove: (id: string) => void; onCheckout: () => void
}) {
  const t = totals(lines)
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 p-4 font-semibold"><ShoppingCart className="size-4" /> Carrito</div>
      <Separator />
      <ScrollArea className="min-h-0 flex-1">
        {lines.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Toca un producto para agregarlo</p>
        ) : (
          <ul className="divide-y">
            {lines.map(({ product, qty }) => (
              <li key={product.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{product.name}</p>
                  <p className="text-xs text-muted-foreground">{money(product.price)} c/u</p>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="outline" className="size-7" aria-label="Quitar uno" onClick={() => onQty(product.id, -1)}><Minus className="size-3" /></Button>
                  <span className="w-6 text-center text-sm tabular-nums">{qty}</span>
                  <Button size="icon" variant="outline" className="size-7" aria-label="Agregar uno" disabled={qty >= product.stock} onClick={() => onQty(product.id, 1)}><Plus className="size-3" /></Button>
                </div>
                <span className="w-16 text-right text-sm font-medium tabular-nums">{money(product.price * qty)}</span>
                <Button size="icon" variant="ghost" className="size-7" aria-label="Eliminar" onClick={() => onRemove(product.id)}><Trash2 className="size-3.5" /></Button>
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
      <Separator />
      <div className="space-y-1.5 p-4 text-sm">
        <Row label="Subtotal" value={money(t.subtotal)} />
        <Row label={`IVA ${TAX_RATE * 100}%`} value={money(t.tax)} />
        <div className="flex justify-between pt-1 text-lg font-bold"><span>Total</span><span className="tabular-nums">{money(t.total)}</span></div>
        <Button className="mt-3 w-full" size="lg" disabled={lines.length === 0} onClick={onCheckout}>Cobrar</Button>
      </div>
    </div>
  )
}
const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between text-muted-foreground"><span>{label}</span><span className="tabular-nums">{value}</span></div>
)
