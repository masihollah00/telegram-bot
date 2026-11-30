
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

    def test_profile_serializer_contains_username(self):
        profile = CustomerProfile.objects.create(
            user=self.user,
        )

        serializer = CustomerProfileSerializer(
            instance=profile,
        )

        self.assertIn("username", serializer.data)
        self.assertEqual(
            serializer.data["username"],
            self.user.username,
        )

    def test_profile_sensitive_fields_are_read_only(self):
        profile = CustomerProfile.objects.create(
            user=self.user,
        )

        serializer = CustomerProfileSerializer(
            instance=profile,
            data={
                "account_type": "wholesale",
                "partner_status": "approved",
                "is_verified": True,
            },
            partial=True,
        )

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

        serializer.save()
        profile.refresh_from_db()

        self.assertEqual(
            profile.account_type,
            CustomerProfile.AccountType.RETAIL,
        )

        self.assertEqual(
            profile.partner_status,
            CustomerProfile.PartnerStatus.NONE,
        )

        self.assertFalse(profile.is_verified)


class CustomerAddressTests(TestCase):

    def setUp(self):
        User = get_user_model()

        self.user = User.objects.create_user(
            username="address_customer",
            password="Test-password-123!",
        )

        self.other_user = User.objects.create_user(
            username="other_address_customer",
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

    def create_address(self, customer, title, is_default=False):
        return CustomerAddress.objects.create(
            customer=customer,
            title=title,
            recipient_name="مشتری آزمایشی",
            recipient_phone="09123456789",
            province="تهران",
            city="تهران",
            postal_code="1234567890",
            address="نشانی آزمایشی",
            is_default=is_default,
        )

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
        serializer = CustomerAddressSerializer(
            data=self.get_address_payload(),
        )

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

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

    def test_empty_recipient_name_is_rejected(self):
        payload = self.get_address_payload()
        payload["recipient_name"] = "   "

        serializer = CustomerAddressSerializer(data=payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("recipient_name", serializer.errors)

    def test_only_one_default_address_remains(self):
        first = self.create_address(
            self.user,
            "آدرس اول",
            is_default=True,
        )

        second = self.create_address(
            self.user,
            "آدرس دوم",
            is_default=True,
        )

        first.refresh_from_db()
        second.refresh_from_db()

        self.assertFalse(first.is_default)
        self.assertTrue(second.is_default)

        self.assertEqual(
            CustomerAddress.objects.filter(
                customer=self.user,
                is_default=True,
            ).count(),
            1,
        )

    def test_changing_default_address_clears_previous_default(self):
        first = self.create_address(
            self.user,
            "آدرس اول",
            is_default=True,
        )

        second = self.create_address(
            self.user,
            "آدرس دوم",
            is_default=False,
        )

        serializer = CustomerAddressSerializer(
            instance=second,
            data={"is_default": True},
            partial=True,
        )

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

        serializer.save()

        first.refresh_from_db()
        second.refresh_from_db()

        self.assertFalse(first.is_default)
        self.assertTrue(second.is_default)

    def test_default_address_is_scoped_to_customer(self):
        first = self.create_address(
            self.user,
            "آدرس مشتری اول",
            is_default=True,
        )

        second = self.create_address(
            self.other_user,
            "آدرس مشتری دوم",
            is_default=True,
        )

        first.refresh_from_db()
        second.refresh_from_db()

        self.assertTrue(first.is_default)
        self.assertTrue(second.is_default)

    def test_address_customer_is_not_writable_through_serializer(self):
        payload = self.get_address_payload()
        payload["customer"] = self.other_user.pk

        serializer = CustomerAddressSerializer(data=payload)

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

        self.assertNotIn(
            "customer",
            serializer.validated_data,
        )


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
            data=payload if payload is not None else self.get_payload(),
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

    def test_empty_owner_name_is_rejected(self):
        payload = self.get_payload()
        payload["owner_name"] = "   "

        serializer = self.make_serializer(payload)

        self.assertFalse(serializer.is_valid())
        self.assertIn("owner_name", serializer.errors)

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

    def test_national_id_is_not_returned_to_customer(self):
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

    def test_unauthenticated_request_is_rejected(self):
        request = SimpleNamespace(
            user=SimpleNamespace(is_authenticated=False),
        )

        serializer = PartnerApplicationSerializer(
            data=self.get_payload(),
            context={"request": request},
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn(
            "non_field_errors",
            serializer.errors,
        )

    def test_missing_request_context_is_rejected(self):
        serializer = PartnerApplicationSerializer(
            data=self.get_payload(),
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn(
            "non_field_errors",
            serializer.errors,
        )
