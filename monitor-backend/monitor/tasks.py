from celery import shared_task, group
import requests
from django.utils import timezone
from django.conf import settings
from .models import SiteCheck, EmailCheck
from .email_utils import send_threaded_email
from datetime import timedelta
import subprocess
import re

# ============================
# CONFIG SERVICES
# ============================

SERVICES = [
    {"name": "SIRHI Web", "url": "https://sirhi.agileinterim.mg"},
    {"name": "SIRHI Backend", "url": "https://back-sirhi.agileinterim.mg/admin"},
    {"name": "AgileConseils", "url": "https://agileconseils.com"},
    {"name": "Argos Recrutement", "url": "https://argos.agileinterim.mg/recrutement/"},
    {"name": "Smart Agile", "url": "https://smart.agileconseils.com"},
]

# ============================
# UTILS
# ============================

def normalize(url):
    return url.rstrip("/") if url else ""

def normalize_status(status):
    if not status:
        return "UNKNOWN"
    s = str(status).upper()
    if "DOWN" in s:
        return "DOWN"
    if s.startswith("HTTP"):
        try:
            code = int(s.split()[1])
            return "DOWN" if code >= 400 else "UP"
        except Exception:
            return "UNKNOWN"
    if s == "UP":
        return "UP"
    if s == "TIMEOUT":
        return "TIMEOUT"
    return "UNKNOWN"

def send_service_alert(service_name, status_clean, url):
    """
    Construit le contenu et envoie l'email DANS LE THREAD Gmail du service.
    """
    body = (
        f"Service : {service_name}\n"
        f"URL : {url}\n"
        f"Statut : {status_clean}\n"
        f"Heure : {timezone.now().strftime('%Y-%m-%d %H:%M:%S')}\n"
    )
    print("🚨 ENVOI MAIL ALERT :", service_name, status_clean, url)
    send_threaded_email(service_name, body)

# ============================
# TÂCHE PRINCIPALE : SERVICES WEB
# ============================

@shared_task
def check_services():
    """
    Vérifie tous les services (HTTP, SSL, contenu) et enregistre dans SiteCheck.
    Déclenche une alerte EMAIL threadée uniquement au premier DOWN et au retour à UP.
    """
    print("🌐 ---- CHECK SERVICES START ----")

    for service in SERVICES:
        name = service["name"]
        url = normalize(service["url"])
        error_type = None

        last_check = SiteCheck.objects.filter(url=url).order_by("-checked_at").first()
        last_status = normalize_status(last_check.status) if last_check else None

        try:
            response = requests.get(url, timeout=15, allow_redirects=True)
            status_raw = "UP" if response.status_code == 200 else f"HTTP {response.status_code}"
            response_time = response.elapsed.total_seconds() * 1000
            content_length = len(response.content)

            try:
                requests.get(url, verify=True, timeout=5)
                ssl_valid = True
            except Exception:
                ssl_valid = False

            keyword_found = "html" in response.text.lower()

        except requests.exceptions.Timeout:
            status_raw = "TIMEOUT"
            response_time = None
            content_length = None
            ssl_valid = False
            keyword_found = False
            error_type = "Timeout"

        except requests.exceptions.ConnectionError:
            status_raw = "DOWN"
            response_time = None
            content_length = None
            ssl_valid = False
            keyword_found = False
            error_type = "ConnectionError"

        except Exception as e:
            status_raw = "DOWN"
            response_time = None
            content_length = None
            ssl_valid = False
            keyword_found = False
            error_type = str(e)[:80]

        status_clean = normalize_status(status_raw)


        last_3 = SiteCheck.objects.filter(url=url).order_by("-checked_at")[:3]
        failures = sum(1 for c in last_3 if normalize_status(c.status) != "UP")
        error_rate = round((failures / 3) * 100, 1) if last_3 else 0

        SiteCheck.objects.create(
            service_name=name,
            url=url,
            status=status_raw,
            response_time=response_time,
            ssl_valid=ssl_valid,
            keyword_found=keyword_found,
            content_length=content_length,
            error_type=error_type,
            error_rate=error_rate,
            checked_at=timezone.now(),
        )

        if response_time:
            print(f"📊 {name}: {status_clean} ({response_time:.0f}ms)")
        else:
            print(f"📊 {name}: {status_clean}")

        # 🔥 Alerte : 1er DOWN/TIMEOUT et retour à UP
        if last_status in (None, "UP") and status_clean in ("DOWN", "TIMEOUT"):
            send_service_alert(name, f"{status_clean} ({status_raw})", url)
        elif last_status in ("DOWN", "TIMEOUT") and status_clean == "UP":
            send_service_alert(name, "UP ✅", url)

    print("✅ ---- CHECK SERVICES END ----")
    return {"status": "services_done", "count": len(SERVICES)}

