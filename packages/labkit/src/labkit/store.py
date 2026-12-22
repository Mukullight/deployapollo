"""Where every run's files live: MinIO (or any S3) in production, a folder in tests and local dry runs.

Keys are immutable: runs/<project>/<run_id>/<name>. Writing an existing key with different bytes is refused.
"""

from __future__ import annotations

from pathlib import Path
from typing import Protocol
from urllib.parse import urlparse

from .config import Settings
from .manifest import sha256_bytes


class StoreError(RuntimeError):
    pass


class ArtifactStore(Protocol):
    def put(self, key: str, data: bytes) -> str: ...

    def get(self, key: str) -> bytes: ...

    def exists(self, key: str) -> bool: ...

    def list(self, prefix: str) -> list[str]: ...


def run_key(project: str, run_id: str, name: str) -> str:
    return f"runs/{project}/{run_id}/{name}"


class LocalStore:
    def __init__(self, root: Path):
        self.root = root
        root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        path = (self.root / key).resolve()
        if self.root.resolve() not in path.parents:
            raise StoreError(f"key escapes the store: {key}")
        return path

    def put(self, key: str, data: bytes) -> str:
        path = self._path(key)
        if path.exists():
            if sha256_bytes(path.read_bytes()) != sha256_bytes(data):
                raise StoreError(f"{key} already exists with different content")
            return sha256_bytes(data)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return sha256_bytes(data)

    def get(self, key: str) -> bytes:
        return self._path(key).read_bytes()

    def exists(self, key: str) -> bool:
        return self._path(key).exists()

    def list(self, prefix: str) -> list[str]:
        base = self.root
        return sorted(
            str(p.relative_to(base))
            for p in base.rglob("*")
            if p.is_file() and str(p.relative_to(base)).startswith(prefix)
        )


class S3Store:
    def __init__(self, bucket: str, endpoint: str | None, access_key: str | None, secret_key: str | None):
        import boto3
        from botocore.config import Config

        self.bucket = bucket
        self.client = boto3.client(
            "s3",
            endpoint_url=endpoint,
            aws_access_key_id=access_key,
            aws_secret_access_key=secret_key,
            config=Config(retries={"max_attempts": 8, "mode": "adaptive"}, s3={"addressing_style": "path"}),
        )

    def ensure_bucket(self) -> None:
        from botocore.exceptions import ClientError

        try:
            self.client.head_bucket(Bucket=self.bucket)
        except ClientError:
            self.client.create_bucket(Bucket=self.bucket)

    def put(self, key: str, data: bytes) -> str:
        digest = sha256_bytes(data)
        if self.exists(key):
            current = self.client.head_object(Bucket=self.bucket, Key=key).get("Metadata", {}).get("sha256")
            if current != digest:
                raise StoreError(f"{key} already exists with different content")
            return digest
        self.client.put_object(Bucket=self.bucket, Key=key, Body=data, Metadata={"sha256": digest})
        return digest

    def get(self, key: str) -> bytes:
        return self.client.get_object(Bucket=self.bucket, Key=key)["Body"].read()

    def exists(self, key: str) -> bool:
        from botocore.exceptions import ClientError

        try:
            self.client.head_object(Bucket=self.bucket, Key=key)
        except ClientError:
            return False
        return True

    def list(self, prefix: str) -> list[str]:
        keys: list[str] = []
        for page in self.client.get_paginator("list_objects_v2").paginate(Bucket=self.bucket, Prefix=prefix):
            keys.extend(item["Key"] for item in page.get("Contents", []))
        return sorted(keys)


def open_store(settings: Settings) -> ArtifactStore:
    url = urlparse(settings.store_url)
    if url.scheme == "file":
        return LocalStore(Path(url.path))
    if url.scheme == "s3":
        store = S3Store(
            url.netloc,
            settings.s3_endpoint,
            settings.s3_access_key.get_secret_value() if settings.s3_access_key else None,
            settings.s3_secret_key.get_secret_value() if settings.s3_secret_key else None,
        )
        store.ensure_bucket()
        return store
    raise StoreError(f"unsupported store URL: {settings.store_url}")
