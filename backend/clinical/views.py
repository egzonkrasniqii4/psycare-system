from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import User
from clinical.models import MedicalReport, SessionNote
from clinical.serializers import MedicalReportSerializer, SessionNoteSerializer
from core.permissions import IsAdminOrTherapist
from core.query import name_search, parse_positive_int


class SessionNoteViewSet(viewsets.ModelViewSet):
    serializer_class = SessionNoteSerializer
    permission_classes = [IsAdminOrTherapist]

    def get_queryset(self):
        qs = SessionNote.objects.for_user(self.request.user).select_related(
            "patient__user",
            "therapist",
            "appointment",
        )
        patient_id = parse_positive_int(self.request.query_params.get("patient"), "patient")
        if patient_id:
            qs = qs.filter(patient_id=patient_id)
        return qs

    def perform_create(self, serializer):
        serializer.save(therapist=self.request.user)

    def perform_update(self, serializer):
        self._assert_author(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._assert_author(instance)
        instance.delete()

    def _assert_author(self, note):
        user = self.request.user
        if user.role != User.Role.ADMIN and note.therapist_id != user.id:
            raise PermissionDenied("Vetëm autori i shënimit mund ta ndryshojë.")


class MedicalReportViewSet(viewsets.ModelViewSet):
    """Staff write reports. Patients may only list/retrieve their own finalized reports."""

    serializer_class = MedicalReportSerializer
    REQUIRED_TO_FINALIZE = {"findings": "Gjetjet", "conclusion": "Përfundimi"}

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated()]
        return [IsAdminOrTherapist()]

    def get_queryset(self):
        params = self.request.query_params
        qs = MedicalReport.objects.for_user(self.request.user).select_related(
            "patient__user", "therapist"
        )
        patient_id = parse_positive_int(params.get("patient"), "patient")
        if patient_id:
            qs = qs.filter(patient_id=patient_id)
        therapist_id = parse_positive_int(params.get("therapist"), "therapist")
        if therapist_id:
            qs = qs.filter(therapist_id=therapist_id)
        if params.get("status") in MedicalReport.Status.values:
            qs = qs.filter(status=params["status"])
        search = params.get("search", "")
        if search.strip() and self.request.user.role != User.Role.PATIENT:
            qs = qs.filter(Q(number__icontains=search.strip()) | name_search(search, "patient__user__"))
        return qs

    def perform_update(self, serializer):
        self._assert_editable_draft(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._assert_editable_draft(instance)
        instance.delete()

    @action(detail=True, methods=["post"])
    def finalize(self, request, pk=None):
        report = self.get_object()
        self._assert_editable_draft(report)
        missing = {
            field: f"{label} duhet plotësuar para finalizimit."
            for field, label in self.REQUIRED_TO_FINALIZE.items()
            if not getattr(report, field).strip()
        }
        if report.patient.date_of_birth is None:
            missing["patient_date_of_birth"] = "Datëlindja e pacientit duhet plotësuar para finalizimit."
        if missing:
            raise serializers.ValidationError(missing)

        report.status = MedicalReport.Status.FINAL
        report.finalized_at = timezone.now()
        for _ in range(5):
            report.number = self._next_number(report.finalized_at.year)
            try:
                with transaction.atomic():
                    report.save(update_fields=["status", "finalized_at", "number", "updated_at"])
                break
            except IntegrityError:
                continue
        else:
            raise serializers.ValidationError("Numri i raportit nuk u caktua. Provoni përsëri.")
        return Response(self.get_serializer(report).data)

    @action(detail=True, methods=["post"])
    def void(self, request, pk=None):
        report = self.get_object()
        user = request.user
        if user.role != User.Role.ADMIN and report.therapist_id != user.id:
            raise PermissionDenied("Vetëm autori ose administratori mund ta anulojë raportin.")
        if report.status != MedicalReport.Status.FINAL:
            raise serializers.ValidationError("Anulohen vetëm raportet e finalizuara. Draft-in mund ta fshini.")
        reason = str(request.data.get("reason", "")).strip()
        if not reason:
            raise serializers.ValidationError({"reason": "Shkruani arsyen e anulimit."})
        report.status = MedicalReport.Status.VOID
        report.voided_at = timezone.now()
        report.void_reason = reason[:255]
        report.save(update_fields=["status", "voided_at", "void_reason", "updated_at"])
        return Response(self.get_serializer(report).data)

    def _assert_editable_draft(self, report):
        user = self.request.user
        if user.role != User.Role.ADMIN and report.therapist_id != user.id:
            raise PermissionDenied("Vetëm psikologu i raportit ose administratori mund ta ndryshojë.")
        if report.status != MedicalReport.Status.DRAFT:
            raise PermissionDenied("Raporti është finalizuar dhe nuk ndryshohet më.")

    @staticmethod
    def _next_number(year):
        prefix = f"{MedicalReport.NUMBER_PREFIX}-{year}-"
        last = (
            MedicalReport.objects.filter(number__startswith=prefix)
            .order_by("-number")
            .values_list("number", flat=True)
            .first()
        )
        sequence = int(last.rsplit("-", 1)[1]) + 1 if last else 1
        return f"{prefix}{sequence:04d}"
