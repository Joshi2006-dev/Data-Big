FROM apache/spark:3.5.6-python3
USER root
RUN pip install --no-cache-dir psycopg2-binary
# Conectores: Kafka (Structured Streaming) y PostgreSQL (JDBC para el batch)
RUN set -e; cd /opt/spark/jars; M=https://repo1.maven.org/maven2; \
  for p in org/apache/spark/spark-sql-kafka-0-10_2.12/3.5.6/spark-sql-kafka-0-10_2.12-3.5.6.jar \
           org/apache/spark/spark-token-provider-kafka-0-10_2.12/3.5.6/spark-token-provider-kafka-0-10_2.12-3.5.6.jar \
           org/apache/kafka/kafka-clients/3.4.1/kafka-clients-3.4.1.jar \
           org/apache/commons/commons-pool2/2.11.1/commons-pool2-2.11.1.jar \
           org/postgresql/postgresql/42.7.4/postgresql-42.7.4.jar; do \
    wget -q "$M/$p"; done; chmod 644 *.jar
RUN mkdir -p /checkpoints /output && chown spark:spark /checkpoints /output
COPY sales_stream.py batch_report.py /app/
USER spark
