
from datetime import datetime, time, timedelta

from django.db.models import Count, Q, Sum
from django.utils import timezone

from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.products.models import Product
from apps.orders.models import Order
from apps.customers.models import PartnerApplication

from .throttles import AdminUserRateThrottle


class AdminDashboardView(APIView):
    """
    داشبورد مدیریتی JALALI COSMETICS

    - آمار محصولات و موجودی
    - آمار سفارش‌ها
    - آمار پرداخت‌ها و بازپرداخت‌ها
    - درخواست‌های عمده‌فروشی
    - سفارش‌های اخیر
    - هشدار موجودی کم

    دسترسی فقط برای مدیر احراز هویت‌شده مجاز است.
    """

    permission_classes = [IsAdminUser]
    throttle_classes = [AdminUserRateThrottle]

    LOW_STOCK_THRESHOLD = 5
    RECENT_ORDERS_LIMIT = 10
    LOW_STOCK_LIMIT = 10

    def get(self, request):
        now = timezone.now()
        current_timezone = timezone.get_current_timezone()

        # -------------------------------------------------
        # DATE RANGES
        # -------------------------------------------------

        local_today = timezone.localdate()

        today_start = timezone.make_aware(
            datetime.combine(local_today, time.min),
            current_timezone,
        )

        tomorrow_start = today_start + timedelta(days=1)

        month_start = timezone.make_aware(
            datetime.combine(
                local_today.replace(day=1),
                time.min,
            ),
            current_timezone,
        )

        seven_days_ago = now - timedelta(days=7)
        thirty_days_ago = now - timedelta(days=30)

        # -------------------------------------------------
        # PRODUCTS
        # -------------------------------------------------

        products = Product.objects.all()

        product_stats = products.aggregate(
            total=Count("id"),

            active=Count(
                "id",
                filter=Q(is_active=True),
            ),

            inactive=Count(
                "id",
                filter=Q(is_active=False),
            ),

            in_stock=Count(
                "id",
                filter=Q(
                    is_active=True,
                    stock_quantity__gt=0,
                ),
            ),

            out_of_stock=Count(
                "id",
                filter=Q(
                    is_active=True,
                    stock_quantity=0,
                ),
            ),

            low_stock=Count(
                "id",
                filter=Q(
                    is_active=True,
                    stock_quantity__gt=0,
                    stock_quantity__lte=self.LOW_STOCK_THRESHOLD,
                ),
            ),

            featured=Count(
                "id",
                filter=Q(
                    is_active=True,
                    is_featured=True,
                ),
            ),
        )

        # -------------------------------------------------
        # ORDERS
        # -------------------------------------------------

        orders = Order.objects.all()

        order_stats = orders.aggregate(
            total=Count("id"),

            today=Count(
                "id",
                filter=Q(
                    created_at__gte=today_start,
                    created_at__lt=tomorrow_start,
                ),
            ),

            last_seven_days=Count(
                "id",
                filter=Q(
                    created_at__gte=seven_days_ago,
                ),
            ),

            last_thirty_days=Count(
                "id",
                filter=Q(
                    created_at__gte=thirty_days_ago,
                ),
            ),

            pending=Count(
                "id",
                filter=Q(status=Order.Status.PENDING),
            ),

            confirmed=Count(
                "id",
                filter=Q(status=Order.Status.CONFIRMED),
            ),

            processing=Count(
                "id",
                filter=Q(status=Order.Status.PROCESSING),
            ),

            shipped=Count(
                "id",
                filter=Q(status=Order.Status.SHIPPED),
            ),

            delivered=Count(
                "id",
                filter=Q(status=Order.Status.DELIVERED),
            ),

            cancelled=Count(
                "id",
                filter=Q(status=Order.Status.CANCELLED),
            ),

            refunded=Count(
                "id",
                filter=Q(status=Order.Status.REFUNDED),
            ),
        )

        # -------------------------------------------------
        # PAYMENTS
        # -------------------------------------------------

        payment_stats = orders.aggregate(
            paid_orders=Count(
                "id",
                filter=Q(
                    payment_status=Order.PaymentStatus.PAID,
                ),
            ),

            unpaid_orders=Count(
                "id",
                filter=Q(
                    payment_status=Order.PaymentStatus.UNPAID,
                ),
            ),

            pending_orders=Count(
                "id",
                filter=Q(
                    payment_status=Order.PaymentStatus.PENDING,
                ),
            ),

            failed_orders=Count(
                "id",
                filter=Q(
                    payment_status=Order.PaymentStatus.FAILED,
                ),
            ),

            refunded_orders=Count(
                "id",
                filter=Q(
                    payment_status=Order.PaymentStatus.REFUNDED,
                ),
            ),

            total_paid_revenue=Sum(
                "total_amount",
                filter=Q(
                    payment_status=Order.PaymentStatus.PAID,
                ),
            ),

            today_revenue=Sum(
                "total_amount",
                filter=Q(
                    payment_status=Order.PaymentStatus.PAID,
                    created_at__gte=today_start,
                    created_at__lt=tomorrow_start,
                ),
            ),

            monthly_revenue=Sum(
                "total_amount",
                filter=Q(
                    payment_status=Order.PaymentStatus.PAID,
                    created_at__gte=month_start,
                ),
            ),

            last_thirty_days_revenue=Sum(
                "total_amount",
                filter=Q(
                    payment_status=Order.PaymentStatus.PAID,
                    created_at__gte=thirty_days_ago,
                ),
            ),

            refunded_order_amount=Sum(
                "total_amount",
                filter=Q(
                    payment_status=Order.PaymentStatus.REFUNDED,
                ),
            ),
        )

        # -------------------------------------------------
        # WHOLESALE PARTNERS
        # -------------------------------------------------

        partner_applications = PartnerApplication.objects.all()

        partner_stats = partner_applications.aggregate(
            total=Count("id"),

            pending=Count(
                "id",
                filter=Q(
                    status=PartnerApplication.Status.PENDING,
                ),
            ),

            approved=Count(
                "id",
                filter=Q(
                    status=PartnerApplication.Status.APPROVED,
                ),
            ),

            rejected=Count(
                "id",
                filter=Q(
                    status=PartnerApplication.Status.REJECTED,
                ),
            ),
        )

        # -------------------------------------------------
        # RECENT ORDERS
        # -------------------------------------------------

        recent_orders_queryset = (
            orders
            .order_by("-created_at")[
                :self.RECENT_ORDERS_LIMIT
            ]
        )

        recent_orders = []

        for order in recent_orders_queryset:
            recent_orders.append({
                "id": str(order.id),
                "order_number": order.order_number,

                "customer_name": order.customer_name,
                "customer_type": order.customer_type,

                "status": order.status,
                "status_label": order.get_status_display(),

                "payment_status": order.payment_status,
                "payment_status_label": (
                    order.get_payment_status_display()
                ),

                "total_amount": order.total_amount,
                "currency": order.currency,

                "created_at": (
                    order.created_at.isoformat()
                    if order.created_at
                    else None
                ),
            })

        # -------------------------------------------------
        # LOW STOCK PRODUCTS
        # -------------------------------------------------

        low_stock_queryset = (
            products
            .filter(
                is_active=True,
                stock_quantity__lte=self.LOW_STOCK_THRESHOLD,
            )
            .order_by(
                "stock_quantity",
                "name",
            )[:self.LOW_STOCK_LIMIT]
        )

        low_stock_items = []

        for product in low_stock_queryset:
            low_stock_items.append({
                "id": str(product.id),
                "name": product.name,
                "sku": product.sku,
                "stock_quantity": product.stock_quantity,
                "public_price": product.public_price,
                "availability": product.availability,
                "is_out_of_stock": (
                    product.stock_quantity == 0
                ),
            })

        # -------------------------------------------------
        # NORMALIZE FINANCIAL VALUES
        # -------------------------------------------------

        total_paid_revenue = (
            payment_stats["total_paid_revenue"] or 0
        )

        today_revenue = (
            payment_stats["today_revenue"] or 0
        )

        monthly_revenue = (
            payment_stats["monthly_revenue"] or 0
        )

        last_thirty_days_revenue = (
            payment_stats["last_thirty_days_revenue"] or 0
        )

        refunded_order_amount = (
            payment_stats["refunded_order_amount"] or 0
        )

        # -------------------------------------------------
        # RESPONSE
        # -------------------------------------------------

        return Response({
            "success": True,

            "dashboard": {
                "generated_at": now.isoformat(),
                "timezone": timezone.get_current_timezone_name(),
                "currency": "تومان",
            },

            "overview": {
                "total_products": product_stats["total"],
                "active_products": product_stats["active"],
                "inactive_products": product_stats["inactive"],

                "total_orders": order_stats["total"],
                "today_orders": order_stats["today"],

                "last_seven_days_orders": (
                    order_stats["last_seven_days"]
                ),

                "last_thirty_days_orders": (
                    order_stats["last_thirty_days"]
                ),

                "total_paid_revenue": total_paid_revenue,
                "today_revenue": today_revenue,
                "monthly_revenue": monthly_revenue,

                "last_thirty_days_revenue": (
                    last_thirty_days_revenue
                ),

                "total_partner_applications": (
                    partner_stats["total"]
                ),

                "pending_partner_applications": (
                    partner_stats["pending"]
                ),
            },

            "products": {
                "total": product_stats["total"],
                "active": product_stats["active"],
                "inactive": product_stats["inactive"],

                "in_stock": product_stats["in_stock"],
                "out_of_stock": product_stats["out_of_stock"],
                "low_stock": product_stats["low_stock"],

                "featured": product_stats["featured"],
            },

            "orders": {
                "total": order_stats["total"],
                "today": order_stats["today"],

                "last_seven_days": (
                    order_stats["last_seven_days"]
                ),

                "last_thirty_days": (
                    order_stats["last_thirty_days"]
                ),

                "pending": order_stats["pending"],
                "confirmed": order_stats["confirmed"],
                "processing": order_stats["processing"],
                "shipped": order_stats["shipped"],
                "delivered": order_stats["delivered"],
                "cancelled": order_stats["cancelled"],
                "refunded": order_stats["refunded"],
            },

            "payments": {
                "paid_orders": payment_stats["paid_orders"],
                "unpaid_orders": payment_stats["unpaid_orders"],

                "pending_orders": (
                    payment_stats["pending_orders"]
                ),

                "failed_orders": payment_stats["failed_orders"],

                "refunded_orders": (
                    payment_stats["refunded_orders"]
                ),

                "total_paid_revenue": total_paid_revenue,
                "today_revenue": today_revenue,
                "monthly_revenue": monthly_revenue,

                "last_thirty_days_revenue": (
                    last_thirty_days_revenue
                ),

                "refunded_order_amount": refunded_order_amount,
            },

            "wholesale": {
                "total": partner_stats["total"],
                "pending": partner_stats["pending"],
                "approved": partner_stats["approved"],
                "rejected": partner_stats["rejected"],
            },

            "recent_orders": recent_orders,

            "low_stock_products": low_stock_items,
        })
