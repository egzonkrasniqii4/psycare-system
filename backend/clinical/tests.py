from datetime import timedelta

from django.db import connection
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import User
from clinical.models import MedicalReport
from patients.models import PatientProfile


class MedicalReportTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user("admin@example.com", "x", role=User.Role.ADMIN)
        self.therapist = User.objects.create_user(
            "arta@example.com", "x", role=User.Role.THERAPIST, first_name="Arta", last_name="Dema"
        )
        self.other_therapist = User.objects.create_user(
            "besa@example.com", "x", role=User.Role.THERAPIST, first_name="Besa", last_name="Hoxha"
        )
        patient_user = User.objects.create_user(
            "leon@example.com", "x", role=User.Role.PATIENT, first_name="Leon", last_name="Kola"
        )
        self.patient_user = patient_user
        self.patient = PatientProfile.objects.create(
            user=patient_user, assigned_therapist=self.therapist, date_of_birth="1994-04-12"
        )

    def as_user(self, user):
        self.client.force_authenticate(user)

    def create_draft(self, **extra):
        self.as_user(self.therapist)
        payload = {
            "patient": self.patient.id,
            "referral_reason": "Ankth para provimeve.",
            "findings": "Simptoma të moderuara ankthi.",
            "conclusion": "Çrregullim ankthi i përgjithësuar, i lehtë.",
            **extra,
        }
        response = self.client.post("/api/medical-reports/", payload, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        return response.data

    def test_therapist_writes_encrypted_draft(self):
        report = self.create_draft()
        self.assertEqual(report["status"], "draft")
        self.assertIsNone(report["number"])
        self.assertEqual(report["assessment_date"], str(timezone.localdate()))
        self.assertEqual(report["title"], "Vlerësim psikologjik")
        with connection.cursor() as cursor:
            cursor.execute("SELECT findings FROM clinical_medicalreport WHERE id = %s", [report["id"]])
            stored = cursor.fetchone()[0]
        self.assertTrue(stored.startswith("gAAAA"))
        self.assertNotIn("ankthi", stored)

    def test_admin_writes_report_for_chosen_psychologist(self):
        self.as_user(self.admin)
        missing = self.client.post("/api/medical-reports/", {"patient": self.patient.id}, format="json")
        self.assertEqual(missing.status_code, 400)
        self.assertIn("therapist", missing.data)
        response = self.client.post(
            "/api/medical-reports/",
            {"patient": self.patient.id, "therapist": self.therapist.id, "findings": "x"},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["therapist_name"], "Arta Dema")
        self.assertEqual(response.data["patient_first_name"], "Leon")
        self.assertEqual(response.data["patient_last_name"], "Kola")
        self.as_user(self.therapist)
        self.assertEqual(self.client.get(f"/api/medical-reports/{response.data['id']}/").status_code, 200)

    def test_therapist_cannot_sign_as_someone_else(self):
        report = self.create_draft(therapist=self.other_therapist.id)
        self.assertEqual(report["therapist"], self.therapist.id)

    def test_search_by_full_name_and_status(self):
        self.create_draft()
        self.as_user(self.admin)
        self.assertEqual(self.client.get("/api/medical-reports/?search=leon kola").data["count"], 1)
        self.assertEqual(self.client.get("/api/medical-reports/?search=mia").data["count"], 0)
        self.assertEqual(self.client.get("/api/medical-reports/?status=final").data["count"], 0)
        self.assertEqual(self.client.get("/api/patients/?search=Leon Kola").data["count"], 1)

    def test_patient_sees_only_own_finalized_reports(self):
        draft = self.create_draft()
        finalized = self.create_draft(findings="Gjetje finale.", conclusion="Përfundim.")
        self.assertEqual(self.client.post(f"/api/medical-reports/{finalized['id']}/finalize/").status_code, 200)

        other = User.objects.create_user("mia@example.com", "x", role=User.Role.PATIENT, first_name="Mia")
        PatientProfile.objects.create(user=other, assigned_therapist=self.therapist, date_of_birth="1998-01-01")

        self.as_user(self.patient_user)
        listed = self.client.get("/api/medical-reports/")
        self.assertEqual(listed.status_code, 200)
        ids = {row["id"] for row in listed.data["results"]}
        self.assertIn(finalized["id"], ids)
        self.assertNotIn(draft["id"], ids)
        self.assertEqual(self.client.get(f"/api/medical-reports/{finalized['id']}/").status_code, 200)
        self.assertEqual(self.client.get(f"/api/medical-reports/{draft['id']}/").status_code, 404)
        self.assertEqual(
            self.client.post("/api/medical-reports/", {"patient": self.patient.id}, format="json").status_code,
            403,
        )
        self.assertEqual(self.client.post(f"/api/medical-reports/{finalized['id']}/finalize/").status_code, 403)

        self.as_user(other)
        self.assertEqual(self.client.get("/api/medical-reports/").data["count"], 0)
        self.assertEqual(self.client.get(f"/api/medical-reports/{finalized['id']}/").status_code, 404)

    def test_other_therapist_cannot_report_on_foreign_patient(self):
        self.as_user(self.other_therapist)
        response = self.client.post("/api/medical-reports/", {"patient": self.patient.id}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("patient", response.data)

    def test_finalize_requires_findings_and_conclusion(self):
        report = self.create_draft(findings="", conclusion="")
        response = self.client.post(f"/api/medical-reports/{report['id']}/finalize/")
        self.assertEqual(response.status_code, 400)
        self.assertIn("findings", response.data)
        self.assertIn("conclusion", response.data)
        self.assertNotIn("patient_date_of_birth", response.data)

    def test_finalize_requires_patient_birth_date(self):
        PatientProfile.objects.filter(pk=self.patient.pk).update(date_of_birth=None)
        report = self.create_draft()
        response = self.client.post(f"/api/medical-reports/{report['id']}/finalize/")
        self.assertEqual(response.status_code, 400)
        self.assertIn("patient_date_of_birth", response.data)
        self.client.patch(f"/api/patients/{self.patient.id}/", {"date_of_birth": "1994-04-12"}, format="json")
        self.assertEqual(self.client.post(f"/api/medical-reports/{report['id']}/finalize/").status_code, 200)

    def test_finalized_report_is_numbered_and_frozen(self):
        first = self.create_draft()
        second = self.create_draft()
        a = self.client.post(f"/api/medical-reports/{first['id']}/finalize/")
        b = self.client.post(f"/api/medical-reports/{second['id']}/finalize/")
        year = timezone.now().year
        self.assertEqual(a.data["number"], f"VP-{year}-0001")
        self.assertEqual(b.data["number"], f"VP-{year}-0002")
        self.assertEqual(a.data["status"], "final")

        edit = self.client.patch(f"/api/medical-reports/{first['id']}/", {"conclusion": "Tjetër"}, format="json")
        self.assertEqual(edit.status_code, 403)
        delete = self.client.delete(f"/api/medical-reports/{first['id']}/")
        self.assertEqual(delete.status_code, 403)
        self.assertEqual(MedicalReport.objects.get(pk=first["id"]).conclusion, "Çrregullim ankthi i përgjithësuar, i lehtë.")

    def test_draft_is_edited_by_its_psychologist_or_admin(self):
        report = self.create_draft()
        self.as_user(self.other_therapist)
        self.assertEqual(
            self.client.patch(f"/api/medical-reports/{report['id']}/", {"findings": "x"}, format="json").status_code,
            404,
        )
        self.as_user(self.admin)
        self.assertEqual(
            self.client.patch(f"/api/medical-reports/{report['id']}/", {"methods": "Intervistë"}, format="json").status_code,
            200,
        )
        self.as_user(self.therapist)
        self.assertEqual(
            self.client.patch(f"/api/medical-reports/{report['id']}/", {"findings": "Gjetje e re"}, format="json").status_code,
            200,
        )
        self.assertEqual(self.client.delete(f"/api/medical-reports/{report['id']}/").status_code, 204)

    def test_admin_voids_final_report_with_reason(self):
        report = self.create_draft()
        self.client.post(f"/api/medical-reports/{report['id']}/finalize/")
        self.as_user(self.admin)
        self.assertEqual(self.client.post(f"/api/medical-reports/{report['id']}/void/").status_code, 400)
        response = self.client.post(
            f"/api/medical-reports/{report['id']}/void/", {"reason": "Gabim në emër"}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["status"], "void")
        self.assertEqual(response.data["number"], f"VP-{timezone.now().year}-0001")

    def test_future_assessment_date_is_rejected(self):
        self.as_user(self.therapist)
        tomorrow = timezone.localdate() + timedelta(days=1)
        response = self.client.post(
            "/api/medical-reports/",
            {"patient": self.patient.id, "assessment_date": str(tomorrow)},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
