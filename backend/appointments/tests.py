from datetime import timedelta

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import User
from appointments.models import Appointment
from core.sms import LocMemSMSBackend
from patients.models import PatientProfile


@override_settings(SMS_BACKEND="core.sms.LocMemSMSBackend")
class AppointmentNotificationTests(APITestCase):
    def setUp(self):
        LocMemSMSBackend.outbox.clear()
        self.therapist = User.objects.create_user(
            "arta@example.com", "x", role=User.Role.THERAPIST, first_name="Arta"
        )
        self.patient_user = User.objects.create_user(
            "leon@example.com",
            "x",
            role=User.Role.PATIENT,
            first_name="Leon",
            phone="+355690000001",
        )
        self.patient = PatientProfile.objects.create(
            user=self.patient_user, assigned_therapist=self.therapist
        )
        self.client.force_authenticate(self.therapist)

    def test_create_sends_booking_sms(self):
        start = timezone.now() + timedelta(days=1)
        start = start.replace(minute=0, second=0, microsecond=0)
        response = self.client.post(
            "/api/appointments/",
            {
                "patient": self.patient.id,
                "starts_at": start.isoformat(),
                "reason": "Seancë",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(len(LocMemSMSBackend.outbox), 1)
        phone, message = LocMemSMSBackend.outbox[0]
        self.assertEqual(phone, "+355690000001")
        self.assertIn("Termini juaj", message)

    def test_cancel_sends_sms(self):
        start = timezone.now() + timedelta(days=2)
        start = start.replace(minute=15, second=0, microsecond=0)
        appointment = Appointment.objects.create(
            patient=self.patient,
            therapist=self.therapist,
            starts_at=start,
            ends_at=start + timedelta(minutes=50),
            status=Appointment.Status.CONFIRMED,
            reason="Seancë",
        )
        LocMemSMSBackend.outbox.clear()
        response = self.client.patch(
            f"/api/appointments/{appointment.id}/",
            {"status": "cancelled"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(len(LocMemSMSBackend.outbox), 1)
        self.assertIn("anulua", LocMemSMSBackend.outbox[0][1])

    def test_patient_without_therapist_can_choose_one(self):
        self.patient.assigned_therapist = None
        self.patient.save(update_fields=["assigned_therapist"])
        other = User.objects.create_user(
            "blerim@example.com", "x", role=User.Role.THERAPIST, first_name="Blerim"
        )
        self.client.force_authenticate(self.patient_user)
        start = timezone.now() + timedelta(days=3)
        start = start.replace(minute=30, second=0, microsecond=0)
        missing = self.client.post(
            "/api/appointments/",
            {"starts_at": start.isoformat(), "reason": "Seancë"},
            format="json",
        )
        self.assertEqual(missing.status_code, 400)
        self.assertIn("therapist", missing.data)

        response = self.client.post(
            "/api/appointments/",
            {"starts_at": start.isoformat(), "reason": "Seancë", "therapist": other.id},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.patient.refresh_from_db()
        self.assertEqual(self.patient.assigned_therapist_id, other.id)
        self.assertEqual(response.data["therapist"], other.id)
