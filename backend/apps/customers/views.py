from django.contrib.auth import get_user_model
from django.db import transaction

from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    CustomerProfile,
    CustomerAddress,
    PartnerApplication,
)

from .serializers import (
    CustomerProfileSerializer,
    CustomerAddressSerializer,
    PartnerApplicationSerializer,
)


def lock_customer(user):
    User = get_user_model()

    return User.objects.select_for_update().get(
        pk=user.pk
    )


class CustomerProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def get(self, request):
        lock_customer(request.user)

        profile, _ = CustomerProfile.objects.get_or_create(
            user=request.user,
        )

        serializer = CustomerProfileSerializer(profile)

        return Response({
            "success": True,
            "data": serializer.data,
        })


class CustomerAddressListCreateView(
    generics.ListCreateAPIView
):
    serializer_class = CustomerAddressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            CustomerAddress.objects
            .filter(customer=self.request.user)
            .order_by("-is_default", "-created_at")
        )

    @transaction.atomic
    def perform_create(self, serializer):
        lock_customer(self.request.user)

        serializer.save(
            customer=self.request.user
        )


class CustomerAddressDetailView(
    generics.RetrieveUpdateDestroyAPIView
):
    serializer_class = CustomerAddressSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "id"

    def get_queryset(self):
        return CustomerAddress.objects.filter(
            customer=self.request.user
        )

    @transaction.atomic
    def perform_update(self, serializer):
        lock_customer(self.request.user)
        serializer.save()

    @transaction.atomic
    def perform_destroy(self, instance):
        lock_customer(self.request.user)
        instance.delete()


class PartnerApplicationListCreateView(
    generics.ListCreateAPIView
):
    serializer_class = PartnerApplicationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            PartnerApplication.objects
            .filter(customer=self.request.user)
            .order_by("-created_at")
        )
