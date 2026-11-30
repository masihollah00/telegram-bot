
from django.urls import path

from .views import (
    CustomerProfileView,
    CustomerAddressListCreateView,
    CustomerAddressDetailView,
    PartnerApplicationListCreateView,
)


app_name = "jalali_customers"


urlpatterns = [
    path(
        "customer/profile/",
        CustomerProfileView.as_view(),
        name="customer-profile",
    ),

    path(
        "customer/addresses/",
        CustomerAddressListCreateView.as_view(),
        name="customer-address-list-create",
    ),

    path(
        "customer/addresses/<uuid:id>/",
        CustomerAddressDetailView.as_view(),
        name="customer-address-detail",
    ),

    path(
        "customer/partner-applications/",
        PartnerApplicationListCreateView.as_view(),
        name="partner-application-list-create",
    ),
]
