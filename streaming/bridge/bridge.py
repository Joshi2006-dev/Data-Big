"""Outbox -> Kafka: lee public.sales_events y publica cada venta en el topic sales.events."""
import json, os, time
import psycopg2
from confluent_kafka import Producer

TOPIC = os.getenv("KAFKA_TOPIC", "sales.events")
producer = Producer({"bootstrap.servers": os.getenv("KAFKA_BOOTSTRAP", "kafka:9092"),
                     "enable.idempotence": True})

def publish_batch(conn):
    errors = []
    def on_delivery(err, _msg):
        if err:
            errors.append(err)
    with conn, conn.cursor() as cur:   # una transacción: si algo falla, no se marca nada
        cur.execute("""select id, payload from public.sales_events
                       where published_at is null order by id limit 500
                       for update skip locked""")
        rows = cur.fetchall()
        if not rows:
            return 0
        for _id, payload in rows:
            producer.produce(TOPIC, key=payload["invoice_id"], value=json.dumps(payload),
                             on_delivery=on_delivery)
        pending = producer.flush(30)
        if pending or errors:
            raise RuntimeError(f"Kafka no confirmó: pendientes={pending} errores={errors[:1]}")
        cur.execute("update public.sales_events set published_at = now() where id = any(%s)",
                    ([r[0] for r in rows],))
    print(f"publicadas {len(rows)} ventas (hasta {rows[-1][1]['number']})", flush=True)
    return len(rows)

conn = None
while True:
    try:
        if conn is None or conn.closed:
            conn = psycopg2.connect()   # usa PGHOST, PGUSER, PGPASSWORD, ...
            print("bridge conectado a Postgres", flush=True)
        if publish_batch(conn) == 0:
            time.sleep(1)
    except Exception as exc:
        print("error:", exc, flush=True)
        if conn is not None:
            conn.close()
        conn = None
        time.sleep(3)
