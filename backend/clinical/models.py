from django.conf import settings
from django.db import models
from django.db.models import Q

from core.fields import EncryptedTextField


class ClinicalQuerySet(models.QuerySet):
    def for_user(self, user):
        if user.role == "admin":
            return self
        if user.role == "therapist":
            return self.filter(
                Q(therapist=user) | Q(patient__assigned_therapist=user)
            ).distinct()
        return self.none()


class MedicalReportQuerySet(ClinicalQuerySet):
    def for_user(self, user):
        if user.role == "patient":
            # Patients only see their own finalized (confirmed) reports.
            return self.filter(patient__user=user, status="final")
        return super().for_user(user)


class SessionNote(models.Model):
    patient = models.ForeignKey(
        "patients.PatientProfile",
        on_delete=models.PROTECT,
        related_name="session_notes",
    )
    therapist = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="session_notes",
    )
    appointment = models.ForeignKey(
        "appointments.Appointment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="session_notes",
    )
    content = EncryptedTextField(
        help_text="Shënimi klinik. Ruhet si ciphertext Fernet dhe deshifrohet vetëm në aplikacion.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = ClinicalQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "shënim seance"
        verbose_name_plural = "shënimet e seancave"
        indexes = [
            models.Index(fields=["patient", "created_at"]),
            models.Index(fields=["therapist", "created_at"]),
        ]

    def __str__(self):
        return f"Shënim · {self.patient} · {self.created_at:%d.%m.%Y}"


class MedicalReport(models.Model):
    """Psychological assessment handed to the patient or another institution.

    Drafts are editable by their author. A finalized report gets a number and is frozen;
    it can only be voided, never edited or deleted.
    """

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        FINAL = "final", "I finalizuar"
        VOID = "void", "I anuluar"

    NUMBER_PREFIX = "VP"
    CLINICAL_FIELDS = (
        "referral_reason",
        "background",
        "methods",
        "findings",
        "conclusion",
        "recommendations",
    )

    patient = models.ForeignKey(
        "patients.PatientProfile",
        on_delete=models.PROTECT,
        related_name="medical_reports",
    )
    therapist = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="medical_reports",
    )
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)
    number = models.CharField(max_length=20, unique=True, null=True, blank=True)
    title = models.CharField(max_length=200, default="Vlerësim psikologjik")
    assessment_date = models.DateField()
    referral_reason = EncryptedTextField(blank=True)
    background = EncryptedTextField(blank=True)
    methods = EncryptedTextField(blank=True)
    findings = EncryptedTextField(blank=True)
    conclusion = EncryptedTextField(blank=True)
    recommendations = EncryptedTextField(blank=True)
    finalized_at = models.DateTimeField(null=True, blank=True)
    voided_at = models.DateTimeField(null=True, blank=True)
    void_reason = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = MedicalReportQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "raport mjekësor"
        verbose_name_plural = "raportet mjekësore"
        indexes = [models.Index(fields=["patient", "created_at"])]

    def __str__(self):
        return f"{self.number or 'Draft'} · {self.patient}"
