
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from rest_framework import filters, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.mixins import (
    ListModelMixin,
    RetrieveModelMixin,
    UpdateModelMixin,
)
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from apps.core.throttles import AdminUserRateThrottle

from ..models import CustomerProfile, PartnerApplication


class CustomerAdminSerializer(serializers.ModelSerializer):

    username = serializers.CharField(
        source="user.username",
        read_only=True,
    )
    email = serializers.EmailField(
        source="user.email",
        read_only=True,
    )
    first_name = serializers.CharField(
        source="user.first_name",
        read_only=True,
    )
    last_name = serializers.CharField(
        source="user.last_name",
        read_only=True,
    )
    user_is_active = serializers.BooleanField(
        source="user.is_active",
        read_only=True,
    )
    date_joined = serializers.DateTimeField(
        source="user.date_joined",
        read_only=True,
    )
    last_login = serializers.DateTimeField(
        source="user.last_login",
        read_only=True,
    )

    class Meta:
        model = CustomerProfile

        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "user_is_active",
            "date_joined",
            "last_login",
            "account_type",
            "partner_status",
            "business_name",
            "province",
            "city",
            "is_verified",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "user_is_active",
            "date_joined",
            "last_login",
            "account_type",
            "partner_status",
            "created_at",
            "updated_at",
        )


