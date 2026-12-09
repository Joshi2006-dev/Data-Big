import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { fetchInvoices, fetchItems, subscribe } from '@/lib/api'
import { money, type Invoice, type InvoiceItem } from '@/lib/types'
import { InvoiceView } from './invoice-view'

const PAGE_SIZE = 10
const methods = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia' }

/** Tabla paginada (server-side) de todas las ventas; se actualiza en vivo. */
export function SalesTable() {
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<Invoice[]>([])
  const [total, setTotal] = useState(0)
  const [sel, setSel] = useState<{ invoice: Invoice; items: InvoiceItem[] } | null>(null)

  const load = useCallback(() => {
    fetchInvoices(page, PAGE_SIZE).then(r => { setRows(r.rows); setTotal(r.total) }).catch(console.error)
  }, [page])
  useEffect(() => { load(); return subscribe(['invoices'], load) }, [load])

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const from = total === 0 ? 0 : page * PAGE_SIZE + 1
  const to = Math.min(total, (page + 1) * PAGE_SIZE)

  return (
    <div className="flex min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
        <Table>
          <TableHeader><TableRow>
            <TableHead>N°</TableHead><TableHead>Cliente</TableHead><TableHead>Pago</TableHead>
            <TableHead>Fecha</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">Aún no hay ventas</TableCell></TableRow>}
            {rows.map(i => (
              <TableRow key={i.id} className="cursor-pointer"
                onClick={async () => setSel({ invoice: i, items: await fetchItems(i.id) })}>
                <TableCell className="font-medium">{i.number}</TableCell>
                <TableCell>{i.customer_name}</TableCell>
                <TableCell><Badge variant="secondary">{methods[i.payment_method]}</Badge></TableCell>
                <TableCell className="whitespace-nowrap">{new Date(i.created_at).toLocaleString('es-EC')}</TableCell>
                <TableCell className="text-right tabular-nums">{money(i.total)}</TableCell>
              </TableRow>))}
          </TableBody>
        </Table>
      </div>
      <div className="flex shrink-0 items-center justify-between pt-3 text-sm">
        <span className="text-muted-foreground">{from}–{to} de {total} ventas</span>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" aria-label="Página anterior" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="size-4" /></Button>
          <span className="tabular-nums">Página {page + 1} de {pages}</span>
          <Button size="icon" variant="outline" aria-label="Página siguiente" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)}><ChevronRight className="size-4" /></Button>
        </div>
      </div>
      <Dialog open={!!sel} onOpenChange={o => !o && setSel(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader><DialogTitle>Factura {sel?.invoice.number}</DialogTitle></DialogHeader>
          {sel && <InvoiceView invoice={sel.invoice} items={sel.items} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
