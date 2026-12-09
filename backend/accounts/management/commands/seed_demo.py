from datetime import date, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from appointments.models import Appointment
from billing.models import Billing
from clinical.models import MedicalReport, SessionNote
from clinical.views import MedicalReportViewSet
from core.phone import normalize_phone
from patients.models import PatientProfile

# first name, last name, phone, birth date, address, history, has confirmed phone
EXTRA_PATIENTS = [
    ("Drilon", "Krasniqi", "+383 44 210 331", date(1990, 2, 18), "Rr. Agim Ramadani 12, Prishtinë",
     "Stres i lidhur me punën. Pagjumësi periodike.", True),
    ("Arbëresha", "Morina", "+383 45 778 102", date(2001, 7, 9), "Rr. Nëna Terezë 40, Prizren",
     "Humor i ulët pas humbjes së një familjari.", True),
    ("Genc", "Hoxha", "+383 49 330 554", date(1985, 11, 23), "Rr. UÇK 7, Pejë",
     "Sulme paniku në vozitje prej një viti.", False),
    ("Erëza", "Berisha", "+383 44 902 667", date(2008, 3, 30), "Rr. Adem Jashari 3, Gjakovë",
     "Vështirësi përqendrimi në shkollë, sipas prindërve.", False),
    ("Valon", "Shala", "+383 48 115 290", date(1978, 5, 14), "Rr. Dëshmorët 21, Ferizaj",
     "Konsum i shtuar alkooli, kërkesë nga familja për vlerësim.", True),
    ("Teuta", "Rexhepi", "+383 43 640 818", date(1996, 12, 2), "Rr. Garibaldi 5, Prishtinë",
     "Ankth social; shmang takimet në grup.", True),
]

# status, days before today, sections — paired in order with Leon, Mia, then EXTRA_PATIENTS
REPORTS = [
    ("final", 40, {
        "referral_reason": "Pacienti u paraqit vetë për ankth para prezantimeve në punë.",
        "background": "Pa hospitalizime. Ankth i raportuar që në vitet e universitetit.",
        "methods": "Intervistë klinike e strukturuar, GAD-7, BAI, 3 seanca vlerësimi.",
        "findings": "GAD-7: 12 (ankth i moderuar). BAI: 19. Shmangie e situatave sociale të vlerësuara.",
        "conclusion": "Çrregullim ankthi i përgjithësuar, intensitet i moderuar.",
        "recommendations": "Terapi kognitivo-bihejviorale 12 seanca, një herë në javë. Rivlerësim pas 3 muajsh.",
    }),
    ("final", 25, {
        "referral_reason": "Referuar nga mjeku familjar për pagjumësi prej tre javësh.",
        "background": "Studente, jeton me familjen. Pa histori të mëparshme psikiatrike.",
        "methods": "Intervistë klinike, ISI (Insomnia Severity Index), ditar gjumi 2 javë.",
        "findings": "ISI: 17 (pagjumësi klinike e moderuar). Mendime ruminative para gjumit.",
        "conclusion": "Pagjumësi e lidhur me stres akademik, pa shenja depresioni madhor.",
        "recommendations": "CBT-I 6 seanca, higjienë gjumi, ulje e kafeinës pas orës 14:00.",
    }),
    ("final", 18, {
        "referral_reason": "Kërkesë nga punëdhënësi për vlerësim pas pushimit mjekësor.",
        "background": "Menaxher projekti, 12 orë pune në ditë gjatë 6 muajve të fundit.",
        "methods": "Intervistë klinike, MBI (Maslach Burnout Inventory), PSS-10.",
        "findings": "Rraskapitje emocionale e lartë, depersonalizim mesatar. PSS-10: 24.",
        "conclusion": "Sindromë e rraskapitjes profesionale (burnout). I aftë për punë me orar të reduktuar.",
        "recommendations": "Kthim gradual në punë 6 orë në ditë për 4 javë. Terapi 2 herë në muaj.",
    }),
    ("final", 12, {
        "referral_reason": "Humor i ulët prej dy muajsh pas vdekjes së gjyshes.",
        "background": "Studente e vitit të dytë. Lidhje e ngushtë me të ndjerën.",
        "methods": "Intervistë klinike, PHQ-9, 2 seanca.",
        "findings": "PHQ-9: 11. Trishtim, tërheqje sociale, pa mendime vetëvrasëse.",
        "conclusion": "Reaksion i zgjatur zie, brenda kufijve të pritshëm klinikë.",
        "recommendations": "Këshillim për zinë 8 seanca. Kontakt me mjekun nëse simptomat rëndohen.",
    }),
    ("draft", 3, {
        "referral_reason": "Sulme paniku gjatë vozitjes në autostradë.",
        "background": "Shofer profesionist. Sulmi i parë para 12 muajsh.",
        "methods": "Intervistë klinike, PDSS.",
        "findings": "",
    }),
    ("final", 30, {
        "referral_reason": "Kërkesë nga shkolla për vlerësim të vështirësive në mësim.",
        "background": "Nxënëse e klasës së 12-të. Nota në rënie gjatë vitit të fundit.",
        "methods": "Intervistë me nxënësen dhe prindërit, shkalla Conners, test i vëmendjes.",
        "findings": "Vëmendje e luhatshme, pa hiperaktivitet. Ankth i lidhur me provimet.",
        "conclusion": "Vështirësi përqendrimi dytësore ndaj ankthit të provimeve. Nuk plotësohen kriteret për ADHD.",
        "recommendations": "Teknika menaxhimi të ankthit, plan mësimi i strukturuar, 6 seanca.",
    }),
    ("void", 20, {
        "referral_reason": "Vlerësim i kërkuar nga familja për konsumin e alkoolit.",
        "background": "Konsum ditor prej rreth 5 vitesh.",
        "methods": "Intervistë klinike, AUDIT.",
        "findings": "AUDIT: 21, konsum i dëmshëm.",
        "conclusion": "Konsum i dëmshëm i alkoolit.",
        "recommendations": "Referim te shërbimi i specializuar për varësitë.",
    }),
    ("draft", 1, {
        "referral_reason": "Shmangie e takimeve në grup dhe e prezantimeve.",
        "methods": "Intervistë klinike, LSAS.",
    }),
]


