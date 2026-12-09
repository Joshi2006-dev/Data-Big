# POS Realtime — ventas en tiempo real

React + shadcn/ui · Supabase (Postgres) · Apache Kafka · Apache Spark · PySpark · Spark Structured Streaming · Docker · ngrok

## 1. El flujo

```mermaid
flowchart LR
  U[Cajeros: navegadores] -->|ngrok| W[web: POS React]
  W -->|RPC create_invoice| DB[(Postgres / Supabase)]
  S[simulator] -->|RPC create_invoice| DB
  DB -->|tabla outbox sales_events| B[bridge]
  B -->|topic sales.events| K[[Apache Kafka]]
  K --> SS[Spark Structured Streaming - PySpark]
  SS -->|sales_metrics_1m, product_metrics| DB
  DB -->|Realtime| W
  DB -->|JDBC| BA[Spark batch - PySpark] --> CSV[output/*.csv]
```

| Paso | Qué ocurre | Archivo |
|---|---|---|
| 1 | La venta crea factura, descuenta stock y deja un evento, todo en una transacción | `supabase/migrations/…_schema.sql` |
| 2 | El bridge publica los eventos pendientes en Kafka | `streaming/bridge/bridge.py` |
| 3 | Spark Structured Streaming agrega por minuto y por producto | `streaming/spark/sales_stream.py` |
| 4 | El dashboard se actualiza solo | `web/src/components/live-view.tsx` |
| 5 | Spark batch analiza el historial | `streaming/spark/batch_report.py` |

**Apache Spark** es el motor (master + worker), **PySpark** el lenguaje de los dos trabajos, **Structured Streaming** el trabajo continuo y **Kafka** el canal de eventos.

## 2. Requisitos
Docker Desktop encendido y unos 4 GB de RAM libres (el stack usa cerca de 3 GB).
Los comandos son para PowerShell, desde la carpeta `pos-realtime`.

## 3. Modo local (sin cuentas): probar el pipeline

```powershell
Copy-Item .env.example .env        # solo la primera vez
docker compose --profile local --profile sim up -d --build
docker compose logs -f spark-streaming      # Ctrl+C para salir (no detiene nada)
```

### Resultado esperado
En 1 a 2 minutos aparecen líneas como:
```
[lote 1] ventas por minuto: 2 ventana(s), última total=165.91 facturas=14
[lote 1] productos actualizados: 16
```
| Pantalla | URL | Qué ver |
|---|---|---|
| **POS (la app)** | http://localhost:8095 | vender, facturas y *Analítica en vivo* |
| Kafka UI | http://localhost:8085 | topic `sales.events`, 3 particiones, mensajes creciendo |
| Spark master | http://localhost:8086 | 1 worker y la app `pos-sales-stream` en ejecución |
| Spark job | http://localhost:4045 | pestaña *Structured Streaming*, consultas `minutes` y `products` |

### Comprobar que cuadra
```powershell
docker compose stop simulator
Start-Sleep 20
docker compose exec postgres psql -U postgres -c "select (select count(*) from invoices) facturas, (select sum(invoices_count) from sales_metrics_1m) facturas_spark, (select sum(total) from invoices) total, (select sum(total_sales) from sales_metrics_1m) total_spark"
```
Las dos columnas de cada par deben ser iguales (sin historial cargado).

### Historial y Spark batch
```powershell
docker compose exec postgres psql -U postgres -c "select public.seed_sales_history(100000)"
docker compose --profile batch run --rm spark-batch
```
Imprime ventas por mes, por método de pago y por categoría, y deja CSV en `output/`.
El historial se inserta directo en la base: no pasa por Kafka, así que después de cargarlo la comparación anterior ya no coincide.

> En modo local la web lee el Postgres de Docker (vía PostgREST) y se refresca cada 3 s.
> Las imágenes de productos (Storage) solo se ven en modo Supabase.

## 4. Modo Supabase: usuarios reales en el flujo

1. En supabase.com crea el proyecto `pos-realtime-demo` (región us-east-1).
2. En *SQL Editor* ejecuta en orden los 3 archivos de `supabase/migrations/`.
3. Sube las imágenes a Storage (la *service role key* solo se usa aquí, nunca en la web):
   ```powershell
   cd web; npm install
   $env:SUPABASE_URL="https://<ref>.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"
   node scripts/seed-storage.mjs
   Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY; cd ..
   ```
4. Edita `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y el bloque `PG*` con los datos de
   **Connect → Session pooler** (la conexión directa es IPv6 y desde Docker suele fallar).
5. Reinicia desde cero **sin** el perfil `local`:
   ```powershell
   docker compose --profile local --profile sim --profile web down -v
   docker compose --profile web up -d --build
   ```
6. Abre http://localhost:8095, haz una venta y mira la pestaña **Analítica en vivo**.

Historial en Supabase: sigue las instrucciones al final de `…_history_seed.sql`, en lotes de 20.000.
El plan gratuito tiene 500 MB; no cargues el millón sin revisar el espacio.

## 5. ngrok: varios usuarios a la vez

Funciona en modo local (todos comparten el Postgres de Docker) y en modo Supabase.

1. Crea una cuenta en ngrok.com y pega tu token en `.env` → `NGROK_AUTHTOKEN=...`
2. Copia `docker/ngrok/policy.example.yml` a `policy.yml` (si no existe) y **cambia la clave**.
3. ```powershell
   docker compose --profile local --profile public up -d      # local
   docker compose --profile web --profile public up -d        # con Supabase
   docker compose logs ngrok | Select-String "url="
   ```
4. Comparte la URL `https://….ngrok…` con el usuario y clave. En plan gratuito ngrok muestra primero un aviso.
5. Al terminar: `docker compose --profile public stop ngrok`

Se expone la web (y, en local, su API de lectura y venta). Kafka, Spark y la base no se publican.

### Ejercicio en grupo
| Quién | Hace | Debe observar |
|---|---|---|
| Usuarios 1..N | Venden desde su navegador a la vez | El stock baja en todas las pantallas |
| Presentador | Abre *Analítica en vivo* y Kafka UI | Mensajes y barras creciendo en segundos |
| Dos usuarios | Compran las últimas unidades de un producto | Uno recibe "Stock insuficiente" |
| Presentador | `docker compose stop spark-streaming`, siguen vendiendo, luego `start` | Spark retoma desde su checkpoint sin perder ventas |
| Presentador | Añade carga: `docker compose --profile sim up -d simulator` | Suben las ventas por minuto |

## 6. Detener y reiniciar
```powershell
docker compose --profile local --profile sim --profile web --profile public down      # conserva datos
docker compose --profile local --profile sim --profile web --profile public down -v   # borra todo
```
Usa `down -v` al cambiar entre modo local y Supabase.

## 7. Límites de la demo
- No hay inicio de sesión: quien tenga la URL y la clave puede vender y ver las facturas. Usa datos ficticios.
- Entrega *al menos una vez*: si el bridge cae justo después de publicar, un evento podría contarse dos veces en las métricas.
- Un solo broker Kafka y un solo worker Spark.
"# Data-Big" 
