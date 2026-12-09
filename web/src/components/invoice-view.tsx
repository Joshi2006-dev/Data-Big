import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { money, type Invoice, type InvoiceItem } from '@/lib/types'

const methods = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia' }

export function InvoiceView({ invoice, items }: { invoice: Invoice; items: InvoiceItem[] }) {
  return (
    <div>
      <div id="invoice-print" className="space-y-3 text-sm">
        <div className="text-center">
          <p className="text-lg font-bold">POS Demo S.A.</p>
          <p className="text-xs text-muted-foreground">RUC 0999999999001 · Factura {invoice.number}</p>
          <p className="text-xs text-muted-foreground">{new Date(invoice.created_at).toLocaleString('es-EC')}</p>
        </div>
        <Separator />
        <div>
          <p><span className="text-muted-foreground">Cliente: </span>{invoice.customer_name}</p>
          {invoice.customer_doc && <p><span className="text-muted-foreground">CI/RUC: </span>{invoice.customer_doc}</p>}
          <p><span className="text-muted-foreground">Pago: </span>{methods[invoice.payment_method]}</p>
        </div>
        <Separator />
        <table className="w-full">
          <thead><tr className="text-left text-xs text-muted-foreground">
            <th className="font-normal">Cant</th><th className="font-normal">Detalle</th>
            <th className="text-right font-normal">P.U.</th><th className="text-right font-normal">Total</th></tr></thead>
          <tbody>{items.map(i => (
            <tr key={i.id}><td>{i.qty}</td><td>{i.product_name}</td>
              <td className="text-right tabular-nums">{money(i.unit_price)}</td>
              <td className="text-right tabular-nums">{money(i.line_total)}</td></tr>))}</tbody>
        </table>
        <Separator />
        <div className="space-y-1 text-right tabular-nums">
          <p>Subtotal: {money(invoice.subtotal)}</p>
          <p>IVA 15%: {money(invoice.tax)}</p>
          <p className="text-base font-bold">Total: {money(invoice.total)}</p>
        </div>
      </div>
      <Button variant="outline" className="mt-4 w-full print:hidden" onClick={() => window.print()}>
        <Printer className="size-4" /> Imprimir
      </Button>
    </div>
  )
}
