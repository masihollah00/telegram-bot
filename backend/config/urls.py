
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(request):
    return JsonResponse({
        "success": True,
        "service": "JALALI API",
        "status": "healthy",
    })


urlpatterns = [
    # Health checks
    path("", health_check, name="root-health-check"),
    path("api/health/", health_check, name="health-check"),

    # Django administration
    path("admin/", admin.site.urls),

    # Public store APIs
    path("api/store/", include("apps.core.urls")),
    path("api/store/", include("apps.products.urls")),
    path("api/store/", include("apps.orders.urls")),
    path("api/store/", include("apps.customers.urls")),

    # Product management APIs
    path(
        "api/admin/store/products/",
        include("apps.products.admin_urls"),
    ),

    # Order management APIs
    path(
        "api/admin/store/",
        include("apps.orders.admin_urls"),
    ),

    # Customer and partner application management APIs
    path(
        "api/admin/store/",
        include("apps.customers.admin_urls"),
    ),
]
