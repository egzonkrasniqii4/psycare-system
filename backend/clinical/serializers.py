from django.conf import settings
from django.utils import timezone
from rest_framework import serializers

from accounts.models import User
from accounts.serializers import display_name
from clinical.models import MedicalReport, SessionNote
from core.access import user_can_access_patient


class SessionNoteSerializer(serializers.ModelSerializer):
    patient_name = serializers.SerializerMethodField()
    therapist_name = serializers.SerializerMethodField()

    class Meta:
        model = SessionNote
        fields = [
            "id",
            "patient",
            "patient_name",
            "therapist",
            "therapist_name",
            "appointment",
            "content",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "therapist",
            "patient_name",
            "therapist_name",
            "created_at",
            "updated_at",
        ]

    def get_patient_name(self, obj):
        return display_name(obj.patient.user)

    def get_therapist_name(self, obj):
        return display_name(obj.therapist)

    def validate_patient(self, patient):
        user = self.context["request"].user
        if not user_can_access_patient(user, patient):
            raise serializers.ValidationError("Nuk keni qasje te ky pacient.")
        return patient

    def validate(self, attrs):
        patient = attrs.get("patient", getattr(self.instance, "patient", None))
        appointment = attrs.get("appointment", getattr(self.instance, "appointment", None))
        if appointment and patient and appointment.patient_id != patient.id:
            raise serializers.ValidationError({"appointment": "Termini nuk i përket këtij pacienti."})
        user = self.context["request"].user
        if appointment and user.role == "therapist" and appointment.therapist_id != user.id:
            raise serializers.ValidationError({"appointment": "Termini nuk është i juaji."})
        return attrs


class MedicalReportSerializer(serializers.ModelSerializer):
    patient_name = serializers.SerializerMethodField()
    patient_first_name = serializers.CharField(source="patient.user.first_name", read_only=True)
    patient_last_name = serializers.CharField(source="patient.user.last_name", read_only=True)
    patient_date_of_birth = serializers.DateField(source="patient.date_of_birth", read_only=True)
    therapist = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role=User.Role.THERAPIST, is_active=True), required=False
    )
    therapist_name = serializers.SerializerMethodField()
    clinic = serializers.SerializerMethodField()

    class Meta:
        model = MedicalReport
        fields = [
            "id",
            "patient",
            "patient_name",
            "patient_first_name",
            "patient_last_name",
            "patient_date_of_birth",
            "therapist",
            "therapist_name",
            "status",
            "number",
            "title",
            "assessment_date",
            *MedicalReport.CLINICAL_FIELDS,
            "finalized_at",
            "voided_at",
            "void_reason",
            "clinic",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "number",
            "finalized_at",
            "voided_at",
            "void_reason",
            "created_at",
            "updated_at",
        ]
        extra_kwargs = {"assessment_date": {"required": False}}

    def get_patient_name(self, obj):
        return display_name(obj.patient.user)

    def get_therapist_name(self, obj):
        return display_name(obj.therapist)

    def get_clinic(self, obj):
        return settings.CLINIC

    def validate_patient(self, patient):
        if self.instance is not None and patient.pk != self.instance.patient_id:
            raise serializers.ValidationError("Pacienti i raportit nuk ndryshohet.")
        if not user_can_access_patient(self.context["request"].user, patient):
            raise serializers.ValidationError("Nuk keni qasje te ky pacient.")
        return patient

    def validate_assessment_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Data e vlerësimit nuk mund të jetë në të ardhmen.")
        return value

    def validate(self, attrs):
        user = self.context["request"].user
        if user.role == User.Role.THERAPIST:
            attrs["therapist"] = self.instance.therapist if self.instance else user
        elif self.instance is None and not attrs.get("therapist"):
            raise serializers.ValidationError(
                {"therapist": "Zgjidhni psikologun që e nënshkruan raportin."}
            )
        return attrs

    def create(self, validated_data):
        validated_data.setdefault("assessment_date", timezone.localdate())
        return super().create(validated_data)
