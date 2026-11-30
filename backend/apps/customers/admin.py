
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from .models import (
    CustomerProfile,
    CustomerAddress,
    PartnerApplication,
)


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):

    list_display = (
        "user",
        "account_type",
        "partner_status",
        "is_verified",
        "created_at",
    )

    list_filter = (
        "account_type",
        "partner_status",
        "is_verified",
    )

    search_fields = (
        "user__username",
        "user__email",
        "business_name",
        "national_id",
    )

    readonly_fields = (
        "id",
        "created_at",
        "updated_at",
    )

    list_select_related = ("user",)
    ordering = ("-created_at",)


@admin.register(CustomerAddress)
class CustomerAddressAdmin(admin.ModelAdmin):

    list_display = (
        "title",
        "customer",
        "recipient_name",
        "city",
        "province",
        "is_default",
    )

    list_filter = (
        "province",
        "city",
        "is_default",
    )

    search_fields = (
        "customer__username",
        "recipient_name",
        "recipient_phone",
        "postal_code",
    )

    list_select_related = ("customer",)
    ordering = ("-is_default", "-created_at")

    readonly_fields = (
        "id",
        "created_at",
        "updated_at",
    )


@admin.register(PartnerApplication)
class PartnerApplicationAdmin(admin.ModelAdmin):

    list_display = (
        "business_name",
        "owner_name",
        "phone",
        "city",
        "status",
        "created_at",
        "reviewed_by",
    )

    list_filter = (
        "status",
        "province",
        "created_at",
    )

    search_fields = (
        "business_name",
        "owner_name",
        "phone",
        "national_id",
        "customer__username",
    )

    readonly_fields = (
        "id",
        "created_at",
        "updated_at",
        "reviewed_by",
        "reviewed_at",
    )

    list_select_related = (
        "customer",
        "reviewed_by",
    )

    date_hierarchy = "created_at"
    ordering = ("-created_at",)

    fieldsets = (
        ("اطلاعات متقاضی", {
            "fields": (
                "customer",
                "owner_name",
                "phone",
                "national_id",
            )
        }),
        ("اطلاعات کسب‌وکار", {
            "fields": (
                "business_name",
                "business_license_number",
                "province",
                "city",
                "business_address",
                "description",
            )
        }),
        ("بررسی درخواست", {
            "fields": (
                "status",
                "review_note",
                "reviewed_by",
                "reviewed_at",
            )
        }),
    )

    def get_readonly_fields(self, request, obj=None):
        fields = list(
            super().get_readonly_fields(request, obj)
        )

        if obj is not None:
            fields.append("customer")

        return tuple(fields)

    @transaction.atomic
    def save_model(self, request, obj, form, change):
        User = get_user_model()

        # ابتدا حساب مشتری قفل می‌شود تا عملیات مربوط
        # به درخواست‌های او به ترتیب انجام شوند.
        customer = User.objects.select_for_update().get(
            pk=obj.customer_id
        )

        obj.customer = customer

        old_status = None

        if change:
            old_application = (
                PartnerApplication.objects
                .select_for_update()
                .filter(pk=obj.pk)
                .first()
            )

            if old_application is not None:
                old_status = old_application.status

        status_changed = (
            not change or old_status != obj.status
        )

        if status_changed:
            if obj.status == PartnerApplication.Status.PENDING:
                obj.reviewed_by = None
                obj.reviewed_at = None
            else:
                obj.reviewed_by = request.user
                obj.reviewed_at = timezone.now()

        super().save_model(
            request,
            obj,
            form,
            change,
        )

        # وضعیت پروفایل بر اساس جدیدترین درخواست تعیین می‌شود.
        latest_application = (
            PartnerApplication.objects
            .filter(customer=customer)
            .order_by("-created_at", "-pk")
            .first()
        )

        if latest_application is None:
            return

        profile, _ = CustomerProfile.objects.get_or_create(
            user=customer
        )

        profile = (
            CustomerProfile.objects
            .select_for_update()
            .get(pk=profile.pk)
        )

        # اطلاعات کسب‌وکار با آخرین درخواست هماهنگ می‌شود.
        profile.business_name = latest_application.business_name
        profile.national_id = latest_application.national_id
        profile.business_license_number = (
            latest_application.business_license_number
        )
        profile.business_phone = latest_application.phone
        profile.province = latest_application.province
        profile.city = latest_application.city

        # تعلیق دستی حساب با بررسی درخواست بازنویسی نمی‌شود.
        if (
            profile.partner_status
            != CustomerProfile.PartnerStatus.SUSPENDED
        ):
            latest_status = latest_application.status

            if latest_status == PartnerApplication.Status.APPROVED:
                profile.partner_status = (
                    CustomerProfile.PartnerStatus.APPROVED
                )
                profile.account_type = (
                    CustomerProfile.AccountType.WHOLESALE
                )

            elif latest_status == PartnerApplication.Status.REJECTED:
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

        profile.save(
            update_fields=(
                "business_name",
                "national_id",
                "business_license_number",
                "business_phone",
                "province",
                "city",
                "partner_status",
                "account_type",
                "updated_at",
            )
        )
