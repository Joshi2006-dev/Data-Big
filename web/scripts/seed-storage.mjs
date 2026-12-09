// Genera imágenes SVG de los productos y las sube al bucket "product-images".
// Uso:  SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-storage.mjs
// (la service role key NUNCA va al frontend; solo se usa aquí, en tu máquina)
import { createClient } from '@supabase/supabase-js'
import { createRequire } from 'node:module'

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Faltan SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY'); process.exit(1)
}
const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

const items = {
  'bebidas/cola.svg': ['🥤', '#7f1d1d'], 'bebidas/agua.svg': ['💧', '#0e7490'],
  'bebidas/jugo.svg': ['🍊', '#c2410c'], 'bebidas/cafe.svg': ['☕', '#78350f'],
  'snacks/papas.svg': ['🍟', '#a16207'], 'snacks/galletas.svg': ['🍪', '#713f12'],
  'snacks/granola.svg': ['🌾', '#4d7c0f'], 'snacks/mani.svg': ['🥜', '#92400e'],
  'panaderia/pan.svg': ['🍞', '#b45309'], 'panaderia/croissant.svg': ['🥐', '#d97706'],
  'panaderia/donut.svg': ['🍩', '#be185d'], 'panaderia/pastel.svg': ['🍰', '#9d174d'],
  'abarrotes/arroz.svg': ['🍚', '#475569'], 'abarrotes/huevos.svg': ['🥚', '#a8a29e'],
  'abarrotes/leche.svg': ['🥛', '#1d4ed8'], 'abarrotes/aceite.svg': ['🫒', '#3f6212'],
}

const svg = (emoji, color) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
<rect width="200" height="200" fill="${color}" opacity="0.18"/>
<circle cx="100" cy="100" r="70" fill="${color}" opacity="0.25"/>
<text x="100" y="128" font-size="84" text-anchor="middle">${emoji}</text></svg>`

for (const [path, [emoji, color]] of Object.entries(items)) {
  const { error } = await sb.storage.from('product-images')
    .upload(path, new Blob([svg(emoji, color)], { type: 'image/svg+xml' }), {
      upsert: true, contentType: 'image/svg+xml',
    })
  console.log(error ? `✗ ${path}: ${error.message}` : `✓ ${path}`)
}
