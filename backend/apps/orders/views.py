
import hashlib
import secrets

from django.db import transaction

from rest_framework import generics, permissions, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Order
from .serializers import (
    OrderSerializer,
    OrderCreateSerializer,
)
from .services import change_order_status


class CustomerOrderListCreateView(generics.ListCreateAPIView):

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.AllowAny()]

        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        return (
            Order.objects
            .filter(customer=self.request.user)
            .prefetch_related("items", "status_history")
            .order_by("-created_at")
        )

    def get_serializer_class(self):
        if self.request.method == "POST":
            return OrderCreateSerializer

        return OrderSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        order = serializer.save()

        response_data = OrderSerializer(
            order,
            context={"request": request},
        ).data

        response_data["success"] = True
        response_data["message"] = "سفارش با موفقیت ثبت شد."

        # توکن خام فقط یک بار برای سفارش مهمان ارسال می‌شود.
        if order.customer_type == Order.CustomerType.GUEST:
            guest_token = getattr(
                order,
                "_guest_tracking_token",
                None,
            )

            if guest_token:
                response_data["guest_tracking_token"] = guest_token

        return Response(
            response_data,
            status=status.HTTP_201_CREATED,
        )


class CustomerOrderDetailView(generics.RetrieveAPIView):

    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    lookup_field = "id"
    lookup_url_kwarg = "order_id"

    def get_queryset(self):
        return (
            Order.objects
            .filter(customer=self.request.user)
            .prefetch_related("items", "status_history")
        )


class CustomerOrderTrackingView(generics.RetrieveAPIView):

    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    lookup_field = "id"
    lookup_url_kwarg = "order_id"

    def get_queryset(self):
        return (
            Order.objects
            .filter(customer=self.request.user)
            .prefetch_related("items", "status_history")
        )


class GuestOrderTrackingView(APIView):

    permission_classes = [permissions.AllowAny]

    # نرخ این محدودیت باید در settings.py تعریف شود.
    throttle_scope = "guest_order_tracking"

    def post(self, request):

        order_number = request.data.get("order_number", "")
        tracking_token = request.data.get("tracking_token", "")

        if not isinstance(order_number, str):
            raise ValidationError({
                "order_number": "شماره سفارش معتبر نیست."
            })

        if not isinstance(tracking_token, str):
            raise ValidationError({
                "tracking_token": "کد پیگیری معتبر نیست."
            })

        order_number = order_number.strip()
        tracking_token = tracking_token.strip()

        if not order_number or not tracking_token:
            raise ValidationError({
                "detail": "شماره سفارش و کد پیگیری الزامی هستند."
            })

        if len(order_number) > 32 or len(tracking_token) > 256:
            raise ValidationError({
                "detail": "اطلاعات پیگیری معتبر نیست."
            })

        try:
            order = (
                Order.objects
                .prefetch_related("items")
                .get(
                    order_number=order_number,
                    customer__isnull=True,
                    customer_type=Order.CustomerType.GUEST,
                )
            )

        except Order.DoesNotExist:
            raise NotFound(
                "سفارش پیدا نشد یا اطلاعات پیگیری اشتباه است."
            )

        supplied_hash = hashlib.sha256(
            tracking_token.encode("utf-8")
        ).hexdigest()

        stored_hash = order.guest_tracking_token_hash

        if not stored_hash or not secrets.compare_digest(
            supplied_hash,
            stored_hash,
        ):
            raise NotFound(
                "سفارش پیدا نشد یا اطلاعات پیگیری اشتباه است."
            )

        # اطلاعات شخصی مشتری در پاسخ عمومی قرار نمی‌گیرد.
        return Response(
            {
                "success": True,
                "order": {
                    "order_number": order.order_number,
                    "status": order.status,
                    "payment_status": order.payment_status,
                    "total_amount": order.total_amount,
                    "currency": order.currency,
                    "tracking_code": order.tracking_code,
                    "placed_at": order.placed_at,
                    "confirmed_at": order.confirmed_at,
                    "shipped_at": order.shipped_at,
                    "delivered_at": order.delivered_at,
                    "items": [
                        {
                            "product_name": item.product_name,
                            "product_sku": item.product_sku,
                            "quantity": item.quantity,
                            "unit_price": item.unit_price,
                            "line_total": item.line_total,
                        }
                        for item in order.items.all()
                    ],
                },
            },
            status=status.HTTP_200_OK,
        )


class CustomerOrderCancellationView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, order_id):

        try:
            order = (
                Order.objects
                .select_for_update()
                .get(
                    id=order_id,
                    customer=request.user,
                )
            )

        except Order.DoesNotExist:
            raise NotFound("سفارش موردنظر پیدا نشد.")

        # لغو توسط مشتری فقط در وضعیت اولیه مجاز است.
        if order.status != Order.Status.PENDING:
            raise ValidationError({
                "status": "این سفارش دیگر در وضعیت قابل لغو نیست."
            })

        # تغییر وضعیت، تاریخچه و بازگشت موجودی
        # همگی توسط سرویس مرکزی انجام می‌شوند.
        order = change_order_status(
            order_id=order.id,
            new_status=Order.Status.CANCELLED,
            changed_by=request.user,
            description=(
                "سفارش توسط مشتری لغو شد و موجودی محصولات "
                "به انبار بازگردانده شد."
            ),
        )

        order = (
            Order.objects
            .prefetch_related("items", "status_history")
            .get(id=order.id)
        )

        return Response(
            {
                "success": True,
                "message": "سفارش لغو شد و موجودی به انبار برگشت.",
                "order": OrderSerializer(
                    order,
                    context={"request": request},
                ).data,
            },
            status=status.HTTP_200_OK,
        )
