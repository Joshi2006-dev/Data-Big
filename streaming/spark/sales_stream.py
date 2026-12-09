"""PySpark + Spark Structured Streaming: Kafka -> agregaciones -> Postgres/Supabase."""
import os
import psycopg2
from psycopg2.extras import execute_values
from pyspark.sql import SparkSession, functions as F
from pyspark.sql.types import (ArrayType, DoubleType, IntegerType, StringType, StructField, StructType)

item = StructType([StructField("sku", StringType()), StructField("name", StringType()),
                   StructField("qty", IntegerType()), StructField("unit_price", DoubleType()),
                   StructField("line_total", DoubleType())])
schema = StructType([StructField("invoice_id", StringType()), StructField("number", StringType()),
                     StructField("total", DoubleType()), StructField("created_at", StringType()),
                     StructField("items", ArrayType(item))])

spark = (SparkSession.builder.appName("pos-sales-stream")
         .config("spark.sql.shuffle.partitions", "4")
         .config("spark.sql.session.timeZone", "UTC").getOrCreate())
spark.sparkContext.setLogLevel("WARN")

# 1) Leer el topic de Kafka
sales = (spark.readStream.format("kafka")
         .option("kafka.bootstrap.servers", os.getenv("KAFKA_BOOTSTRAP", "kafka:9092"))
         .option("subscribe", os.getenv("KAFKA_TOPIC", "sales.events"))
         .option("startingOffsets", "earliest")
         .load()
         .select(F.from_json(F.col("value").cast("string"), schema).alias("e"))
         .select("e.*")
         .filter("invoice_id is not null")
         .withColumn("ts", F.to_timestamp("created_at")))

# 2) Ventas por minuto (ventana tumbling con watermark)
per_minute = (sales.withWatermark("ts", "2 minutes")
              .groupBy(F.window("ts", "1 minute"))
              .agg(F.round(F.sum("total"), 2).alias("total_sales"),
                   F.count("*").alias("invoices_count"),
                   F.sum(F.expr("aggregate(items, 0, (acc, i) -> acc + i.qty)")).alias("items_sold")))

# 3) Acumulado por producto
by_product = (sales.select(F.explode("items").alias("i"))
              .groupBy(F.col("i.sku").alias("sku"))
              .agg(F.first("i.name").alias("name"), F.sum("i.qty").alias("units"),
                   F.round(F.sum("i.line_total"), 2).alias("revenue")))

def upsert(sql, rows):
    conn = psycopg2.connect()
    try:
        with conn, conn.cursor() as cur:
            execute_values(cur, sql, rows)
    finally:
        conn.close()

def write_minutes(df, batch_id):
    rows = [(r.window.start, r.window.end, r.total_sales, r.invoices_count, r.items_sold) for r in df.collect()]
    if rows:
        upsert("""insert into public.sales_metrics_1m
                    (window_start, window_end, total_sales, invoices_count, items_sold) values %s
                  on conflict (window_start) do update set total_sales = excluded.total_sales,
                    invoices_count = excluded.invoices_count, items_sold = excluded.items_sold,
                    updated_at = now()""", rows)
        print(f"[lote {batch_id}] ventas por minuto: {len(rows)} ventana(s), "
              f"última total={rows[-1][2]} facturas={rows[-1][3]}", flush=True)

def write_products(df, batch_id):
    rows = [(r.sku, r["name"], r.units, r.revenue) for r in df.collect()]
    if rows:
        upsert("""insert into public.product_metrics (sku, name, units, revenue) values %s
                  on conflict (sku) do update set name = excluded.name, units = excluded.units,
                    revenue = excluded.revenue, updated_at = now()""", rows)
        print(f"[lote {batch_id}] productos actualizados: {len(rows)}", flush=True)

for name, df, writer in [("minutes", per_minute, write_minutes), ("products", by_product, write_products)]:
    (df.writeStream.queryName(name).outputMode("update").foreachBatch(writer)
       .option("checkpointLocation", f"/checkpoints/{name}")
       .trigger(processingTime="5 seconds").start())

spark.streams.awaitAnyTermination()
