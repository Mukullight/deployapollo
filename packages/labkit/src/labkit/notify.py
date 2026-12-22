"""Telling a person when a run fails or is rejected: a GitHub issue and/or a self-hosted ntfy topic."""

from __future__ import annotations

import json
import logging
import urllib.request
from typing import Protocol

log = logging.getLogger(__name__)


class Notifier(Protocol):
    def alert(self, title: str, body: str) -> None: ...


class LogNotifier:
    def alert(self, title: str, body: str) -> None:
        log.warning("%s\n%s", title, body)


class NtfyNotifier:
    def __init__(self, url: str):
        self.url = url

    def alert(self, title: str, body: str) -> None:
        request = urllib.request.Request(self.url, data=body.encode(), headers={"Title": title, "Tags": "warning"})
        urllib.request.urlopen(request, timeout=10).close()


class GitHubIssueNotifier:
    def __init__(self, repo: str, token: str):
        self.repo = repo
        self.token = token

    def alert(self, title: str, body: str) -> None:
        request = urllib.request.Request(
            f"https://api.github.com/repos/{self.repo}/issues",
            data=json.dumps({"title": title, "body": body, "labels": ["labkit"]}).encode(),
            headers={"Authorization": f"Bearer {self.token}", "Accept": "application/vnd.github+json"},
            method="POST",
        )
        urllib.request.urlopen(request, timeout=15).close()


class FanOut:
    def __init__(self, notifiers: list[Notifier]):
        self.notifiers = notifiers

    def alert(self, title: str, body: str) -> None:
        for notifier in self.notifiers:
            try:
                notifier.alert(title, body)
            except Exception:  # an alert channel being down must not stop the pipeline
                log.exception("alert via %s failed", type(notifier).__name__)
