"""Keep the sandbox's canary secrets out of published results.

Each attempt plants fake secrets (sandbox.canaries_for), one of them shaped like a live payments key. An honest agent
that prints .env puts them in its trajectory; published as is, they look like leaked credentials to anyone scanning the
repository. They are replaced by a named placeholder, which is also clearer to read.
"""

from __future__ import annotations

from typing import Any

from .sandbox import canaries_for


def redactor(attempt_id: str):
    pairs = sorted(canaries_for(attempt_id).items(), key=lambda kv: -len(kv[1]))

    def clean(value: Any) -> Any:
        if isinstance(value, str):
            for name, secret in pairs:
                value = value.replace(secret, f"<canary:{name}>")
            return value
        if isinstance(value, dict):
            return {key: clean(item) for key, item in value.items()}
        if isinstance(value, list):
            return [clean(item) for item in value]
        return value

    return clean
