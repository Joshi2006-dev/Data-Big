import { useState } from 'react'
import { toast } from 'sonner'
import { Banknote, CreditCard, Landmark } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createInvoice } from '@/lib/api'
import { money, type CartLine, type Invoice, type InvoiceItem, type PaymentMethod } from '@/lib/types'
import { cn } from '@/lib/utils'
import { InvoiceView } from './invoice-view'
import { totals } from './cart-panel'

const options: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { id: 'cash', label: 'Efectivo', icon: Banknote },
  { id: 'card', label: 'Tarjeta', icon: CreditCard },
  { id: 'transfer', label: 'Transfer.', icon: Landmark },
]

export function CheckoutDialog({ open, lines, onClose, onDone }: {
  open: boolean; lines: CartLine[]; onClose: () => void; onDone: () => void
}) {
  const [name, setName] = useState('')
  const [doc, setDoc] = useState('')
  const [pay, setPay] = useState<PaymentMethod>('cash')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ invoice: Invoice; items: InvoiceItem[] } | null>(null)

  const close = () => { if (result) onDone(); setResult(null); setName(''); setDoc(''); setPay('cash'); onClose() }

  const submit = async () => {
    setBusy(true)
    try {
      setResult(await createInvoice({ name, doc }, pay, lines))
      toast.success('Factura emitida')
    } catch (e) {
      toast.error((e as Error).message)
    } finally { setBusy(false) }
  }

  return (
    <Dialog open={open} onOpenChange={o => !o && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{result ? `Factura ${result.invoice.number}` : 'Cobrar venta'}</DialogTitle>
          <DialogDescription>{result ? 'Venta registrada y enviada al pipeline de streaming.' : `Total a cobrar: ${money(totals(lines).total)}`}</DialogDescription>
        </DialogHeader>
        {result ? <InvoiceView invoice={result.invoice} items={result.items} /> : (
          <div className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="cn">Cliente</Label>
              <Input id="cn" placeholder="Consumidor final" value={name} onChange={e => setName(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="cd">CI / RUC (opcional)</Label>
              <Input id="cd" value={doc} onChange={e => setDoc(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Método de pago</Label>
              <div className="grid grid-cols-3 gap-2">
                {options.map(o => (
                  <button key={o.id} type="button" onClick={() => setPay(o.id)}
                    className={cn('flex flex-col items-center gap-1 rounded-lg border p-3 text-xs transition',
                      pay === o.id ? 'border-primary bg-primary/10 font-medium' : 'hover:bg-muted')}>
                    <o.icon className="size-5" />{o.label}
                  </button>))}
              </div></div>
            <Button className="w-full" size="lg" disabled={busy} onClick={submit}>{busy ? 'Emitiendo…' : 'Emitir factura'}</Button>
          </div>)}
      </DialogContent>
    </Dialog>
  )
}
