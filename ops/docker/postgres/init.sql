-- Separate databases for the run registry (labkit), MLflow and Prefect, all owned by the same role.
CREATE DATABASE mlflow;
CREATE DATABASE prefect;
