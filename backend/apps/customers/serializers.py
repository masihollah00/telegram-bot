from django.db import transaction
from rest_framework import serializers

from .models import (
    CustomerProfile,
    CustomerAddress,
    PartnerApplication,
)


PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩"
ASCII_DIGITS = "01234567890123456789"


def normalize_digits(value):
    return str(value).translate(
        str.maketrans(PERSIAN_DIGITS, ASCII_DIGITS)
    )


def normalize_phone(value):
    value = normalize_digits(value)

    for char in (" ", "-", "(", ")", "."):
        value = value.replace(char, "")

    if value.count("+") > 1:
        raise serializers.ValidationError(
            "شماره تماس معتبر نیست."
        )

    if "+" in value and not value.startswith("+"):
        raise serializers.ValidationError(
            "علامت کشور باید ابتدای شماره باشد."
        )

    digits = value[1:] if value.startswith("+") else value

    if not digits.isascii() or not digits.isdigit():
        raise serializers.ValidationError(
            "شماره تماس فقط باید شامل اعداد باشد."
        )

    if not 10 <= len(digits) <= 15:
        raise serializers.ValidationError(
            "طول شماره تماس معتبر نیست."
        )

    return value


class CustomerProfileSerializer(serializers.ModelSerializer):

    username = serializers.CharField(
        source="user.username",
        read_only=True,
    )

    class Meta:
        model = CustomerProfile

        fields = (
            "id",
            "username",
            "account_type",
            "partner_status",
            "business_name",
            "province",
            "city",
            "is_verified",
            "created_at",
        )

        read_only_fields = fields


class CustomerAddressSerializer(serializers.ModelSerializer):

    class Meta:
        model = CustomerAddress

        fields = (
            "id",
            "title",
            "recipient_name",
            "recipient_phone",
            "province",
            "city",
            "postal_code",
            "address",
            "is_default",
            "created_at",
            "updated_at",
        )

        read_only_fields = (
            "id",
            "created_at",
            "updated_at",
        )

    def validate_recipient_phone(self, value):
        return normalize_phone(value)

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "عنوان آدرس الزامی است."
            )

        return value

    def validate_recipient_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "نام گیرنده الزامی است."
            )

        return value

    def validate_postal_code(self, value):
        value = normalize_digits(value).strip()

        if not value.isascii() or not value.isdigit():
            raise serializers.ValidationError(
                "کد پستی باید فقط شامل عدد باشد."
            )

        if len(value) != 10:
            raise serializers.ValidationError(
                "کد پستی باید دقیقاً ۱۰ رقم باشد."
            )

        return value


class PartnerApplicationSerializer(
    serializers.ModelSerializer
):

    national_id = serializers.CharField(
        write_only=True,
        max_length=20,
    )

    class Meta:
        model = PartnerApplication

        fields = (
            "id",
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
            "reviewed_at",
            "created_at",
        )

        read_only_fields = (
            "id",
            "status",
            "review_note",
            "reviewed_at",
            "created_at",
        )

    def validate_business_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "نام کسب‌وکار الزامی است."
            )

        return value

    def validate_owner_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "نام مالک الزامی است."
            )

        return value

    def validate_phone(self, value):
        return normalize_phone(value)

    def validate_national_id(self, value):
        value = normalize_digits(value).strip()

        if not value.isascii() or not value.isdigit():
            raise serializers.ValidationError(
                "کد ملی باید فقط شامل عدد باشد."
            )

        if len(value) != 10:
            raise serializers.ValidationError(
                "کد ملی باید دقیقاً ۱۰ رقم باشد."
            )

        return value

    def validate(self, attrs):
        request = self.context.get("request")

        if (
            not request
            or not request.user.is_authenticated
        ):
            raise serializers.ValidationError(
                "برای ثبت درخواست باید وارد حساب شوید."
            )

        if self.instance is None:
            has_pending = PartnerApplication.objects.filter(
                customer=request.user,
                status=PartnerApplication.Status.PENDING,
            ).exists()

            if has_pending:
                raise serializers.ValidationError(
                    "شما یک درخواست همکاری در حال بررسی دارید."
                )

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        request = self.context["request"]
        user = request.user

        # قفل حساب برای جلوگیری از درخواست‌های هم‌زمان
        type(user).objects.select_for_update().get(
            pk=user.pk
        )

        has_pending = PartnerApplication.objects.filter(
            customer=user,
            status=PartnerApplication.Status.PENDING,
        ).exists()

        if has_pending:
            raise serializers.ValidationError(
                "شما یک درخواست همکاری در حال بررسی دارید."
            )

        profile, _ = CustomerProfile.objects.get_or_create(
            user=user,
        )

        application = PartnerApplication.objects.create(
            customer=user,
            status=PartnerApplication.Status.PENDING,
            **validated_data,
        )

        profile.partner_status = (
            CustomerProfile.PartnerStatus.PENDING
        )

        profile.business_name = application.business_name
        profile.national_id = application.national_id
        profile.business_license_number = (
            application.business_license_number
        )
        profile.business_phone = application.phone
        profile.province = application.province
        profile.city = application.city

        profile.save(
            update_fields=[
                "partner_status",
                "business_name",
                "national_id",
                "business_license_number",
                "business_phone",
                "province",
                "city",
                "updated_at",
            ]
        )

        return application
