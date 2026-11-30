# Generated for JALALI COSMETICS
# Initial migration for products app.

import uuid

from django.core.validators import MinValueValidator
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    initial = True

    dependencies = []

    operations = [

        migrations.CreateModel(
            name="ProductCategory",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "name",
                    models.CharField(
                        max_length=150,
                        unique=True,
                        verbose_name="نام دسته‌بندی",
                    ),
                ),
                (
                    "slug",
                    models.SlugField(
                        allow_unicode=True,
                        max_length=180,
                        unique=True,
                        verbose_name="شناسه آدرس",
                    ),
                ),
                (
                    "description",
                    models.TextField(
                        blank=True,
                        verbose_name="توضیحات",
                    ),
                ),
                (
                    "image",
                    models.ImageField(
                        blank=True,
                        null=True,
                        upload_to="products/categories/",
                        verbose_name="تصویر دسته‌بندی",
                    ),
                ),
                (
                    "is_active",
                    models.BooleanField(
                        default=True,
                        verbose_name="فعال",
                    ),
                ),
                (
                    "sort_order",
                    models.PositiveIntegerField(
                        default=0,
                        verbose_name="ترتیب نمایش",
                    ),
                ),
                (
                    "created_at",
                    models.DateTimeField(
                        auto_now_add=True,
                        verbose_name="تاریخ ایجاد",
                    ),
                ),
                (
                    "updated_at",
                    models.DateTimeField(
                        auto_now=True,
                        verbose_name="آخرین بروزرسانی",
                    ),
                ),
            ],
            options={
                "verbose_name": "دسته‌بندی محصول",
                "verbose_name_plural": "دسته‌بندی‌های محصولات",
                "ordering": ["sort_order", "name"],
            },
        ),

        migrations.CreateModel(
            name="ProductBrand",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "name",
                    models.CharField(
                        max_length=150,
                        unique=True,
                        verbose_name="نام برند",
                    ),
                ),
                (
                    "slug",
                    models.SlugField(
                        allow_unicode=True,
                        max_length=180,
                        unique=True,
                        verbose_name="شناسه آدرس",
                    ),
                ),
                (
                    "description",
                    models.TextField(
                        blank=True,
                        verbose_name="توضیحات برند",
                    ),
                ),
                (
                    "logo",
                    models.ImageField(
                        blank=True,
                        null=True,
                        upload_to="products/brands/",
                        verbose_name="لوگوی برند",
                    ),
                ),
                (
                    "website",
                    models.URLField(
                        blank=True,
                        verbose_name="وب‌سایت رسمی",
                    ),
                ),
                (
                    "is_active",
                    models.BooleanField(
                        default=True,
                        verbose_name="فعال",
                    ),
                ),
                (
                    "created_at",
                    models.DateTimeField(
                        auto_now_add=True,
                        verbose_name="تاریخ ایجاد",
                    ),
                ),
            ],
            options={
                "verbose_name": "برند محصول",
                "verbose_name_plural": "برندهای محصولات",
                "ordering": ["name"],
            },
        ),

        migrations.CreateModel(
            name="Product",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                (
                    "name",
                    models.CharField(
                        max_length=220,
                        verbose_name="نام محصول",
                    ),
                ),
                (
                    "slug",
                    models.SlugField(
                        allow_unicode=True,
                        max_length=240,
                        unique=True,
                        verbose_name="شناسه آدرس",
                    ),
                ),
                (
                    "sku",
                    models.CharField(
                        db_index=True,
                        max_length=80,
                        unique=True,
                        verbose_name="کد محصول",
                    ),
                ),
                (
                    "barcode",
                    models.CharField(
                        blank=True,
                        db_index=True,
                        max_length=100,
                        verbose_name="بارکد",
                    ),
                ),
                (
                    "short_description",
                    models.CharField(
                        blank=True,
                        max_length=350,
                        verbose_name="توضیح کوتاه",
                    ),
                ),
                (
                    "description",
                    models.TextField(
                        blank=True,
                        verbose_name="توضیحات کامل",
                    ),
                ),
                (
                    "image",
                    models.ImageField(
                        blank=True,
                        null=True,
                        upload_to="products/main/",
                        verbose_name="تصویر اصلی",
                    ),
                ),
                (
                    "public_price",
                    models.PositiveBigIntegerField(
                        default=0,
                        validators=[MinValueValidator(0)],
                        verbose_name="قیمت عمومی به تومان",
                    ),
                ),
                (
                    "cost_price",
                    models.PositiveBigIntegerField(
                        default=0,
                        validators=[MinValueValidator(0)],
                        verbose_name="قیمت خرید به تومان",
                    ),
                ),
                (
                    "stock_quantity",
                    models.PositiveIntegerField(
                        default=0,
                        verbose_name="موجودی واقعی انبار",
                    ),
                ),
                (
                    "minimum_order_quantity",
                    models.PositiveIntegerField(
                        default=1,
                        validators=[MinValueValidator(1)],
                        verbose_name="حداقل تعداد سفارش",
                    ),
                ),
                (
                    "units_per_carton",
                    models.PositiveIntegerField(
                        default=1,
                        validators=[MinValueValidator(1)],
                        verbose_name="تعداد در هر کارتن",
                    ),
                ),
                (
                    "availability",
                    models.CharField(
                        choices=[
                            ("in_stock", "موجود"),
                            ("out_of_stock", "ناموجود"),
                        ],
                        default="out_of_stock",
                        max_length=20,
                        verbose_name="وضعیت موجودی",
                    ),
                ),
                (
                    "is_active",
                    models.BooleanField(
                        default=True,
                        verbose_name="فعال در فروشگاه",
                    ),
                ),
                (
                    "is_featured",
                    models.BooleanField(
                        default=False,
                        verbose_name="محصول ویژه",
                    ),
                ),
                (
                    "weight_grams",
                    models.PositiveIntegerField(
                        default=0,
                        verbose_name="وزن به گرم",
                    ),
                ),
                (
                    "seo_title",
                    models.CharField(
                        blank=True,
                        max_length=220,
                        verbose_name="عنوان سئو",
                    ),
                ),
                (
                    "seo_description",
                    models.CharField(
                        blank=True,
                        max_length=320,
                        verbose_name="توضیحات سئو",
                    ),
                ),
                (
                    "created_at",
                    models.DateTimeField(
                        auto_now_add=True,
                        verbose_name="تاریخ ایجاد",
                    ),
                ),
                (
                    "updated_at",
                    models.DateTimeField(
                        auto_now=True,
                        verbose_name="آخرین بروزرسانی",
                    ),
                ),
                (
                    "brand",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="products",
                        to="jalali_products.productbrand",
                        verbose_name="برند",
                    ),
                ),
                (
                    "category",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="products",
                        to="jalali_products.productcategory",
                        verbose_name="دسته‌بندی",
                    ),
                ),
            ],
            options={
                "verbose_name": "محصول",
                "verbose_name_plural": "محصولات",
                "ordering": ["-created_at"],
            },
        ),

        migrations.CreateModel(
            name="ProductImage",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "image",
                    models.ImageField(
                        upload_to="products/gallery/",
                        verbose_name="تصویر",
                    ),
                ),
                (
                    "alt_text",
                    models.CharField(
                        blank=True,
                        max_length=220,
                        verbose_name="متن جایگزین تصویر",
                    ),
                ),
                (
                    "sort_order",
                    models.PositiveIntegerField(
                        default=0,
                        verbose_name="ترتیب نمایش",
                    ),
                ),
                (
                    "is_primary",
                    models.BooleanField(
                        default=False,
                        verbose_name="تصویر اصلی",
                    ),
                ),
                (
                    "created_at",
                    models.DateTimeField(
                        auto_now_add=True,
                        verbose_name="تاریخ ثبت",
                    ),
                ),
                (
                    "product",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="gallery",
                        to="jalali_products.product",
                        verbose_name="محصول",
                    ),
                ),
            ],
            options={
                "verbose_name": "تصویر محصول",
                "verbose_name_plural": "گالری تصاویر محصولات",
                "ordering": ["sort_order", "id"],
            },
        ),

        migrations.CreateModel(
            name="ProductPriceTier",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "minimum_quantity",
                    models.PositiveIntegerField(
                        validators=[MinValueValidator(1)],
                        verbose_name="حداقل تعداد",
                    ),
                ),
                (
                    "unit_price",
                    models.PositiveBigIntegerField(
                        validators=[MinValueValidator(0)],
                        verbose_name="قیمت هر واحد به تومان",
                    ),
                ),
                (
                    "is_active",
                    models.BooleanField(
                        default=True,
                        verbose_name="فعال",
                    ),
                ),
                (
                    "created_at",
                    models.DateTimeField(
                        auto_now_add=True,
                        verbose_name="تاریخ ایجاد",
                    ),
                ),
                (
                    "product",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="price_tiers",
                        to="jalali_products.product",
                        verbose_name="محصول",
                    ),
                ),
            ],
            options={
                "verbose_name": "قیمت پلکانی محصول",
                "verbose_name_plural": "قیمت‌های پلکانی محصولات",
                "ordering": ["minimum_quantity"],
            },
        ),

        migrations.AddIndex(
            model_name="product",
            index=models.Index(
                fields=["sku"],
                name="jal_prod_sku_idx",
            ),
        ),

        migrations.AddIndex(
            model_name="product",
            index=models.Index(
                fields=["is_active", "availability"],
                name="jal_prod_active_avail_idx",
            ),
        ),

        migrations.AddIndex(
            model_name="product",
            index=models.Index(
                fields=["category", "is_active"],
                name="jal_prod_cat_active_idx",
            ),
        ),

        migrations.AddIndex(
            model_name="product",
            index=models.Index(
                fields=["brand", "is_active"],
                name="jal_prod_brand_active_idx",
            ),
        ),

        migrations.AddConstraint(
            model_name="productpricetier",
            constraint=models.UniqueConstraint(
                fields=("product", "minimum_quantity"),
                name="unique_product_price_quantity",
            ),
        ),
    ]
