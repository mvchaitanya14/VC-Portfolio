import logging

from django.conf import settings
from django.core.mail import EmailMessage

from .models import ContactMessage
from .repository import get_repository

log = logging.getLogger(__name__)


def mail_enabled() -> bool:
    return settings.PORTFOLIO["MAIL_ENABLED"] and bool(settings.EMAIL_HOST)


def notify_owner(message: ContactMessage) -> None:
    """
    Emails the message to the portfolio owner. The recipient is read from portfolio.json
    (profile.email) each time, so changing the data changes where mail goes. A mail failure
    never fails the request: the message is already saved in the database.
    """
    if not mail_enabled():
        return
    owner = get_repository().snapshot().text("profile", "email")
    try:
        EmailMessage(
            subject=f"[Portfolio] {message.subject or 'New message'} — {message.name}",
            body=f"From: {message.name} <{message.email}>\nReceived: {message.received_at}\n\n{message.message}",
            to=[owner],
            reply_to=[message.email],
        ).send()
        ContactMessage.objects.filter(pk=message.pk).update(emailed=True)
    except Exception as e:  # noqa: BLE001 - any SMTP problem is logged, not raised
        log.error("Could not email contact message %s: %s", message.pk, e)
