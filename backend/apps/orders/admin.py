
from django.contrib import admin

from .models import Order, OrderItem, OrderStatusHistory


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    show_change_link = True

    fields = (
        "product",
        "product_name",
        "product_sku",
        "quantity",
        "unit_price",
        "discount_amount",
        "line_total",
        "created_at",
    )

    readonly_fields = fields

    def has_add_permission(self, request, obj=None):
        return False


class OrderStatusHistoryInline(admin.TabularInline):
    model = OrderStatusHistory
    extra = 0
    can_delete = False

    fields = (
        "old_status",
        "new_status",
        "description",
        "changed_by",
        "created_at",
    )

    readonly_fields = fields

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):

    list_display = (
        "order_number",
        "customer_name",
        "customer_phone",
        "total_amount",
        "status",
        "payment_status",
        "created_at",
    )

    list_filter = (
        "status",
        "payment_status",
        "customer_type",
        "created_at",
        "province",
    )

    search_fields = (
        "order_number",
        "customer_name",
        "customer_phone",
        "customer_email",
        "tracking_code",
    )

    date_hierarchy = "created_at"
    list_per_page = 30
    ordering = ("-created_at",)

    readonly_fields = (
        "id",
        "order_number",
        "customer",
        "customer_type",
        "status",
        "payment_status",
        "subtotal",
        "discount_amount",
        "shipping_amount",
        "tax_amount",
        "total_amount",
        "currency",
        "customer_name",
        "customer_phone",
        "customer_email",
        "province",
        "city",
        "postal_code",
        "shipping_address",
        "customer_note",
        "tracking_code",
        "placed_at",
        "confirmed_at",
        "shipped_at",
        "delivered_at",
        "cancelled_at",
        "created_at",
        "updated_at",
    )

    fieldsets = (
        (
            "شناسه و وضعیت سفارش",
            {
                "fields": (
                    "id",
                    "order_number",
                    "customer_type",
                    "status",
                    "payment_status",
                )
            },
        ),
        (
            "اطلاعات مشتری",
            {
                "fields": (
                    "customer",
                    "customer_name",
                    "customer_phone",
                    "customer_email",
                )
            },
        ),
        (
            "اطلاعات ارسال",
            {
                "fields": (
                    "province",
                    "city",
                    "postal_code",
                    "shipping_address",
                    "tracking_code",
                )
            },
        ),
        (
            "مبالغ سفارش",
            {
                "fields": (
                    "subtotal",
                    "discount_amount",
                    "shipping_amount",
                    "tax_amount",
                    "total_amount",
                    "currency",
                )
            },
        ),
        (
            "یادداشت‌ها",
            {
                "fields": (
                    "customer_note",
                    "admin_note",
                )
            },
        ),
        (
            "زمان‌بندی سفارش",
            {
                "fields": (
                    "placed_at",
                    "confirmed_at",
                    "shipped_at",
                    "delivered_at",
                    "cancelled_at",
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )

    inlines = (
        OrderItemInline,
        OrderStatusHistoryInline,
    )

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):

    list_display = (
        "product_name",
        "product_sku",
        "order",
        "quantity",
        "unit_price",
        "line_total",
        "created_at",
    )

    search_fields = (
        "product_name",
        "product_sku",
        "order__order_number",
    )

    list_filter = (
        "created_at",
    )

    readonly_fields = (
        "id",
        "order",
        "product",
        "product_name",
        "product_sku",
        "quantity",
        "unit_price",
        "discount_amount",
        "line_total",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(OrderStatusHistory)
class OrderStatusHistoryAdmin(admin.ModelAdmin):

    list_display = (
        "order",
        "old_status",
        "new_status",
        "changed_by",
        "created_at",
    )

    search_fields = (
        "order__order_number",
        "description",
    )

    list_filter = (
        "new_status",
        "created_at",
    )

    readonly_fields = (
        "id",
        "order",
        "old_status",
        "new_status",
        "description",
        "changed_by",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
