
from django.db import transaction
from django.utils import timezone

from rest_framework.exceptions import ValidationError

from apps.products.models import Product

from .models import Order, OrderStatusHistory


ALLOWED_TRANSITIONS = {
    Order.Status.PENDING: {
        Order.Status.CONFIRMED,
        Order.Status.CANCELLED,
    },
    Order.Status.CONFIRMED: {
        Order.Status.PROCESSING,
        Order.Status.CANCELLED,
    },
    Order.Status.PROCESSING: {
        Order.Status.SHIPPED,
        Order.Status.CANCELLED,
    },
    Order.Status.SHIPPED: {
        Order.Status.DELIVERED,
    },
    Order.Status.DELIVERED: set(),
    Order.Status.CANCELLED: set(),
    Order.Status.REFUNDED: set(),
}


def _get_locked_order(order_id):
    try:
        return Order.objects.select_for_update().get(id=order_id)
    except Order.DoesNotExist:
        raise ValidationError({
            "order": "سفارش موردنظر پیدا نشد."
        })


def _restore_order_stock_locked(order):
    """
    بازگرداندن موجودی در همان تراکنش لغو سفارش.
    این تابع فقط از change_order_status فراخوانی می‌شود.
    """

    items = list(
        order.items.all().order_by("product_id")
    )

    if not items:
        raise ValidationError({
            "items": "سفارش فاقد محصولات قابل بازگردانی است."
        })

    product_ids = list({
        item.product_id for item in items
    })

    products = list(
        Product.objects
        .select_for_update()
        .filter(id__in=product_ids)
        .order_by("id")
    )

    product_map = {
        product.id: product
        for product in products
    }

    if len(product_map) != len(product_ids):
        raise ValidationError({
            "products": "یکی از محصولات سفارش پیدا نشد."
        })

    quantities = {}

    for item in items:
        quantities[item.product_id] = (
            quantities.get(item.product_id, 0)
            + item.quantity
        )

    for product_id, quantity in quantities.items():
        product = product_map[product_id]

        product.stock_quantity += quantity

        product.save(
            update_fields=[
                "stock_quantity",
                "availability",
                "updated_at",
            ]
        )


@transaction.atomic
def reserve_order_stock(order_id):
    """
    موجودی در OrderCreateSerializer و هنگام ثبت سفارش
    رزرو و از انبار کسر می‌شود.

    این تابع عمداً موجودی را دوباره کم نمی‌کند.
    """

    order = _get_locked_order(order_id)

    if order.status not in (
        Order.Status.PENDING,
        Order.Status.CONFIRMED,
    ):
        raise ValidationError({
            "status": "وضعیت سفارش اجازه بررسی رزرو را نمی‌دهد."
        })

    if not order.items.exists():
        raise ValidationError({
            "items": "سفارش فاقد محصول است."
        })

    raise ValidationError({
        "stock": (
            "موجودی این سفارش هنگام ثبت سفارش رزرو شده است؛ "
            "رزرو مجدد مجاز نیست."
        )
    })


@transaction.atomic
def restore_order_stock(order_id):
    """
    بازگرداندن مستقل موجودی ممنوع است.
    بازگشت موجودی باید فقط هنگام انتقال سفارش به لغوشده
    و در همان تراکنش انجام شود.
    """

    raise ValidationError({
        "stock": (
            "بازگرداندن مستقل موجودی مجاز نیست. "
            "از change_order_status برای لغو سفارش استفاده کنید."
        )
    })


@transaction.atomic
def change_order_status(
    order_id,
    new_status,
    changed_by=None,
    description="",
):
    """
    تغییر وضعیت سفارش، ثبت تاریخچه و مدیریت موجودی
    در یک تراکنش اتمیک.
    """

    if not isinstance(new_status, str) or not new_status:
        raise ValidationError({
            "status": "وضعیت جدید سفارش معتبر نیست."
        })

    if not isinstance(description, str):
        raise ValidationError({
            "description": "توضیحات معتبر نیست."
        })

    if len(description) > 2000:
        raise ValidationError({
            "description": "توضیحات بیش از حد طولانی است."
        })

    order = _get_locked_order(order_id)

    valid_statuses = {
        value for value, label in Order.Status.choices
    }

    if new_status not in valid_statuses:
        raise ValidationError({
            "status": "وضعیت سفارش معتبر نیست."
        })

    old_status = order.status

    if new_status == old_status:
        return order

    allowed = ALLOWED_TRANSITIONS.get(old_status, set())

    if new_status not in allowed:
        raise ValidationError({
            "status": "تغییر وضعیت سفارش از این مرحله مجاز نیست."
        })

    # سفارش پرداخت‌شده یا در انتظار پرداخت نباید
    # بدون تعیین تکلیف پرداخت لغو شود.
    if new_status == Order.Status.CANCELLED:
        if order.payment_status not in (
            Order.PaymentStatus.UNPAID,
            Order.PaymentStatus.FAILED,
        ):
            raise ValidationError({
                "payment_status": (
                    "لغو خودکار این سفارش به دلیل وضعیت پرداخت "
                    "مجاز نیست. ابتدا وضعیت پرداخت و بازپرداخت "
                    "باید تعیین تکلیف شود."
                )
            })

        # بازگشت موجودی قبل از تغییر وضعیت؛
        # هر خطا باعث Rollback کل تراکنش خواهد شد.
        _restore_order_stock_locked(order)

    now = timezone.now()

    update_fields = [
        "status",
        "updated_at",
    ]

    order.status = new_status

    if new_status == Order.Status.CONFIRMED:
        order.confirmed_at = now
        update_fields.append("confirmed_at")

    elif new_status == Order.Status.SHIPPED:
        order.shipped_at = now
        update_fields.append("shipped_at")

    elif new_status == Order.Status.DELIVERED:
        order.delivered_at = now
        update_fields.append("delivered_at")

    elif new_status == Order.Status.CANCELLED:
        order.cancelled_at = now
        update_fields.append("cancelled_at")

    order.save(update_fields=update_fields)

    if new_status == Order.Status.CANCELLED:
        if not description.strip():
            description = (
                "سفارش لغو شد و موجودی محصولات "
                "به انبار بازگردانده شد."
            )

    OrderStatusHistory.objects.create(
        order=order,
        old_status=old_status,
        new_status=new_status,
        description=description,
        changed_by=changed_by,
    )

    return order
