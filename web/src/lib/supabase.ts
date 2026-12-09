import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

const hasSupabase = Boolean(url && key && !url.includes('<tu-proyecto>'))
/** Modo local: PostgREST de Docker, servido en la misma dirección que la web. */
export const isLocal = !hasSupabase && import.meta.env.VITE_LOCAL_API === '1'
export const isConfigured = hasSupabase || isLocal

// En local no hay claves: se quita Authorization para no pisar la clave de ngrok
const localFetch: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers)
  headers.delete('Authorization')
  return fetch(input, { ...init, headers })
}

export const supabase = hasSupabase
  ? createClient(url!, key!)
  : createClient(isLocal ? window.location.origin : 'http://localhost', 'local',
      { global: { fetch: localFetch } })

export const imageUrl = (path: string | null) =>
  path && !isLocal ? supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl : null
