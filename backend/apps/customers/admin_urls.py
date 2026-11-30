
from rest_framework.routers import DefaultRouter

from .admin_views.admin_views import (
    CustomerAdminViewSet,
    PartnerApplicationAdminViewSet,
)


app_name = "jalali_customers_admin"

router = DefaultRouter()

router.register(
    r"customers",
    CustomerAdminViewSet,
    basename="admin-customer",
)

router.register(
    r"partner-applications",
    PartnerApplicationAdminViewSet,
    basename="admin-partner-application",
)

urlpatterns = router.urls
