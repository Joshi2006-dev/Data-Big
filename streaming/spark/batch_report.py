"""Apache Spark en modo batch (PySpark): analiza el historial completo de ventas."""
import os
from pyspark.sql import SparkSession, functions as F

spark = (SparkSession.builder.appName("pos-batch-report")
         .config("spark.sql.shuffle.partitions", "8")
         .config("spark.sql.session.timeZone", "UTC").getOrCreate())
spark.sparkContext.setLogLevel("ERROR")

url = (f"jdbc:postgresql://{os.environ['PGHOST']}:{os.getenv('PGPORT', '5432')}/"
       f"{os.getenv('PGDATABASE', 'postgres')}?sslmode={os.getenv('PGSSLMODE', 'prefer')}")

def read(query):
    return (spark.read.format("jdbc").option("url", url).option("query", query)
            .option("user", os.environ["PGUSER"]).option("password", os.environ["PGPASSWORD"])
            .option("fetchsize", "10000").load())

inv = read("select id::text as id, payment_method, total, created_at from public.invoices").cache()
items = read("""select i.invoice_id::text as invoice_id, i.qty, i.line_total, c.name as category
                from public.invoice_items i
                join public.products p on p.id = i.product_id
                join public.categories c on c.id = p.category_id""")

reports = {
    "ventas_por_mes": inv.groupBy(F.date_format("created_at", "yyyy-MM").alias("mes"))
        .agg(F.count("*").alias("facturas"), F.sum("total").alias("total")).orderBy("mes"),
    "ventas_por_pago": inv.groupBy("payment_method")
        .agg(F.count("*").alias("facturas"), F.sum("total").alias("total")).orderBy(F.desc("total")),
    "ventas_por_categoria": items.groupBy("category")
        .agg(F.sum("qty").alias("unidades"), F.sum("line_total").alias("subtotal")).orderBy(F.desc("subtotal")),
}

print(f"\n=== Facturas analizadas: {inv.count()} ===")
for name, df in reports.items():
    print(f"\n--- {name} ---")
    df.show(24, truncate=False)
    df.coalesce(1).write.mode("overwrite").option("header", True).csv(f"/output/{name}")
spark.stop()
