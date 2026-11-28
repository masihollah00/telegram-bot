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
    path("", health_check, name="root-health-check"),

    path("admin/", admin.site.urls),

    path("api/health/", health_check, name="health-check"),

    path("api/store/", include("apps.core.urls")),
    path("api/store/", include("apps.products.urls")),
    path("api/store/", include("apps.orders.urls")),
    path("api/store/", include("apps.customers.urls")),

    path(
        "api/admin/store/products/",
        include("apps.products.admin_urls"),
    ),
]
