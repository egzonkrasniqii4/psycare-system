from django.contrib import admin

from clinical.models import MedicalReport, SessionNote


@admin.register(MedicalReport)
class MedicalReportAdmin(admin.ModelAdmin):
    list_display = ("id", "number", "status", "patient", "therapist", "assessment_date")
    list_filter = ("status",)
    fields = ("number", "status", "patient", "therapist", "assessment_date", "finalized_at", "voided_at")
    readonly_fields = fields
    search_fields = ("number", "patient__user__first_name", "patient__user__last_name")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(SessionNote)
class SessionNoteAdmin(admin.ModelAdmin):
    list_display = ("id", "patient", "therapist", "appointment", "created_at")
    fields = ("patient", "therapist", "appointment", "created_at", "updated_at")
    readonly_fields = ("created_at", "updated_at")
    search_fields = ("patient__user__email", "therapist__email")

    def has_add_permission(self, request):
        return False
