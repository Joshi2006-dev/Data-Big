import { useState } from 'react'
import { Activity, ReceiptText, Store } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Toaster } from '@/components/ui/sonner'
import { InvoicesView } from '@/components/invoices-view'
import { LiveView } from '@/components/live-view'
import { PosView } from '@/components/pos-view'
import { ThemeToggle } from '@/components/theme-toggle'
import { isConfigured, isLocal } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const tabs = [
  { id: 'pos', label: 'Ventas', icon: Store },
  { id: 'invoices', label: 'Facturas', icon: ReceiptText },
  { id: 'live', label: 'Analítica en vivo', icon: Activity },
] as const
type Tab = (typeof tabs)[number]['id']

export default function App() {
  const [tab, setTab] = useState<Tab>('pos')
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex items-center gap-3 border-b px-4 py-2.5">
        <span className="font-bold">POS Realtime</span>
        <Badge variant={isConfigured ? 'default' : 'outline'}>{isLocal ? 'Local (Docker)' : isConfigured ? 'Supabase' : 'Modo demo'}</Badge>
        <nav className="ml-4 flex gap-1">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={cn('flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition',
                tab === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>
              <t.icon className="size-4" /><span className="hidden sm:inline">{t.label}</span>
            </button>))}
        </nav>
        <div className="ml-auto"><ThemeToggle /></div>
      </header>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        {tab === 'pos' && <PosView />}
        {tab === 'invoices' && <InvoicesView />}
        {tab === 'live' && <LiveView />}
      </main>
      <Toaster richColors position="top-right" />
    </div>
  )
}
