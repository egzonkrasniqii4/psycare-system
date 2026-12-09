from decimal import Decimal

from django.db.models import Count, Q, Sum
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import User
from billing.models import Billing
from billing.serializers import BillingSerializer
from core.deletion import delete_protected
from core.permissions import IsAdmin, IsAdminOrTherapist
from core.query import name_search, parse_positive_int


class BillingViewSet(viewsets.ModelViewSet):
    serializer_class = BillingSerializer

    def get_queryset(self):
        params = self.request.query_params
        qs = Billing.objects.for_user(self.request.user).select_related(
            "patient__user",
            "therapist",
            "appointment",
        )
        patient_id = parse_positive_int(params.get("patient"), "patient")
        if patient_id:
            qs = qs.filter(patient_id=patient_id)
        status = params.get("status")
        if status in Billing.Status.values:
            qs = qs.filter(status=status)
        search = (params.get("search") or "").strip()
        if search and self.request.user.role != User.Role.PATIENT:
            qs = qs.filter(name_search(search, "patient__user__") | Q(description__icontains=search))
        month = (params.get("month") or "").strip()  # YYYY-MM
        if len(month) == 7 and month[4] == "-":
            year, mon = month.split("-")
            try:
                qs = qs.filter(issued_on__year=int(year), issued_on__month=int(mon))
            except ValueError:
                pass
        return qs

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update"):
            return [IsAdminOrTherapist()]
        if self.action == "destroy":
            return [IsAdmin()]
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        user = self.request.user
        therapist = user
        if user.role == User.Role.ADMIN:
            patient = serializer.validated_data["patient"]
            therapist = patient.assigned_therapist or user
        serializer.save(therapist=therapist)

    def perform_destroy(self, instance):
        delete_protected(instance)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        qs = self.get_queryset()
        totals = qs.aggregate(
            count=Count("id"),
            amount=Sum("amount"),
            unpaid_count=Count("id", filter=Q(status=Billing.Status.UNPAID)),
            unpaid_amount=Sum("amount", filter=Q(status=Billing.Status.UNPAID)),
            paid_count=Count("id", filter=Q(status=Billing.Status.PAID)),
            paid_amount=Sum("amount", filter=Q(status=Billing.Status.PAID)),
        )
        currency = qs.values_list("currency", flat=True).first() or "EUR"

        def money(value):
            return f"{(value or Decimal('0')):.2f}"

        return Response(
            {
                "count": totals["count"] or 0,
                "amount": money(totals["amount"]),
                "unpaid_count": totals["unpaid_count"] or 0,
                "unpaid_amount": money(totals["unpaid_amount"]),
                "paid_count": totals["paid_count"] or 0,
                "paid_amount": money(totals["paid_amount"]),
                "currency": currency,
            }
        )
