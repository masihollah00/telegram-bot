
from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.test import TestCase, SimpleTestCase

from rest_framework import serializers

from .models import (
    CustomerProfile,
    CustomerAddress,
    PartnerApplication,
)

from .serializers import (
    normalize_phone,
    CustomerProfileSerializer,
    CustomerAddressSerializer,
    PartnerApplicationSerializer,
)


class PhoneNormalizationTests(SimpleTestCase):

    def test_normal_phone(self):
        self.assertEqual(
            normalize_phone("09123456789"),
            "09123456789",
        )

    def test_persian_digits(self):
        self.assertEqual(
            normalize_phone("۰۹۱۲۳۴۵۶۷۸۹"),
            "09123456789",
        )

    def test_arabic_digits(self):
        self.assertEqual(
            normalize_phone("٠٩١٢٣٤٥٦٧٨٩"),
            "09123456789",
        )

    def test_international_phone(self):
        self.assertEqual(
            normalize_phone("+491234567890"),
            "+491234567890",
        )

    def test_separators_are_removed(self):
        self.assertEqual(
            normalize_phone("0912-345-6789"),
            "09123456789",
        )

    def test_letters_are_rejected(self):
        with self.assertRaises(serializers.ValidationError):
            normalize_phone("09123ABC789")

    def test_multiple_plus_signs_are_rejected(self):
        with self.assertRaises(serializers.ValidationError):
            normalize_phone("++491234567890")

    def test_plus_in_middle_is_rejected(self):
        with self.assertRaises(serializers.ValidationError):
            normalize_phone("0912+3456789")

    def test_invalid_length_is_rejected(self):
        with self.assertRaises(serializers.ValidationError):
            normalize_phone("123")


class CustomerProfileTests(TestCase):

    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(
            username="customer_test",
            password="Test-password-123!",
        )

    def test_profile_creation(self):
        profile = CustomerProfile.objects.create(
            user=self.user,
        )

        self.assertEqual(
            profile.account_type,
            CustomerProfile.AccountType.RETAIL,
        )

        self.assertEqual(
            profile.partner_status,
            CustomerProfile.PartnerStatus.NONE,
        )

    def test_profile_serializer_fields_are_read_only(self):
        profile = CustomerProfile.objects.create(
            user=self.user,
        )

        serializer = CustomerProfileSerializer(
            instance=profile,
        )

        self.assertIn("username", serializer.data)
        self.assertIn("account_type", serializer.data)

        self.assertEqual(
            serializer.data["username"],
            self.user.username,
        )


