# PsyCare

Bazë për një SaaS menaxhimi klinikash psikologjike: Django REST Framework, PostgreSQL dhe React.

## Si niset

Nga rrënja e projektit:

```powershell
docker compose up -d
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Vendose çelësin te `FIELD_ENCRYPTION_KEY` në `backend/.env`, pastaj:

```powershell
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Në një terminal tjetër:

```powershell
cd frontend
npm install
npm run dev
```

Hape [http://localhost:5173](http://localhost:5173).

Pa Docker, vendos `DB_ENGINE=sqlite` në `.env`. PostgreSQL mbetet databaza e synuar.

## Llogari demo

Pacientët hyjnë te `/login` (telefon + kod SMS). Stafi (admin, psikolog) hyn te `/staff/login` (email + fjalëkalim).

| Roli | Email | Fjalëkalimi |
| --- | --- | --- |
| Administrator | admin@psycare.local | Admin12345! |
| Psikolog | arta.dema@psycare.local | Therapist12345! |
| Pacient | telefon +355690000001 | kod SMS (në zhvillim shfaqet në ekran dhe në terminalin e Django-s) |

## API

Të gjitha rrugët poshtë `/api/auth/token/` kërkojnë `Authorization: Bearer <access>`.

| Metoda | Rruga | Kush |
| --- | --- | --- |
| POST | `/api/auth/token/` | hyrje me email dhe fjalëkalim |
| POST | `/api/auth/token/refresh/` | rifreskim i access token |
| POST | `/api/auth/phone/request/` | dërgon kod SMS (`purpose`: `register` me emër, mbiemër, email opsional; ose `login`) |
| POST | `/api/auth/phone/verify/` | verifikon kodin dhe kthen JWT; në regjistrim merr kartelën e krijuar nga stafi nëse përputhen emri dhe mbiemri |
| GET | `/api/auth/me/` | përdoruesi aktual |
| GET | `/api/dashboard/` | numrat e panelit |
| GET | `/api/therapists/` | admin, psikolog (vetëm aktivët; admini me `?all=1` sheh edhe joaktivët) |
| POST, PATCH, DELETE | `/api/therapists/` | vetëm admin; DELETE e çaktivizon llogarinë |
| CRUD | `/api/patients/` | të filtruar sipas rolit |
| CRUD | `/api/appointments/` | `from`, `to`, `patient`, `status` |
| CRUD | `/api/session-notes/` | vetëm admin dhe psikolog |
| CRUD | `/api/medical-reports/` | raporte vlerësimi psikologjik; i shkruan psikologu ose admini (admini zgjedh `therapist` që nënshkruan); filtra `search`, `status`, `patient`, `therapist`; pacienti s'ka qasje |
| POST | `/api/medical-reports/{id}/finalize/` | i jep numër (`VP-2026-0001`) dhe e ngrin raportin |
| POST | `/api/medical-reports/{id}/void/` | anulon raportin e finalizuar (`reason` e detyrueshme) |
| CRUD | `/api/billing/` | shkrimi: admin dhe psikolog |

Testet: `python manage.py test` nga `backend`.

## Hostimi (demo)

`Dockerfile` në rrënjë ndërton React-in dhe e shërben bashkë me API-në nga një kontejner (Gunicorn + WhiteNoise).
Kontejneri ekzekuton `migrate` në nisje; me `SEED_DEMO=true` mbush edhe të dhënat demo.

Variablat e detyrueshme në server:

| Variabla | Vlera |
| --- | --- |
| `DATABASE_URL` | PostgreSQL, p.sh. nga Neon: `postgresql://...?sslmode=require` |
| `DJANGO_SECRET_KEY` | varg i gjatë i rastësishëm |
| `FIELD_ENCRYPTION_KEY` | çelës Fernet; mos e ndrysho pasi ka të dhëna, përndryshe shënimet nuk lexohen më |
| `DJANGO_ALLOWED_HOSTS` | p.sh. `.onrender.com` |
| `CSRF_TRUSTED_ORIGINS` | p.sh. `https://psycare.onrender.com` |
| `DEMO_SHOW_SMS_CODE` | `true` vetëm për prezantime |

`render.yaml` e konfiguron shërbimin në Render (Blueprint).
