
import json
import os
import hmac
import logging

from django.contrib.auth import login, logout, get_user_model
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

logger = logging.getLogger(__name__)

LOGIN_LIMIT = 5
LOGIN_WINDOW = 60 * 60
OWNER_USERNAME = "jalali_owner"


def json_error(message, status=400):
    return JsonResponse({
        "success": False,
        "message": message,
    }, status=status)


def get_client_ip(request):
    return request.META.get("REMOTE_ADDR", "unknown")


def get_login_cache_key(request):
    return f"jalali_owner_login:{get_client_ip(request)}"


def get_or_create_owner_user():
    User = get_user_model()

    owners = User.objects.filter(
        is_active=True,
        is_staff=True,
        is_superuser=True,
    ).order_by("pk")

    if owners.count() == 1:
        return owners.first()

    if owners.count() > 1:
        logger.error("Multiple active Django superusers found.")
        return None

    try:
        with transaction.atomic():
            owner, created = User.objects.get_or_create(
                username=OWNER_USERNAME,
                defaults={
                    "is_active": True,
                    "is_staff": True,
                    "is_superuser": True,
                },
            )

            changed = False

            if not owner.is_active:
                owner.is_active = True
                changed = True

            if not owner.is_staff:
                owner.is_staff = True
                changed = True

            if not owner.is_superuser:
                owner.is_superuser = True
                changed = True

            if changed:
                owner.save(update_fields=[
                    "is_active",
                    "is_staff",
                    "is_superuser",
                ])

            if created:
                owner.set_unusable_password()
                owner.save(update_fields=["password"])

            return owner

    except IntegrityError:
        owner = User.objects.filter(
            username=OWNER_USERNAME,
            is_active=True,
            is_staff=True,
            is_superuser=True,
        ).first()

        if owner:
            return owner

        logger.exception("Could not provision JALALI owner.")
        return None


@require_GET
@ensure_csrf_cookie
def admin_csrf(request):
    return JsonResponse({
        "success": True,
        "csrfToken": get_token(request),
    })


@require_POST
@csrf_protect
def admin_login(request):
    cache_key = get_login_cache_key(request)
    attempts = cache.get(cache_key, 0)

    if attempts >= LOGIN_LIMIT:
        return json_error(
            "تعداد تلاش‌های ورود بیش از حد مجاز است.",
            429,
        )

    try:
        data = json.loads(request.body.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return json_error("اطلاعات ارسال‌شده معتبر نیست.")

    password = str(data.get("password", "")).strip()

    if not password or len(password) > 256:
        return json_error("پاسخ امنیتی را به‌درستی وارد کنید.")

    expected_password = os.environ.get(
        "JALALI_ADMIN_PASSWORD", ""
    ).strip()

    if not expected_password:
        logger.error("JALALI_ADMIN_PASSWORD is not configured.")
        return json_error(
            "تنظیم امنیتی ورود مدیر هنوز در سرور انجام نشده است.",
            503,
        )

    if not hmac.compare_digest(
        password.encode("utf-8"),
        expected_password.encode("utf-8"),
    ):
        cache.set(cache_key, attempts + 1, LOGIN_WINDOW)
        return json_error("پاسخ امنیتی صحیح نیست.", 401)

    owner = get_or_create_owner_user()

    if owner is None:
        return json_error(
            "ساخت حساب مدیر اصلی در دیتابیس انجام نشد.",
            503,
        )

    login(
        request,
        owner,
        backend="django.contrib.auth.backends.ModelBackend",
    )

    request.session.cycle_key()
    cache.delete(cache_key)

    return JsonResponse({
        "success": True,
        "message": "ورود مدیر اصلی تأیید شد.",
        "user": {
            "id": owner.pk,
            "username": owner.get_username(),
            "isStaff": owner.is_staff,
            "isSuperuser": owner.is_superuser,
        },
    })


@require_GET
def admin_me(request):
    user = request.user

    if not user.is_authenticated:
        return json_error("نشست مدیریتی فعال نیست.", 401)

    if not user.is_active or not user.is_staff or not user.is_superuser:
        logout(request)
        return json_error("دسترسی مدیریتی معتبر نیست.", 403)

    return JsonResponse({
        "success": True,
        "user": {
            "id": user.pk,
            "username": user.get_username(),
            "isStaff": user.is_staff,
            "isSuperuser": user.is_superuser,
        },
    })


@require_POST
@csrf_protect
def admin_logout(request):
    if not request.user.is_authenticated:
        return json_error("نشست فعالی وجود ندارد.", 401)

    logout(request)

    return JsonResponse({
        "success": True,
        "message": "از پنل مدیریت خارج شدید.",
    })