class CustomerAddressTests(TestCase):

    def setUp(self):
        User = get_user_model()

        self.user = User.objects.create_user(
            username="address_customer",
            password="Test-password-123!",
        )

    def get_address_payload(self):
        return {
            "title": "خانه",
            "recipient_name": "مشتری آزمایشی",
            "recipient_phone": "۰۹۱۲۳۴۵۶۷۸۹",
            "province": "تهران",
            "city": "تهران",
            "postal_code": "۱۲۳۴۵۶۷۸۹۰",
            "address": "نشانی آزمایشی",
            "is_default": True,
        }

    def test_valid_address(self):
        serializer = CustomerAddressSerializer(
            data=self.get_address_payload(),
        )

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

        self.assertEqual(
            serializer.validated_data["recipient_phone"],
            "09123456789",
        )

        self.assertEqual(
            serializer.validated_data["postal_code"],
            "1234567890",
        )

    def test_invalid_phone_is_rejected(self):
        payload = self.get_address_payload()
        payload["recipient_phone"] = "invalid"

        serializer = CustomerAddressSerializer(data=payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("recipient_phone", serializer.errors)

    def test_non_numeric_postal_code_is_rejected(self):
        payload = self.get_address_payload()
        payload["postal_code"] = "12ABC"

        serializer = CustomerAddressSerializer(data=payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("postal_code", serializer.errors)

    def test_short_postal_code_is_rejected(self):
        payload = self.get_address_payload()
        payload["postal_code"] = "123456789"

        serializer = CustomerAddressSerializer(data=payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("postal_code", serializer.errors)

    def test_long_postal_code_is_rejected(self):
        payload = self.get_address_payload()
        payload["postal_code"] = "12345678901"

        serializer = CustomerAddressSerializer(data=payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("postal_code", serializer.errors)

    def test_persian_postal_code_is_normalized(self):
        payload = self.get_address_payload()

        serializer = CustomerAddressSerializer(data=payload)

        self.assertTrue(serializer.is_valid(), serializer.errors)
        self.assertEqual(
            serializer.validated_data["postal_code"],
            "1234567890",
        )

    def test_empty_title_is_rejected(self):
        payload = self.get_address_payload()
        payload["title"] = "   "

        serializer = CustomerAddressSerializer(data=payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("title", serializer.errors)

    def test_only_one_default_address_remains(self):
        first = CustomerAddress.objects.create(
            customer=self.user,
            title="آدرس اول",
            recipient_name="مشتری",
            recipient_phone="09123456789",
            province="تهران",
            city="تهران",
            postal_code="1234567890",
            address="نشانی اول",
            is_default=True,
        )

        second = CustomerAddress.objects.create(
            customer=self.user,
            title="آدرس دوم",
            recipient_name="مشتری",
            recipient_phone="09123456789",
            province="تهران",
            city="تهران",
            postal_code="1234567890",
            address="نشانی دوم",
            is_default=True,
        )

        first.refresh_from_db()

        self.assertFalse(first.is_default)
        self.assertTrue(second.is_default)


class PartnerApplicationTests(TestCase):

    def setUp(self):
        User = get_user_model()

        self.user = User.objects.create_user(
            username="partner_customer",
            password="Test-password-123!",
        )

        self.request = SimpleNamespace(
            user=self.user,
        )

    def get_payload(self):
        return {
            "business_name": "فروشگاه آزمایشی",
            "owner_name": "مالک آزمایشی",
            "phone": "۰۹۱۲۳۴۵۶۷۸۹",
            "national_id": "1234567890",
            "business_license_number": "",
            "province": "تهران",
            "city": "تهران",
            "business_address": "نشانی آزمایشی",
            "description": "توضیحات آزمایشی",
        }

    def make_serializer(self, payload=None):
        return PartnerApplicationSerializer(
            data=payload or self.get_payload(),
            context={"request": self.request},
        )

    def test_valid_application(self):
        serializer = self.make_serializer()

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

        self.assertEqual(
            serializer.validated_data["phone"],
            "09123456789",
        )

    def test_persian_national_id_is_normalized(self):
        payload = self.get_payload()
        payload["national_id"] = "۱۲۳۴۵۶۷۸۹۰"

        serializer = self.make_serializer(payload)

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

        self.assertEqual(
            serializer.validated_data["national_id"],
            "1234567890",
        )

    def test_invalid_national_id_letters_are_rejected(self):
        payload = self.get_payload()
        payload["national_id"] = "ABC123"

        serializer = self.make_serializer(payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("national_id", serializer.errors)

    def test_short_national_id_is_rejected(self):
        payload = self.get_payload()
        payload["national_id"] = "123456789"

        serializer = self.make_serializer(payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("national_id", serializer.errors)

    def test_long_national_id_is_rejected(self):
        payload = self.get_payload()
        payload["national_id"] = "12345678901"

        serializer = self.make_serializer(payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("national_id", serializer.errors)

    def test_empty_business_name_is_rejected(self):
        payload = self.get_payload()
        payload["business_name"] = "   "

        serializer = self.make_serializer(payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("business_name", serializer.errors)

    def test_pending_application_blocks_duplicate(self):
        PartnerApplication.objects.create(
            customer=self.user,
            **self.get_payload(),
        )

        serializer = self.make_serializer()

        self.assertFalse(serializer.is_valid())
        self.assertIn(
            "non_field_errors",
            serializer.errors,
        )

    def test_application_creation_updates_profile(self):
        serializer = self.make_serializer()

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

        application = serializer.save()

        profile = CustomerProfile.objects.get(
            user=self.user,
        )

        self.assertEqual(
            application.status,
            PartnerApplication.Status.PENDING,
        )

        self.assertEqual(
            profile.partner_status,
            CustomerProfile.PartnerStatus.PENDING,
        )

        self.assertEqual(
            profile.business_name,
            application.business_name,
        )

        self.assertEqual(
            profile.national_id,
            application.national_id,
        )

        self.assertEqual(
            profile.business_phone,
            application.phone,
        )

    def test_national_id_is_not_returned(self):
        application = PartnerApplication.objects.create(
            customer=self.user,
            **self.get_payload(),
        )

        serializer = PartnerApplicationSerializer(
            instance=application,
        )

        self.assertNotIn(
            "national_id",
            serializer.data,
        )

    def test_status_is_read_only(self):
        payload = self.get_payload()
        payload["status"] = "approved"

        serializer = self.make_serializer(payload)

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

        self.assertNotIn(
            "status",
            serializer.validated_data,
        )
