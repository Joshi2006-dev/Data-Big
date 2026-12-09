import { Package } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { imageUrl } from '@/lib/supabase'
import { money, type Product } from '@/lib/types'
import { cn } from '@/lib/utils'

export function ProductCard({ product, inCart, onAdd }: { product: Product; inCart: number; onAdd: () => void }) {
  const src = imageUrl(product.image_path)
  const out = product.stock - inCart <= 0
  return (
    <Card
      role="button" tabIndex={0} aria-disabled={out}
      onClick={() => !out && onAdd()}
      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && !out && onAdd()}
      className={cn('shrink-0 cursor-pointer gap-0 overflow-hidden p-0 transition hover:ring-2 hover:ring-primary/40 active:scale-[0.98]',
        out && 'cursor-not-allowed opacity-50')}
    >
      <div className="relative flex aspect-square items-center justify-center bg-muted">
        {src ? <img src={src} alt={product.name} className="size-full object-cover" loading="lazy" />
          : <Package className="size-10 text-muted-foreground" />}
        {inCart > 0 && <Badge className="absolute right-2 top-2">{inCart}</Badge>}
      </div>
      <div className="space-y-1 p-3">
        <p className="line-clamp-1 text-sm font-medium">{product.name}</p>
        <div className="flex items-center justify-between">
          <span className="font-semibold">{money(product.price)}</span>
          <span className={cn('text-xs', product.stock < 20 ? 'text-destructive' : 'text-muted-foreground')}>
            {product.stock} en stock
          </span>
        </div>
      </div>
    </Card>
  )
}
