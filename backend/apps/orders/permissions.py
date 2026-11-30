
from django.apps import apps
from rest_framework.permissions import BasePermission, SAFE_METHODS


ORDER_APP_LABEL = "jalali_orders"
ORDER_MODEL_NAME = "Order"


def get_order_permissions():
    """
    دریافت نام مجوزها بر اساس app_label واقعی مدل سفارش.
    """
    order_model = apps.get_model(
        ORDER_APP_LABEL,
        ORDER_MODEL_NAME,
    )

    app_label = order_model._meta.app_label

    return (
        f"{app_label}.view_order",
        f"{app_label}.change_order",
    )


class IsOrderManager(BasePermission):
    """
    دسترسی مدیریتی سفارش‌ها فقط برای کارکنان مجاز.
    """

    message = "شما اجازه مدیریت سفارش‌ها را ندارید."

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if not user.is_staff:
            return False

        if user.is_superuser:
            return True

        view_permission, change_permission = get_order_permissions()

        if request.method in SAFE_METHODS:
            return user.has_perm(view_permission)

        return user.has_perm(change_permission)


class IsOrderOwnerOrManager(BasePermission):
    """
    مشتری فقط سفارش خودش را مشاهده می‌کند.
    مدیر دارای مجوز مناسب می‌تواند سفارش‌ها را مدیریت کند.
    """

    message = "شما اجازه دسترسی به این سفارش را ندارید."

    def has_object_permission(self, request, view, obj):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.is_superuser:
            return True

        view_permission, change_permission = get_order_permissions()

        if user.is_staff:
            if request.method in SAFE_METHODS:
                if user.has_perm(view_permission):
                    return True
            elif user.has_perm(change_permission):
                return True

        if request.method in SAFE_METHODS:
            return obj.customer_id == user.id

        return False
