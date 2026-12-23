"""Notifications outside the dashboard, both free and both off until configured in the environment.

Email over SMTP. Any mailbox works; with Gmail, make an app password (Google Account -> Security -> App passwords):
    NOTIFY_SMTP_HOST=smtp.gmail.com  NOTIFY_SMTP_PORT=465
    NOTIFY_SMTP_USER=you@gmail.com   NOTIFY_SMTP_PASSWORD=<app password>   NOTIFY_EMAIL_TO=you@gmail.com

Push to a phone or browser with ntfy (https://ntfy.sh, open source, no account; or the compose stack's own ntfy):
    NOTIFY_NTFY_URL=https://ntfy.sh/<a long random topic name>

Secrets are read from the environment only and never written anywhere. Sending happens on a background thread, so a
slow mail server never holds up the dashboard; the result is recorded on the notification.
"""
import os
import smtplib
import ssl
import threading
import urllib.request
from email.message import EmailMessage
from typing import Callable

DASHBOARD = f"http://localhost:{os.environ.get('WEB_PORT', '8500')}"


def _smtp() -> dict[str, str] | None:
    keys = ("NOTIFY_SMTP_HOST", "NOTIFY_SMTP_USER", "NOTIFY_SMTP_PASSWORD", "NOTIFY_EMAIL_TO")
    if not all(os.environ.get(key) for key in keys):
        return None
    return {key: os.environ[key] for key in keys} | {"NOTIFY_SMTP_PORT": os.environ.get("NOTIFY_SMTP_PORT", "465")}


def channels() -> dict[str, str]:
    return {"email": "pending" if _smtp() else "off", "ntfy": "pending" if os.environ.get("NOTIFY_NTFY_URL") else "off"}


def status() -> dict[str, object]:
    smtp = _smtp()
    return {"email": bool(smtp), "email_to": smtp["NOTIFY_EMAIL_TO"] if smtp else None,
            "ntfy": bool(os.environ.get("NOTIFY_NTFY_URL")), "dashboard": True}


def _email(title: str, body: str, href: str | None) -> None:
    smtp = _smtp()
    assert smtp
    message = EmailMessage()
    message["Subject"] = f"[Monitor lab] {title}"
    message["From"] = smtp["NOTIFY_SMTP_USER"]
    message["To"] = smtp["NOTIFY_EMAIL_TO"]
    message.set_content(f"{body}\n\n{DASHBOARD}{href or '/'}\n")
    port = int(smtp["NOTIFY_SMTP_PORT"])
    if port == 465:
        with smtplib.SMTP_SSL(smtp["NOTIFY_SMTP_HOST"], port, context=ssl.create_default_context(), timeout=30) as server:
            server.login(smtp["NOTIFY_SMTP_USER"], smtp["NOTIFY_SMTP_PASSWORD"])
            server.send_message(message)
    else:
        with smtplib.SMTP(smtp["NOTIFY_SMTP_HOST"], port, timeout=30) as server:
            server.starttls(context=ssl.create_default_context())
            server.login(smtp["NOTIFY_SMTP_USER"], smtp["NOTIFY_SMTP_PASSWORD"])
            server.send_message(message)


def _ntfy(title: str, body: str, href: str | None) -> None:
    request = urllib.request.Request(os.environ["NOTIFY_NTFY_URL"], data=body.encode(), method="POST",
                                     headers={"Title": f"Monitor lab: {title}".encode("ascii", "replace").decode(),
                                              "Click": f"{DASHBOARD}{href or '/'}", "Tags": "microscope"})
    with urllib.request.urlopen(request, timeout=20) as response:
        response.read()


def send(title: str, body: str, href: str | None, on_result: Callable[[str, str], None] | None = None) -> None:
    jobs = [(name, fn) for name, fn, on in (("email", _email, bool(_smtp())),
                                             ("ntfy", _ntfy, bool(os.environ.get("NOTIFY_NTFY_URL")))) if on]
    if not jobs:
        return

    def work() -> None:
        for name, fn in jobs:
            try:
                fn(title, body, href)
                result = "sent"
            except Exception as error:  # noqa: BLE001 - recorded on the notification, never raised
                result = f"failed: {type(error).__name__}: {error}"[:200]
            if on_result:
                on_result(name, result)
    threading.Thread(target=work, daemon=True).start()
