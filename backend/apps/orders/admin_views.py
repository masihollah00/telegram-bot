
from django.db import transaction
from django.db.models import Q

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Order
from .permissions import IsOrderManager
from .serializers import OrderSerializer
from .services import change_order_status


class AdminOrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated, IsOrderManager]

    queryset = (
        Order.objects
        .select_related("customer")
        .prefetch_related("items", "status_history")
        .order_by("-created_at")
    )

    def get_queryset(self):
        queryset = super().get_queryset()

        search = self.request.query_params.get("search", "").strip()
        order_status = self.request.query_params.get("status", "").strip()
        payment_status = self.request.query_params.get(
            "payment_status", ""
        ).strip()

        if len(search) > 100:
            raise ValidationError({
                "search": "عبارت جست‌وجو نباید بیشتر از ۱۰۰ نویسه باشد."
            })

        if order_status:
            if order_status not in Order.Status.values:
                raise ValidationError({
                    "status": "وضعیت سفارش معتبر نیست."
                })
            queryset = queryset.filter(status=order_status)

        if payment_status:
            if payment_status not in Order.PaymentStatus.values:
                raise ValidationError({
                    "payment_status": "وضعیت پرداخت معتبر نیست."
                })
            queryset = queryset.filter(
                payment_status=payment_status
            )

        if search:
            queryset = queryset.filter(
                Q(order_number__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(customer_phone__icontains=search)
                | Q(tracking_code__icontains=search)
            )

        return queryset

    def _fresh_order(self, order_id):
        return (
            Order.objects
            .select_related("customer")
            .prefetch_related("items", "status_history")
            .get(pk=order_id)
        )

    def _order_response(self, order_id, request):
        order = self._fresh_order(order_id)

        return Response(
            OrderSerializer(
                order,
                context={"request": request},
            ).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"])
    def change_status(self, request, pk=None):
        order = self.get_object()

        new_status = request.data.get("status")
        description = request.data.get("description", "")

        if not isinstance(new_status, str) or not new_status.strip():
            raise ValidationError({
                "status": "وضعیت جدید سفارش الزامی است."
            })

        new_status = new_status.strip()

        if new_status not in Order.Status.values:
            raise ValidationError({
                "status": "وضعیت انتخاب‌شده معتبر نیست."
            })

        if not isinstance(description, str):
            raise ValidationError({
                "description": "توضیحات معتبر نیست."
            })

        description = description.strip()

        if len(description) > 2000:
            raise ValidationError({
                "description": "توضیحات نباید بیشتر از ۲۰۰۰ نویسه باشد."
            })

        # ارسال سفارش باید از مسیر ثبت کد رهگیری انجام شود.
        if (
            new_status == Order.Status.SHIPPED
            and not order.tracking_code.strip()
        ):
            raise ValidationError({
                "tracking_code": (
                    "ابتدا کد رهگیری را از مسیر ثبت کد رهگیری وارد کنید."
                )
            })

        updated_order = change_order_status(
            order_id=order.id,
            new_status=new_status,
            changed_by=request.user,
            description=description,
        )

        return self._order_response(updated_order.id, request)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def set_tracking(self, request, pk=None):
        order = self.get_object()

        tracking_code = request.data.get("tracking_code")

        if not isinstance(tracking_code, str):
            raise ValidationError({
                "tracking_code": "کد رهگیری معتبر نیست."
            })

        tracking_code = tracking_code.strip()

        if not tracking_code or len(tracking_code) > 100:
            raise ValidationError({
                "tracking_code": (
                    "کد رهگیری باید بین ۱ تا ۱۰۰ نویسه باشد."
                )
            })

        # قفل سفارش تا پایان تراکنش حفظ می‌شود.
        locked_order = (
            Order.objects
            .select_for_update()
            .get(pk=order.pk)
        )

        if locked_order.status not in (
            Order.Status.PROCESSING,
            Order.Status.SHIPPED,
        ):
            raise ValidationError(
                "ثبت کد رهگیری فقط برای سفارش در حال آماده‌سازی "
                "یا ارسال‌شده مجاز است."
            )

        # اگر سفارش در حال آماده‌سازی است،
        # تغییر وضعیت از سرویس مرکزی انجام می‌شود.
        if locked_order.status == Order.Status.PROCESSING:
            change_order_status(
                order_id=locked_order.id,
                new_status=Order.Status.SHIPPED,
                changed_by=request.user,
                description=(
                    "سفارش با ثبت کد رهگیری به مرحله ارسال منتقل شد."
                ),
            )

        # ذخیره کد رهگیری در همان تراکنش
        locked_order.tracking_code = tracking_code
        locked_order.save(
            update_fields=["tracking_code", "updated_at"]
        )

        return self._order_response(locked_order.id, request)
