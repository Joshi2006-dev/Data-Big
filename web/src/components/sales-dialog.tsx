import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { SalesTable } from './sales-table'

export function SalesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Todas las ventas</DialogTitle>
          <DialogDescription>Haz clic en una fila para ver la factura.</DialogDescription>
        </DialogHeader>
        <SalesTable />
      </DialogContent>
    </Dialog>
  )
}
