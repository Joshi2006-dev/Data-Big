import { useCallback, useEffect, useState } from 'react'
import { Activity } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { fetchMetrics, subscribe } from '@/lib/api'
import { isConfigured } from '@/lib/supabase'
import { money, type Metric1m, type ProductMetric } from '@/lib/types'

export function LiveView() {
  const [minutes, setMinutes] = useState<Metric1m[]>([])
  const [top, setTop] = useState<ProductMetric[]>([])
  const load = useCallback(() => {
    fetchMetrics().then(r => { setMinutes(r.minutes); setTop(r.top) }).catch(console.error)
  }, [])
  useEffect(() => { load(); return subscribe(['sales_metrics_1m', 'product_metrics'], load) }, [load])

  const total = minutes.reduce((s, m) => s + m.total_sales, 0)
  const invoices = minutes.reduce((s, m) => s + m.invoices_count, 0)
  const max = Math.max(1, ...minutes.map(m => m.total_sales))
  const maxRev = Math.max(1, ...top.map(t => t.revenue))

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Activity className="size-4 text-primary" />
        Datos calculados por Spark Structured Streaming (Kafka → Spark → Postgres). Se actualiza solo.
      </p>
      {!isConfigured && <p className="rounded-lg border border-dashed p-3 text-sm">Arranca el stack de Docker para ver datos aquí.</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat title="Ventas (últimos 30 min)" value={money(total)} />
        <Stat title="Facturas" value={String(invoices)} />
        <Stat title="Ticket promedio" value={money(invoices ? total / invoices : 0)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Ventas por minuto</CardTitle><CardDescription>Ventana tumbling de 1 min</CardDescription></CardHeader>
          <CardContent>
            <div className="flex h-48 items-end gap-1" role="img" aria-label="Ventas por minuto">
              {minutes.length === 0 && <p className="m-auto text-sm text-muted-foreground">Sin datos todavía</p>}
              {minutes.map(m => (
                <div key={m.window_start} className="group relative flex-1">
                  <div className="rounded-t bg-primary transition-all" style={{ height: `${Math.max(4, (m.total_sales / max) * 180)}px` }}
                    title={`${new Date(m.window_start).toLocaleTimeString('es-EC')} · ${money(m.total_sales)}`} />
                </div>))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Productos más vendidos</CardTitle><CardDescription>Ingreso acumulado</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {top.length === 0 && <p className="text-sm text-muted-foreground">Sin datos todavía</p>}
            {top.map(t => (
              <div key={t.sku} className="space-y-1">
                <div className="flex justify-between text-sm"><span>{t.name}</span>
                  <span className="tabular-nums text-muted-foreground">{t.units} u · {money(t.revenue)}</span></div>
                <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(t.revenue / maxRev) * 100}%` }} /></div>
              </div>))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
const Stat = ({ title, value }: { title: string; value: string }) => (
  <Card><CardHeader><CardDescription>{title}</CardDescription><CardTitle className="text-2xl tabular-nums">{value}</CardTitle></CardHeader></Card>
)
