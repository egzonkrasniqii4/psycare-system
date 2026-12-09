"""Appointment SMS notices via the configured SMS backend (console/demo for now)."""

from __future__ import annotations

import logging
from datetime import timedelta

from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from appointments.models import Appointment
from core.sms import get_sms_backend

logger = logging.getLogger(__name__)

REMINDER_WINDOW = timedelta(hours=24)


def _clinic():
    return settings.CLINIC.get("name") or "PsyCare"


def _phone(appointment):
    return (appointment.patient.user.phone or "").strip()


def _when(appointment):
    local = timezone.localtime(appointment.starts_at)
    return local.strftime("%d/%m/%Y ora %H:%M")


def _send(phone, message):
    if not phone:
        return False
    try:
        get_sms_backend().send(phone, message)
        return True
    except Exception:
        logger.exception("SMS e terminit dështoi për %s", phone)
        return False


def notify_booked(appointment):
    """Sent when a new appointment is created (pending or confirmed)."""
    status = (
        "në pritje të konfirmimit"
        if appointment.status == Appointment.Status.PENDING
        else "i konfirmuar"
    )
    message = (
        f"{_clinic()}: Termini juaj më {_when(appointment)} është {status}. "
        f"Arsyeja: {appointment.reason or 'Seancë'}."
    )
    return _send(_phone(appointment), message)


def notify_confirmed(appointment):
    message = (
        f"{_clinic()}: Termini juaj më {_when(appointment)} u konfirmua. "
        f"Arsyeja: {appointment.reason or 'Seancë'}."
    )
    return _send(_phone(appointment), message)


def notify_cancelled(appointment):
    message = f"{_clinic()}: Termini juaj më {_when(appointment)} u anulua."
    return _send(_phone(appointment), message)


def notify_reminder(appointment):
    message = (
        f"{_clinic()}: Kujtesë — keni termin nesër / së shpejti, më {_when(appointment)}. "
        f"Arsyeja: {appointment.reason or 'Seancë'}."
    )
    if not _send(_phone(appointment), message):
        return False
    appointment.reminder_sent_at = timezone.now()
    appointment.save(update_fields=["reminder_sent_at", "updated_at"])
    return True


def send_due_reminders(limit=50):
    """Send reminders for confirmed/pending appointments starting within 24 hours."""
    now = timezone.now()
    due = (
        Appointment.objects.filter(
            reminder_sent_at__isnull=True,
            starts_at__gt=now,
            starts_at__lte=now + REMINDER_WINDOW,
            status__in={Appointment.Status.PENDING, Appointment.Status.CONFIRMED},
        )
        .filter(~Q(patient__user__phone=""))
        .select_related("patient__user")
        .order_by("starts_at")[:limit]
    )
    sent = 0
    for appointment in due:
        if notify_reminder(appointment):
            sent += 1
    return sent
