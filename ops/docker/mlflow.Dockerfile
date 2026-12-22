# MLflow tracking server with the PostgreSQL and S3 clients the official image leaves out.
ARG MLFLOW_VERSION=3.4.0
FROM ghcr.io/mlflow/mlflow:v${MLFLOW_VERSION}
RUN pip install --no-cache-dir "psycopg2-binary==2.9.10" "boto3>=1.40,<2"
