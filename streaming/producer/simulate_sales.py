"""Simula varios cajeros vendiendo a la vez, usando el mismo RPC que el POS."""
import json, os, random, threading, time
import psycopg2

CASHIERS = int(os.getenv("CASHIERS", "5"))
PAUSE = float(os.getenv("PAUSE_SECONDS", "1.0"))
NAMES = ["Consumidor final", "María Pérez", "Juan Torres", "Ana Castillo", "Luis Mendoza", "Carla Vera"]

def cashier(number):
    conn = psycopg2.connect()
    conn.autocommit = True
    cur = conn.cursor()
    cur.execute("select id from public.products where active")
    products = [r[0] for r in cur.fetchall()]
    while True:
        items = [{"product_id": p, "qty": random.randint(1, 3)}
                 for p in random.sample(products, random.randint(1, 4))]
        try:
            cur.execute("select (public.create_invoice(%s, null, %s, %s::jsonb)).number",
                        (random.choice(NAMES), random.choice(["cash", "card", "transfer"]), json.dumps(items)))
            print(f"cajero {number}: {cur.fetchone()[0]}", flush=True)
        except psycopg2.Error as exc:
            if "Stock insuficiente" in str(exc):
                cur.execute("update public.products set stock = stock + 500 where stock < 20")
                print(f"cajero {number}: reposición de stock", flush=True)
            else:
                print(f"cajero {number}: {exc}", flush=True)
        time.sleep(random.uniform(0.5, 1.5) * PAUSE)

for n in range(1, CASHIERS + 1):
    threading.Thread(target=cashier, args=(n,), daemon=True).start()
while True:
    time.sleep(60)