# ============================
# TESTS FORMULAIRES EMAIL
# ============================

def test_agc_contact_email():
    url = "https://agileconseils.com/fr/contact"
    try:
        response = requests.post(
            url,
            data={
                "name": "MonitorBot",
                "email": "monitor@agileconseils.com",
                "message": f"[TEST AUTO] {timezone.now().strftime('%H:%M:%S')}",
                "submit": "Envoyer"
            },
            timeout=15,
            headers={'User-Agent': 'MonitorBot/1.0'}
        )
        return {
            "status": "UP" if response.status_code < 400 else "DOWN",
            "message": f"HTTP {response.status_code} ({response.elapsed.total_seconds()*1000:.0f}ms)"
        }
    except Exception as e:
        return {
            "status": "DOWN",
            "message": f"Erreur: {str(e)[:80]}"
        }

def test_agc_candidature_email():
    url = "https://agileconseils.com/fr/candidat/candidature-spontanee"
    try:
        response = requests.post(
            url,
            data={
                "name": "MonitorBot",
                "email": "monitor@agileconseils.com",
                "phone": "00000000",
                "message": f"[TEST AUTO] {timezone.now().strftime('%H:%M:%S')}",
                "submit": "Envoyer"
            },
            timeout=15,
            headers={'User-Agent': 'MonitorBot/1.0'}
        )
        return {
            "status": "UP" if response.status_code < 400 else "DOWN",
            "message": f"HTTP {response.status_code} ({response.elapsed.total_seconds()*1000:.0f}ms)"
        }
    except Exception as e:
        return {
            "status": "DOWN",
            "message": f"Erreur: {str(e)[:80]}"
        }

@shared_task
def monitor_email_service():
    print("📧 ---- EMAIL TESTS START ----")

    contact_result = test_agc_contact_email()
    EmailCheck.objects.create(
        form_type="contact",
        status=contact_result["status"],
        message=contact_result["message"],
        checked_at=timezone.now()
    )
    print(f"📧 Contact: {contact_result['status']}")

    candidature_result = test_agc_candidature_email()
    EmailCheck.objects.create(
        form_type="candidature",
        status=candidature_result["status"],
        message=candidature_result["message"],
        checked_at=timezone.now()
    )
    print(f"📧 Candidature: {candidature_result['status']}")

    print("✅ ---- EMAIL TESTS END ----")
    return {"status": "emails_done"}

# ============================
# CHECK CONNEXIONS RÉSEAU (optionnel)
# ============================

@shared_task
def check_connections():
    print("🌐 ---- NETWORK CHECK START ----")
    providers = [
        ("Google DNS", "8.8.8.8"),
        ("Cloudflare", "1.1.1.1"),
    ]
    for name, ip in providers:
        try:
            result = subprocess.run(
                ['ping', '-c', '1', '-W', '2', ip],
                capture_output=True, text=True, timeout=5
            )
            status = "UP" if result.returncode == 0 else "DOWN"
            rtt = re.search(r'time=([\d.]+) ms', result.stdout)
            latency = float(rtt.group(1)) if rtt else None
            print(f"🌐 {name} ({ip}): {status} {f'({latency}ms)' if latency else ''}")
        except Exception:
            print(f"🌐 {name} ({ip}): DOWN (erreur)")
    print("✅ ---- NETWORK CHECK END ----")
    return {"status": "network_done"}

# ============================
# FULL MONITOR (appelé par beat)
# ============================

@shared_task
def full_monitor_check():
    """
    Tâche globale appelée toutes les 5s par Celery Beat.
    """
    print("🔥 ---- FULL MONITOR START ----")
    job = group([
        check_services.s(),
        monitor_email_service.s(),
        # check_connections.s(), # active si tu veux
    ])
    job.apply_async()
    print("✅ ---- FULL MONITOR END ----")
    return {"status": "full_check_started"}
