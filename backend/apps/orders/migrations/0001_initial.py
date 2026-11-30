# Initial migration for JALALI COSMETICS orders.

import uuid

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import migrations, models
import django.db.models.deletion
import django.db.models.expressions
from django.db.models import Q
import django.utils.timezone


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("jalali_products", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="Order",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("order_number", models.CharField(db_index=True, max_length=32, unique=True)),
                ("customer_type", models.CharField(
                    choices=[("registered", "مشتری دارای حساب"), ("guest", "خرید مهمان")],
                    db_index=True,
                    default="registered",
                    max_length=20,
                )),
                ("guest_tracking_token_hash", models.CharField(blank=True, db_index=True, max_length=64)),
                ("status", models.CharField(
                    choices=[
                        ("pending", "در انتظار بررسی"),
                        ("confirmed", "تأیید شده"),
                        ("processing", "در حال آماده‌سازی"),
                        ("shipped", "ارسال شده"),
                        ("delivered", "تحویل شده"),
                        ("cancelled", "لغو شده"),
                        ("refunded", "مرجوع شده"),
                    ],
                    db_index=True,
                    default="pending",
                    max_length=20,
                )),
                ("payment_status", models.CharField(
                    choices=[
                        ("unpaid", "پرداخت نشده"),
                        ("pending", "در انتظار پرداخت"),
                        ("paid", "پرداخت شده"),
                        ("failed", "ناموفق"),
                        ("refunded", "بازپرداخت شده"),
                    ],
                    db_index=True,
                    default="unpaid",
                    max_length=20,
                )),
                ("subtotal", models.PositiveBigIntegerField(default=0)),
                ("discount_amount", models.PositiveBigIntegerField(default=0)),
                ("shipping_amount", models.PositiveBigIntegerField(default=0)),
                ("tax_amount", models.PositiveBigIntegerField(default=0)),
                ("total_amount", models.PositiveBigIntegerField(default=0)),
                ("currency", models.CharField(default="IRT", max_length=8)),
                ("customer_name", models.CharField(max_length=160)),
                ("customer_phone", models.CharField(max_length=20)),
                ("customer_email", models.EmailField(blank=True, max_length=254)),
                ("province", models.CharField(max_length=100)),
                ("city", models.CharField(max_length=100)),
                ("postal_code", models.CharField(max_length=20)),
                ("shipping_address", models.TextField()),
                ("customer_note", models.TextField(blank=True)),
                ("admin_note", models.TextField(blank=True)),
                ("tracking_code", models.CharField(blank=True, db_index=True, max_length=100)),
                ("placed_at", models.DateTimeField(default=django.utils.timezone.now)),
                ("confirmed_at", models.DateTimeField(blank=True, null=True)),
                ("shipped_at", models.DateTimeField(blank=True, null=True)),
                ("delivered_at", models.DateTimeField(blank=True, null=True)),
                ("cancelled_at", models.DateTimeField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("customer", models.ForeignKey(
                    blank=True,
                    null=True,
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name="jalali_orders",
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
            options={
                "ordering": ["-created_at"],
                "indexes": [
                    models.Index(fields=["status", "created_at"], name="jal_order_status_date_idx"),
                    models.Index(fields=["customer", "created_at"], name="jal_order_customer_date_idx"),
                    models.Index(fields=["payment_status", "created_at"], name="jal_order_payment_date_idx"),
                    models.Index(fields=["customer_type", "created_at"], name="jal_order_type_date_idx"),
                ],
                "constraints": [
                    models.CheckConstraint(
                        condition=(
                            Q(customer_type="guest", customer__isnull=True)
                            | Q(customer_type="registered", customer__isnull=False)
                        ),
                        name="jal_order_customer_type_valid",
                    ),
                ],
            },
        ),

        migrations.CreateModel(
            name="OrderItem",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("product_name", models.CharField(max_length=250)),
                ("product_sku", models.CharField(max_length=100)),
                ("quantity", models.PositiveIntegerField(validators=[MinValueValidator(1)])),
                ("unit_price", models.PositiveBigIntegerField()),
                ("discount_amount", models.PositiveBigIntegerField(default=0)),
                ("line_total", models.PositiveBigIntegerField(default=0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("order", models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name="items",
                    to="jalali_orders.order",
                )),
                ("product", models.ForeignKey(
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name="order_items",
                    to="jalali_products.product",
                )),
            ],
            options={
                "ordering": ["created_at"],
            },
        ),

        migrations.CreateModel(
            name="OrderStatusHistory",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("old_status", models.CharField(blank=True, max_length=20)),
                ("new_status", models.CharField(max_length=20)),
                ("description", models.TextField(blank=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("changed_by", models.ForeignKey(
                    blank=True,
                    null=True,
                    on_delete=django.db.models.deletion.SET_NULL,
                    related_name="jalali_order_status_changes",
                    to=settings.AUTH_USER_MODEL,
                )),
                ("order", models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name="status_history",
                    to="jalali_orders.order",
                )),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
    ]
