FROM python:3.12-slim
WORKDIR /app
RUN pip install --no-cache-dir psycopg2-binary confluent-kafka
COPY bridge/bridge.py producer/simulate_sales.py ./
CMD ["python", "-u", "bridge.py"]