class Command(BaseCommand):
    help = "Krijon përdorues demo dhe disa termine, shënime dhe fatura."

    @transaction.atomic
    def handle(self, *args, **options):
        User.objects.filter(email="admin@psycare.local").update(email="admin@psycare.com")
        self._user(
            "admin@psycare.com",
            "Admin12345!",
            User.Role.ADMIN,
            "Admin",
            "Klinike",
            staff=True,
            superuser=True,
        )
        therapist = self._user(
            "arta.dema@psycare.local",
            "Therapist12345!",
            User.Role.THERAPIST,
            "Arta",
            "Dema",
        )
        leon_user = self._user(
            "leon.kola@psycare.local",
            "Patient12345!",
            User.Role.PATIENT,
            "Leon",
            "Kola",
            phone="+355 69 000 0001",
        )
        mia_user = self._user(
            "mia.berisha@psycare.local",
            "Patient12345!",
            User.Role.PATIENT,
            "Mia",
            "Berisha",
            phone="+355 69 000 0002",
        )
        leon, _ = PatientProfile.objects.get_or_create(
            user=leon_user,
            defaults={
                "date_of_birth": date(1994, 4, 12),
                "address": "Rruga e Elbasanit, Tiranë",
                "emergency_contact_name": "Drita Kola",
                "emergency_contact_phone": "+355 69 000 0009",
                "medical_history": (
                    "Ankth social i raportuar që në universitet. "
                    "Nuk merr medikamente. Nuk ka hospitalizime."
                ),
                "assigned_therapist": therapist,
            },
        )
        mia, _ = PatientProfile.objects.get_or_create(
            user=mia_user,
            defaults={
                "date_of_birth": date(1998, 9, 3),
                "address": "Rruga e Dibrës, Tiranë",
                "emergency_contact_name": "Arben Berisha",
                "emergency_contact_phone": "+355 69 000 0008",
                "medical_history": "Vlerësim i parë. Ankesa: pagjumësi prej tre javësh.",
                "assigned_therapist": therapist,
            },
        )
        if not leon.appointments.exists():
            self._samples(therapist, leon, mia)

        second_therapist = self._user(
            "blerim.gashi@psycare.local",
            "Therapist12345!",
            User.Role.THERAPIST,
            "Blerim",
            "Gashi",
        )
        patients = [leon, mia] + [
            self._clinic_patient(*row, therapist if index % 2 == 0 else second_therapist)
            for index, row in enumerate(EXTRA_PATIENTS)
        ]
        self._reports(patients)

        self.stdout.write(self.style.SUCCESS("Të dhënat demo janë gati."))
        self.stdout.write("admin@psycare.com / Admin12345!")
        self.stdout.write("arta.dema@psycare.local / Therapist12345!")
        self.stdout.write("blerim.gashi@psycare.local / Therapist12345!")
        self.stdout.write("Pacient: +355690000001 (kodi SMS shfaqet në terminalin e serverit)")

    def _user(self, email, password, role, first_name, last_name, phone="", staff=False, superuser=False):
        user, _ = User.objects.get_or_create(
            email=email,
            defaults={
                "role": role,
                "first_name": first_name,
                "last_name": last_name,
                "phone": phone,
                "is_staff": staff,
                "is_superuser": superuser,
            },
        )
        user.role = role
        user.first_name = first_name
        user.last_name = last_name
        user.phone = phone
        user.is_staff = staff
        user.is_superuser = superuser
        user.is_active = True
        if role == User.Role.PATIENT:
            user.set_unusable_password()
            user.phone_verified_at = user.phone_verified_at or timezone.now()
        else:
            user.set_password(password)
        user.save()
        return user

    def _clinic_patient(self, first_name, last_name, phone, birth, address, history, verified, therapist):
        user, _ = User.objects.get_or_create(
            phone=normalize_phone(phone),
            defaults={"role": User.Role.PATIENT, "first_name": first_name, "last_name": last_name},
        )
        if verified and user.phone_verified_at is None:
            user.phone_verified_at = timezone.now()
            user.save(update_fields=["phone_verified_at"])
        if user.has_usable_password():
            user.set_unusable_password()
            user.save(update_fields=["password"])
        profile, _ = PatientProfile.objects.get_or_create(
            user=user,
            defaults={
                "date_of_birth": birth,
                "address": address,
                "medical_history": history,
                "assigned_therapist": therapist,
            },
        )
        return profile

    def _reports(self, patients):
        today = timezone.localdate()
        for index, (patient, spec) in enumerate(zip(patients, REPORTS)):
            if patient.medical_reports.exists():
                continue
            status, days_ago, sections = spec
            report = MedicalReport.objects.create(
                patient=patient,
                therapist=patient.assigned_therapist,
                assessment_date=today - timedelta(days=days_ago),
                **sections,
            )
            if status in (MedicalReport.Status.FINAL, MedicalReport.Status.VOID):
                report.status = MedicalReport.Status.FINAL
                report.finalized_at = timezone.now() - timedelta(days=max(days_ago - 1, 0))
                report.number = MedicalReportViewSet._next_number(report.finalized_at.year)
                report.save()
            if status == MedicalReport.Status.VOID:
                report.status = MedicalReport.Status.VOID
                report.voided_at = timezone.now()
                report.void_reason = "Datëlindja e pacientit ishte shkruar gabim."
                report.save()
            if index == 0:
                MedicalReport.objects.create(
                    patient=patient,
                    therapist=patient.assigned_therapist,
                    assessment_date=today,
                    referral_reason="Rivlerësim pas tre muajsh terapie.",
                    findings="Ulje e dukshme e simptomave të ankthit.",
                )

    def _samples(self, therapist, leon, mia):
        base = timezone.localtime().replace(second=0, microsecond=0)

        def at(day_offset, hour, minute=0):
            return (base + timedelta(days=day_offset)).replace(hour=hour, minute=minute)

        past_start = at(-1, 11)
        past = Appointment.objects.create(
            patient=leon,
            therapist=therapist,
            starts_at=past_start,
            ends_at=past_start + timedelta(minutes=50),
            status=Appointment.Status.COMPLETED,
            reason="Seancë javore",
        )
        today = at(0, 10)
        Appointment.objects.create(
            patient=leon,
            therapist=therapist,
            starts_at=today,
            ends_at=today + timedelta(minutes=50),
            status=Appointment.Status.CONFIRMED,
            reason="Seancë javore",
        )
        mia_start = at(0, 13)
        mia_appt = Appointment.objects.create(
            patient=mia,
            therapist=therapist,
            starts_at=mia_start,
            ends_at=mia_start + timedelta(minutes=50),
            status=Appointment.Status.PENDING,
            reason="Vlerësim fillestar",
        )
        tomorrow = at(1, 9)
        Appointment.objects.create(
            patient=leon,
            therapist=therapist,
            starts_at=tomorrow,
            ends_at=tomorrow + timedelta(minutes=50),
            status=Appointment.Status.CONFIRMED,
            reason="Ndjekje",
        )
        SessionNote.objects.create(
            patient=leon,
            therapist=therapist,
            appointment=past,
            content=(
                "Pacienti raportoi ankth të lehtë para prezantimeve. "
                "U praktikua frymëmarrje e ngadaltë dhe u caktua një detyrë e shkurtër për javën tjetër."
            ),
        )
        paid = Billing.objects.create(
            patient=leon,
            appointment=past,
            therapist=therapist,
            description="Seancë individuale",
            amount=Decimal("40.00"),
            status=Billing.Status.PAID,
            paid_on=past_start.date(),
        )
        paid.issued_on = past_start.date()
        paid.save(update_fields=["issued_on"])
        Billing.objects.create(
            patient=mia,
            appointment=mia_appt,
            therapist=therapist,
            description="Vlerësim fillestar",
            amount=Decimal("45.00"),
            status=Billing.Status.UNPAID,
        )