class PartnerApplicationAdminSerializer(serializers.ModelSerializer):

    customer_username = serializers.CharField(
        source="customer.username",
        read_only=True,
    )
    customer_email = serializers.EmailField(
        source="customer.email",
        read_only=True,
    )
    reviewed_by_username = serializers.CharField(
        source="reviewed_by.username",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = PartnerApplication

        fields = (
            "id",
            "customer",
            "customer_username",
            "customer_email",
            "business_name",
            "owner_name",
            "phone",
            "national_id",
            "business_license_number",
            "province",
            "city",
            "business_address",
            "description",
            "status",
            "review_note",
            "reviewed_by",
            "reviewed_by_username",
            "reviewed_at",
            "created_at",
            "updated_at",
        )

        read_only_fields = fields


class CustomerAdminViewSet(
    ListModelMixin,
    RetrieveModelMixin,
    UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = CustomerAdminSerializer
    permission_classes = [IsAdminUser]
    throttle_classes = [AdminUserRateThrottle]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "user__username",
        "user__email",
        "user__first_name",
        "user__last_name",
        "business_name",
        "province",
        "city",
    ]

    ordering_fields = [
        "created_at",
        "updated_at",
        "partner_status",
        "account_type",
        "user__date_joined",
    ]

    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = CustomerProfile.objects.select_related("user")
        params = self.request.query_params

        account_type = params.get("account_type")
        partner_status = params.get("partner_status")
        verified = params.get("verified")
        active = params.get("active")

        if account_type:
            queryset = queryset.filter(
                account_type=account_type
            )

        if partner_status:
            queryset = queryset.filter(
                partner_status=partner_status
            )

        if verified in ("true", "1"):
            queryset = queryset.filter(is_verified=True)
        elif verified in ("false", "0"):
            queryset = queryset.filter(is_verified=False)

        if active in ("true", "1"):
            queryset = queryset.filter(user__is_active=True)
        elif active in ("false", "0"):
            queryset = queryset.filter(user__is_active=False)

        return queryset

    def partial_update(self, request, *args, **kwargs):
        allowed_fields = {
            "business_name",
            "province",
            "city",
            "is_verified",
        }

        if not hasattr(request.data, "keys"):
            raise ValidationError({
                "detail": "ساختار اطلاعات ارسالی معتبر نیست."
            })

        unknown = set(request.data.keys()) - allowed_fields

        if unknown:
            raise ValidationError({
                "detail": "فیلدهای ارسال‌شده مجاز نیستند.",
                "fields": sorted(unknown),
            })

        return super().partial_update(
            request,
            *args,
            **kwargs,
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def set_active(self, request, pk=None):
        profile = self.get_object()
        User = get_user_model()

        user = User.objects.select_for_update().get(
            pk=profile.user_id
        )

        value = request.data.get("is_active")

        if not isinstance(value, bool):
            raise ValidationError({
                "is_active": "مقدار باید true یا false باشد."
            })

        user.is_active = value
        user.save(update_fields=["is_active"])

        return Response({
            "success": True,
            "is_active": user.is_active,
        })


class PartnerApplicationAdminViewSet(
    viewsets.ReadOnlyModelViewSet
):
    serializer_class = PartnerApplicationAdminSerializer
    permission_classes = [IsAdminUser]
    throttle_classes = [AdminUserRateThrottle]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "business_name",
        "owner_name",
        "phone",
        "province",
        "city",
        "customer__username",
        "customer__email",
    ]

    ordering_fields = [
        "created_at",
        "reviewed_at",
        "status",
    ]

    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = PartnerApplication.objects.select_related(
            "customer",
            "reviewed_by",
        )

        application_status = self.request.query_params.get(
            "status"
        )

        if application_status:
            queryset = queryset.filter(
                status=application_status
            )

        return queryset

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def review(self, request, pk=None):
        initial_application = self.get_object()
        User = get_user_model()

        customer = User.objects.select_for_update().get(
            pk=initial_application.customer_id
        )

        application = (
            PartnerApplication.objects
            .select_for_update()
            .get(
                pk=initial_application.pk,
                customer=customer,
            )
        )

        new_status = request.data.get("status")
        review_note = request.data.get("review_note", "")

        allowed_statuses = {
            PartnerApplication.Status.APPROVED,
            PartnerApplication.Status.REJECTED,
            PartnerApplication.Status.PENDING,
        }

        if new_status not in allowed_statuses:
            raise ValidationError({
                "status": "وضعیت درخواست معتبر نیست."
            })

        if not isinstance(review_note, str):
            raise ValidationError({
                "review_note": "یادداشت بررسی باید متن باشد."
            })

        if len(review_note) > 5000:
            raise ValidationError({
                "review_note": "یادداشت بیش از حد طولانی است."
            })

        profile, _ = CustomerProfile.objects.get_or_create(
            user=customer
        )

        profile = CustomerProfile.objects.select_for_update().get(
            pk=profile.pk
        )

        application.status = new_status
        application.review_note = review_note.strip()

        if new_status == PartnerApplication.Status.PENDING:
            application.reviewed_by = None
            application.reviewed_at = None
        else:
            application.reviewed_by = request.user
            application.reviewed_at = timezone.now()

        application.save(update_fields=[
            "status",
            "review_note",
            "reviewed_by",
            "reviewed_at",
            "updated_at",
        ])

        latest_application = (
            PartnerApplication.objects
            .filter(customer=customer)
            .order_by("-created_at", "-pk")
            .first()
        )

        if latest_application is not None:
            profile.business_name = latest_application.business_name
            profile.national_id = latest_application.national_id
            profile.business_license_number = (
                latest_application.business_license_number
            )
            profile.business_phone = latest_application.phone
            profile.province = latest_application.province
            profile.city = latest_application.city

            if (
                profile.partner_status
                != CustomerProfile.PartnerStatus.SUSPENDED
            ):
                if (
                    latest_application.status
                    == PartnerApplication.Status.APPROVED
                ):
                    profile.partner_status = (
                        CustomerProfile.PartnerStatus.APPROVED
                    )
                    profile.account_type = (
                        CustomerProfile.AccountType.WHOLESALE
                    )

                elif (
                    latest_application.status
                    == PartnerApplication.Status.REJECTED
                ):
                    profile.partner_status = (
                        CustomerProfile.PartnerStatus.REJECTED
                    )
                    profile.account_type = (
                        CustomerProfile.AccountType.RETAIL
                    )

                else:
                    profile.partner_status = (
                        CustomerProfile.PartnerStatus.PENDING
                    )
                    profile.account_type = (
                        CustomerProfile.AccountType.RETAIL
                    )
            else:
                profile.account_type = (
                    CustomerProfile.AccountType.RETAIL
                )

            profile.save(update_fields=[
                "business_name",
                "national_id",
                "business_license_number",
                "business_phone",
                "province",
                "city",
                "partner_status",
                "account_type",
                "updated_at",
            ])

        return Response({
            "success": True,
            "message": "وضعیت درخواست همکاری ثبت شد.",
            "application": self.get_serializer(application).data,
        }, status=status.HTTP_200_OK)
