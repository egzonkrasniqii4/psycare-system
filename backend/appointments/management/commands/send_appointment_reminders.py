from django.core.management.base import BaseCommand

from appointments.notifications import send_due_reminders


class Command(BaseCommand):
    help = "Dërgon SMS kujtese për terminet e 24 orëve të ardhshme."

    def handle(self, *args, **options):
        sent = send_due_reminders()
        self.stdout.write(self.style.SUCCESS(f"U dërguan {sent} kujtesa."))
