
"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Plus, Search, RefreshCw, Pencil, Trash2, X, Save,
  Package, ImagePlus, Tag, Boxes, Star, Eye, EyeOff,
  LoaderCircle, AlertTriangle, CheckCircle2, Layers,
  Image as ImageIcon, Settings2, ChevronRight, ChevronLeft
} from "lucide-react";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const URLS = {
  products: "/api/admin/store/products/products/",
  categories: "/api/admin/store/products/categories/",
  brands: "/api/admin/store/products/brands/",
  images: "/api/admin/store/products/product-images/",
  tiers: "/api/admin/store/products/price-tiers/",
  csrf: "/api/store/admin/auth/csrf/",
  me: "/api/store/admin/auth/me/",
};

type Category = {
  id: number;
  name: string;
  slug: string;
  description?: string;
  is_active: boolean;
  sort_order?: number;
};

type Brand = {
  id: number;
  name: string;
  slug: string;
  description?: string;
  website?: string;
  is_active: boolean;
};

type ProductImage = {
  id: number;
  product: string;
  image: string;
  alt_text?: string;
  sort_order: number;
  is_primary: boolean;
};

type PriceTier = {
  id: number;
  product: string;
  minimum_quantity: number;
  unit_price: number | string;
  is_active: boolean;
};

type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  barcode?: string;
  category: number | Category;
  brand?: number | Brand | null;
  short_description?: string;
  description?: string;
  image?: string | null;
  public_price: number | string;
  cost_price: number | string;
  stock_quantity: number;
  minimum_order_quantity: number;
  units_per_carton: number;
  weight_grams: number;
  is_active: boolean;
  is_featured: boolean;
  availability: string;
  seo_title?: string;
  seo_description?: string;
  gallery?: ProductImage[];
  price_tiers?: PriceTier[];
};

type FormState = {
  name: string;
  slug: string;
  sku: string;
  barcode: string;
  category: string;
  brand: string;
  short_description: string;
  description: string;
  public_price: string;
  cost_price: string;
  stock_quantity: string;
  minimum_order_quantity: string;
  units_per_carton: string;
  weight_grams: string;
  is_active: boolean;
  is_featured: boolean;
  seo_title: string;
  seo_description: string;
};

const EMPTY: FormState = {
  name: "",
  slug: "",
  sku: "",
  barcode: "",
  category: "",
  brand: "",
  short_description: "",
  description: "",
  public_price: "0",
  cost_price: "0",
  stock_quantity: "0",
  minimum_order_quantity: "1",
  units_per_carton: "1",
  weight_grams: "0",
  is_active: true,
  is_featured: false,
  seo_title: "",
  seo_description: "",
};

function listOf<T>(data: any): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function idOf(value: any): string {
  if (value && typeof value === "object") {
    return String(value.id ?? "");
  }
  return String(value ?? "");
}

function money(value: number | string | undefined) {
  return `${new Intl.NumberFormat("fa-IR").format(Number(value || 0))} تومان`;
}

function number(value: number | string | undefined) {
  return new Intl.NumberFormat("fa-IR").format(Number(value || 0));
}

function imageUrl(value?: string | null) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${API}${value.startsWith("/") ? "" : "/"}${value}`;
}

async function readResponse<T = any>(response: Response): Promise<T> {
  const type = response.headers.get("content-type") || "";
  const data = type.includes("json")
    ? await response.json().catch(() => null)
    : {
        detail: (await response.text().catch(() => "")).slice(0, 500),
      };

  if (!response.ok) {
    const detail = data?.detail || data?.message || data?.error;
    const message =
      typeof detail === "string"
        ? detail
        : detail
          ? JSON.stringify(detail)
          : `خطای سرور HTTP ${response.status}`;

    throw new Error(message.slice(0, 700));
  }

  return data as T;
}

async function getCsrf() {
  const response = await fetch(`${API}${URLS.csrf}`, {
    credentials: "include",
    cache: "no-store",
  });

  const data = await readResponse<{ csrfToken?: string }>(response);

  if (!data.csrfToken) {
    throw new Error("توکن امنیتی دریافت نشد.");
  }

  return data.csrfToken;
}

async function request<T = any>(
  path: string,
  method = "GET",
  body?: any
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  let payload: BodyInit | undefined;

  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    headers["X-CSRFToken"] = await getCsrf();
  }

  const response = await fetch(`${API}${path}`, {
    method,
    credentials: "include",
    cache: "no-store",
    headers,
    body: payload,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  return readResponse<T>(response);
}

function makeForm(product?: Product): FormState {
  if (!product) return { ...EMPTY };

  return {
    name: product.name || "",
    slug: product.slug || "",
    sku: product.sku || "",
    barcode: product.barcode || "",
    category: idOf(product.category),
    brand: idOf(product.brand),
    short_description: product.short_description || "",
    description: product.description || "",
    public_price: String(product.public_price ?? 0),
    cost_price: String(product.cost_price ?? 0),
    stock_quantity: String(product.stock_quantity ?? 0),
    minimum_order_quantity: String(
      product.minimum_order_quantity ?? 1
    ),
    units_per_carton: String(product.units_per_carton ?? 1),
    weight_grams: String(product.weight_grams ?? 0),
    is_active: Boolean(product.is_active),
    is_featured: Boolean(product.is_featured),
    seo_title: product.seo_title || "",
    seo_description: product.seo_description || "",
  };
}

export default function AdminProductsPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [featuredFilter, setFeaturedFilter] = useState("");

  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [next, setNext] = useState(false);
  const [previous, setPrevious] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>({ ...EMPTY });
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");

  const [collectionModal, setCollectionModal] = useState<
    "category" | "brand" | null
  >(null);
  const [collectionEditing, setCollectionEditing] = useState<
    Category | Brand | null
  >(null);
  const [collectionName, setCollectionName] = useState("");
  const [collectionSlug, setCollectionSlug] = useState("");
  const [collectionDescription, setCollectionDescription] = useState("");
  const [collectionWebsite, setCollectionWebsite] = useState("");
  const [collectionActive, setCollectionActive] = useState(true);
  const [collectionSaving, setCollectionSaving] = useState(false);

  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [gallery, setGallery] = useState<ProductImage[]>([]);
  const [tiers, setTiers] = useState<PriceTier[]>([]);
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const [galleryAlt, setGalleryAlt] = useState("");
  const [tierQuantity, setTierQuantity] = useState("10");
  const [tierPrice, setTierPrice] = useState("0");
  const [detailLoading, setDetailLoading] = useState(false);

  const setField = <K extends keyof FormState>(
    key: K,
    value: FormState[K]
  ) => {
    setForm(old => ({ ...old, [key]: value }));
  };

  const loadCollections = useCallback(async () => {
    const [cats, bs] = await Promise.all([
      request<any>(URLS.categories),
      request<any>(URLS.brands),
    ]);

    setCategories(listOf<Category>(cats));
    setBrands(listOf<Brand>(bs));
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: "24",
        ordering: "-created_at",
      });

      if (search.trim()) params.set("search", search.trim());
      if (activeFilter) params.set("active", activeFilter);
      if (categoryFilter) params.set("category", categoryFilter);
      if (brandFilter) params.set("brand", brandFilter);
      if (stockFilter) params.set("stock", stockFilter);
      if (featuredFilter) params.set("featured", featuredFilter);

      const data = await request<any>(
        `${URLS.products}?${params.toString()}`
      );

      const rows = listOf<Product>(data);

      setProducts(rows);
      setCount(Number(data?.count ?? rows.length));
      setNext(Boolean(data?.next));
      setPrevious(Boolean(data?.previous));
    } catch (e) {
      setProducts([]);
      setError(
        e instanceof Error ? e.message : "دریافت محصولات ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }, [
    page,
    search,
    activeFilter,
    categoryFilter,
    brandFilter,
    stockFilter,
    featuredFilter,
  ]);

  // بررسی ورود مستقل از بارگذاری دسته‌بندی و برند
  useEffect(() => {
    let alive = true;

    async function init() {
      try {
        await request(URLS.me);

        if (!alive) return;

        setAuthenticated(true);

        try {
          await loadCollections();
        } catch (e) {
          if (alive) {
            setError(
              e instanceof Error
                ? `ورود مدیر موفق بود؛ دریافت دسته‌بندی‌ها یا برندها ناموفق بود: ${e.message}`
                : "دریافت دسته‌بندی‌ها و برندها ناموفق بود."
            );
          }
        }
      } catch {
        if (alive) {
          setAuthenticated(false);
          setLoading(false);
        }
      }
    }

    init();

    return () => {
      alive = false;
    };
  }, [loadCollections]);

  useEffect(() => {
    if (authenticated === true) {
      loadProducts();
    }
  }, [authenticated, loadProducts]);

  useEffect(() => {
    if (!preview.startsWith("blob:")) return;

    const old = preview;

    return () => {
      URL.revokeObjectURL(old);
    };
  }, [preview]);

  function openNew() {
    setEditing(null);
    setForm({ ...EMPTY });
    setSelectedImage(null);
    setPreview("");
    setError("");
    setModal(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm(makeForm(product));
    setSelectedImage(null);
    setPreview(imageUrl(product.image));
    setError("");
    setModal(true);
  }

  function validate() {
    if (!form.name.trim()) return "نام محصول الزامی است.";
    if (!form.slug.trim()) return "شناسه آدرس محصول الزامی است.";
    if (!form.sku.trim()) return "کد محصول الزامی است.";
    if (!form.category) return "دسته‌بندی را انتخاب کن.";

    const checks: [string, number, number, boolean][] = [
      ["قیمت فروش", Number(form.public_price), 0, false],
      ["قیمت خرید", Number(form.cost_price), 0, false],
      ["موجودی", Number(form.stock_quantity), 0, true],
      ["حداقل سفارش", Number(form.minimum_order_quantity), 1, true],
      ["تعداد کارتن", Number(form.units_per_carton), 1, true],
      ["وزن", Number(form.weight_grams), 0, true],
    ];

    for (const [label, value, min, integer] of checks) {
      if (
        !Number.isFinite(value) ||
        value < min ||
        (integer && !Number.isInteger(value))
      ) {
        return `${label} معتبر نیست.`;
      }
    }

    return "";
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();

    const problem = validate();

    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const body = new FormData();

      const values: Record<string, string> = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        sku: form.sku.trim().toUpperCase(),
        barcode: form.barcode.trim(),
        category: form.category,
        short_description: form.short_description.trim(),
        description: form.description.trim(),
        public_price: form.public_price,
        cost_price: form.cost_price,
        stock_quantity: form.stock_quantity,
        minimum_order_quantity: form.minimum_order_quantity,
        units_per_carton: form.units_per_carton,
        weight_grams: form.weight_grams,
        is_active: String(form.is_active),
        is_featured: String(form.is_featured),
        seo_title: form.seo_title.trim(),
        seo_description: form.seo_description.trim(),
      };

      Object.entries(values).forEach(([key, value]) => {
        body.append(key, value);
      });

      // برند خالی نباید به‌صورت رشته خالی ارسال شود.
      if (form.brand) {
        body.append("brand", form.brand);
      }

      if (selectedImage) {
        body.append("image", selectedImage);
      }

      await request(
        editing
          ? `${URLS.products}${editing.id}/`
          : URLS.products,
        editing ? "PATCH" : "POST",
        body
      );

      setModal(false);
      setSuccess(
        editing ? "محصول با موفقیت بروزرسانی شد." : "محصول ثبت شد."
      );

      await loadProducts();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "ذخیره محصول ناموفق بود."
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeProduct(product: Product) {
    if (!window.confirm(`محصول «${product.name}» حذف شود؟`)) return;

    try {
      await request(`${URLS.products}${product.id}/`, "DELETE");
      setSuccess("محصول حذف شد.");
      await loadProducts();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "حذف محصول ناموفق بود."
      );
    }
  }

  function openCollection(
    kind: "category" | "brand",
    item?: Category | Brand
  ) {
    setCollectionModal(kind);
    setCollectionEditing(item || null);
    setCollectionName(item?.name || "");
    setCollectionSlug(item?.slug || "");
    setCollectionDescription(item?.description || "");
    setCollectionWebsite(
      kind === "brand" && item
        ? (item as Brand).website || ""
        : ""
    );
    setCollectionActive(item?.is_active ?? true);
    setError("");
  }

  async function saveCollection(event: FormEvent) {
    event.preventDefault();

    if (!collectionName.trim() || !collectionSlug.trim()) {
      setError("نام و شناسه آدرس الزامی است.");
      return;
    }

    if (
      collectionModal === "brand" &&
      collectionWebsite.trim() &&
      !/^https?:\/\//i.test(collectionWebsite.trim())
    ) {
      setError("آدرس وب‌سایت برند باید با https:// یا http:// شروع شود.");
      return;
    }

    const kind = collectionModal;

    if (!kind) return;

    const path =
      kind === "category" ? URLS.categories : URLS.brands;

    const body: Record<string, any> = {
      name: collectionName.trim(),
      slug: collectionSlug.trim(),
      description: collectionDescription.trim(),
      is_active: collectionActive,
    };

    if (kind === "category") {
      body.sort_order = 0;
    } else {
      body.website = collectionWebsite.trim();
    }

    setCollectionSaving(true);
    setError("");

    try {
      await request(
        collectionEditing
          ? `${path}${collectionEditing.id}/`
          : path,
        collectionEditing ? "PATCH" : "POST",
        body
      );

      setCollectionModal(null);
      setSuccess(
        kind === "category"
          ? "دسته‌بندی ذخیره شد."
          : "برند ذخیره شد."
      );

      await loadCollections();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "ذخیره اطلاعات ناموفق بود."
      );
    } finally {
      setCollectionSaving(false);
    }
  }

  async function removeCollection(
    kind: "category" | "brand",
    item: Category | Brand
  ) {
    const label =
      kind === "category" ? "دسته‌بندی" : "برند";

    if (!window.confirm(`${label} «${item.name}» حذف شود؟`)) {
      return;
    }

    const path =
      kind === "category" ? URLS.categories : URLS.brands;

    try {
      await request(`${path}${item.id}/`, "DELETE");
      await loadCollections();
      setSuccess(`${label} حذف شد.`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : `حذف ${label} ناموفق بود. ممکن است محصولی به آن وابسته باشد.`
      );
    }
  }

  async function openDetails(product: Product) {
    setDetailProduct(product);
    setGallery([]);
    setTiers([]);
    setDetailLoading(true);
    setError("");

    try {
      const [imageData, tierData] = await Promise.all([
        request<any>(`${URLS.images}?product=${product.id}`),
        request<any>(`${URLS.tiers}?product=${product.id}`),
      ]);

      setGallery(listOf<ProductImage>(imageData));
      setTiers(listOf<PriceTier>(tierData));
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "دریافت جزئیات ناموفق بود."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function addGalleryImage(event: FormEvent) {
    event.preventDefault();

    if (!detailProduct || !galleryFile) {
      setError("تصویر گالری را انتخاب کن.");
      return;
    }

    if (
      !galleryFile.type.startsWith("image/") ||
      galleryFile.size > 8 * 1024 * 1024
    ) {
      setError("تصویر باید معتبر و حداکثر ۸ مگابایت باشد.");
      return;
    }

    const body = new FormData();

    body.append("product", detailProduct.id);
    body.append("image", galleryFile);
    body.append("alt_text", galleryAlt.trim());
    body.append("sort_order", String(gallery.length));
    body.append("is_primary", "false");

    try {
      await request(URLS.images, "POST", body);

      setGalleryFile(null);
      setGalleryAlt("");

      await openDetails(detailProduct);
      setSuccess("تصویر به گالری اضافه شد.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "افزودن تصویر ناموفق بود."
      );
    }
  }

  async function editGalleryImage(item: ProductImage) {
    const alt = window.prompt(
      "متن جایگزین تصویر:",
      item.alt_text || ""
    );

    if (alt === null) return;

    const orderText = window.prompt(
      "ترتیب نمایش تصویر (عدد صحیح):",
      String(item.sort_order)
    );

    if (orderText === null) return;

    const order = Number(orderText);

    if (!Number.isInteger(order) || order < 0) {
      setError("ترتیب نمایش باید عدد صحیح صفر یا بیشتر باشد.");
      return;
    }

    try {
      await request(`${URLS.images}${item.id}/`, "PATCH", {
        alt_text: alt.trim(),
        sort_order: order,
      });

      if (detailProduct) await openDetails(detailProduct);
      setSuccess("اطلاعات تصویر بروزرسانی شد.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "ویرایش تصویر ناموفق بود."
      );
    }
  }

  async function setPrimaryImage(item: ProductImage) {
    try {
      await request(`${URLS.images}${item.id}/`, "PATCH", {
        is_primary: true,
      });

      if (detailProduct) await openDetails(detailProduct);
      setSuccess("تصویر اصلی بروزرسانی شد.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "تغییر تصویر اصلی ناموفق بود."
      );
    }
  }

  async function deleteGalleryImage(item: ProductImage) {
    if (!window.confirm("این تصویر از گالری حذف شود؟")) return;

    try {
      await request(`${URLS.images}${item.id}/`, "DELETE");

      if (detailProduct) await openDetails(detailProduct);
      setSuccess("تصویر حذف شد.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "حذف تصویر ناموفق بود."
      );
    }
  }

  async function addTier(event: FormEvent) {
    event.preventDefault();

    if (!detailProduct) return;

    const quantity = Number(tierQuantity);
    const price = Number(tierPrice);

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setError("تعداد یا قیمت پلکانی معتبر نیست.");
      return;
    }

    try {
      await request(URLS.tiers, "POST", {
        product: detailProduct.id,
        minimum_quantity: quantity,
        unit_price: price,
        is_active: true,
      });

      await openDetails(detailProduct);
      setSuccess("قیمت پلکانی ثبت شد.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "ثبت قیمت پلکانی ناموفق بود."
      );
    }
  }

  async function editTier(tier: PriceTier) {
    const quantityText = window.prompt(
      "حداقل تعداد:",
      String(tier.minimum_quantity)
    );

    if (quantityText === null) return;

    const priceText = window.prompt(
      "قیمت هر واحد به تومان:",
      String(tier.unit_price)
    );

    if (priceText === null) return;

    const quantity = Number(quantityText);
    const price = Number(priceText);

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setError("تعداد یا قیمت واردشده معتبر نیست.");
      return;
    }

    try {
      await request(`${URLS.tiers}${tier.id}/`, "PATCH", {
        minimum_quantity: quantity,
        unit_price: price,
      });

      if (detailProduct) await openDetails(detailProduct);
      setSuccess("قیمت پلکانی ویرایش شد.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "ویرایش قیمت پلکانی ناموفق بود."
      );
    }
  }

  async function toggleTier(tier: PriceTier) {
    try {
      await request(`${URLS.tiers}${tier.id}/`, "PATCH", {
        is_active: !tier.is_active,
      });

      if (detailProduct) await openDetails(detailProduct);

      setSuccess(
        tier.is_active
          ? "قیمت پلکانی غیرفعال شد."
          : "قیمت پلکانی فعال شد."
      );
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "تغییر وضعیت قیمت ناموفق بود."
      );
    }
  }

  async function deleteTier(tier: PriceTier) {
    if (!window.confirm("این قیمت پلکانی حذف شود؟")) return;

    try {
      await request(`${URLS.tiers}${tier.id}/`, "DELETE");

      if (detailProduct) await openDetails(detailProduct);
      setSuccess("قیمت پلکانی حذف شد.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "حذف قیمت ناموفق بود."
      );
    }
  }

  if (authenticated === null) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#080808] text-white"
      >
        <LoaderCircle className="animate-spin text-[#d9ad78]" />
        <span className="mr-3">در حال بررسی نشست مدیر...</span>
      </main>
    );
  }

  if (authenticated === false) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#080808] px-5 text-white"
      >
        <div className="w-full max-w-md rounded-3xl border border-[#bd9568]/30 bg-[#151310] p-8 text-center">
          <EyeOff className="mx-auto text-[#d9ad78]" size={38} />
          <h1 className="mt-5 text-xl font-black text-[#e4bd8c]">
            دسترسی مدیر لازم است
          </h1>
          <p className="mt-3 text-sm leading-7 text-white/50">
            ابتدا از پنل مدیریت وارد حساب مدیر شو.
          </p>
          <a
            href="/admin"
            className="mt-6 block rounded-xl bg-gradient-to-l from-[#e5c18e] to-[#a97845] p-4 font-bold text-black"
          >
            رفتن به ورود مدیریت
          </a>
        </div>
      </main>
    );
  }

  const inStock = products.filter(
    p => Number(p.stock_quantity) > 0
  ).length;

  const outStock = products.filter(
    p => Number(p.stock_quantity) <= 0
  ).length;

  const featured = products.filter(
    p => p.is_featured
  ).length;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#080808] px-4 py-7 text-white sm:px-6"
    >
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs tracking-[.25em] text-[#bd9568]">
              JALALI COSMETICS · CONTROL CENTER
            </p>
            <h1 className="mt-3 text-2xl font-black text-[#e4bd8c] sm:text-3xl">
              مدیریت محصولات فروشگاه
            </h1>
            <p className="mt-2 text-xs text-white/40">
              مدیریت محصولات، موجودی، دسته‌بندی، برند، گالری و قیمت عمده
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                loadProducts();
                loadCollections().catch(e => {
                  setError(
                    e instanceof Error
                      ? e.message
                      : "بروزرسانی دسته‌بندی‌ها ناموفق بود."
                  );
                });
              }}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm hover:bg-white/5"
            >
              <RefreshCw size={16} />
              بروزرسانی
            </button>

            <button
              type="button"
              onClick={openNew}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#e5c18e] to-[#a97845] px-5 py-3 text-sm font-bold text-black"
            >
              <Plus size={18} />
              محصول جدید
            </button>
          </div>
        </header>

        {error && (
          <Notice
            type="error"
            text={error}
            onClose={() => setError("")}
          />
        )}

        {success && (
          <Notice
            type="success"
            text={success}
            onClose={() => setSuccess("")}
          />
        )}

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            icon={<Package />}
            label="کل نتایج"
            value={number(count)}
          />
          <Stat
            icon={<Boxes />}
            label="موجود در این صفحه"
            value={number(inStock)}
          />
          <Stat
            icon={<AlertTriangle />}
            label="ناموجود در این صفحه"
            value={number(outStock)}
          />
          <Stat
            icon={<Star />}
            label="ویژه در این صفحه"
            value={number(featured)}
          />
        </section>

        <section className="mb-6 rounded-2xl border border-[#bd9568]/20 bg-[#141311] p-4">
          <div className="mb-4 flex items-center gap-2 text-[#e4bd8c]">
            <Settings2 size={18} />
            <h2 className="text-sm font-bold">
              فیلتر و جست‌وجوی پیشرفته
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="relative">
              <Search
                className="absolute right-3 top-3.5 text-white/30"
                size={17}
              />
              <input
                value={search}
                onChange={e => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="نام، کد، بارکد یا توضیحات..."
                className="input pr-10"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={e => {
                setPage(1);
                setCategoryFilter(e.target.value);
              }}
              className="input"
            >
              <option value="">همه دسته‌بندی‌ها</option>
              {categories.map(c => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={brandFilter}
              onChange={e => {
                setPage(1);
                setBrandFilter(e.target.value);
              }}
              className="input"
            >
              <option value="">همه برندها</option>
              {brands.map(b => (
                <option key={b.id} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={activeFilter}
              onChange={e => {
                setPage(1);
                setActiveFilter(e.target.value);
              }}
              className="input"
            >
              <option value="">همه وضعیت‌های انتشار</option>
              <option value="true">فعال</option>
              <option value="false">غیرفعال</option>
            </select>

            <select
              value={stockFilter}
              onChange={e => {
                setPage(1);
                setStockFilter(e.target.value);
              }}
              className="input"
            >
              <option value="">همه وضعیت‌های موجودی</option>
              <option value="available">دارای موجودی</option>
              <option value="empty">ناموجود</option>
            </select>

            <select
              value={featuredFilter}
              onChange={e => {
                setPage(1);
                setFeaturedFilter(e.target.value);
              }}
              className="input"
            >
              <option value="">ویژه و عادی</option>
              <option value="true">فقط ویژه</option>
              <option value="false">فقط عادی</option>
            </select>
          </div>
        </section>

        <section className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <CollectionPanel
            title="دسته‌بندی‌ها"
            icon={<Layers size={18} />}
            items={categories}
            onAdd={() => openCollection("category")}
            onEdit={item => openCollection("category", item)}
            onDelete={item => removeCollection("category", item)}
          />

          <CollectionPanel
            title="برندها"
            icon={<Tag size={18} />}
            items={brands}
            onAdd={() => openCollection("brand")}
            onEdit={item => openCollection("brand", item)}
            onDelete={item => removeCollection("brand", item)}
          />
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#bd9568]/20 bg-[#141311]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5">
            <h2 className="font-bold text-[#e4bd8c]">
              فهرست محصولات
            </h2>
            <span className="text-xs text-white/40">
              {number(count)} نتیجه
            </span>
          </div>

          {loading ? (
            <div className="flex justify-center gap-3 p-14 text-sm text-white/50">
              <LoaderCircle className="animate-spin" />
              در حال دریافت اطلاعات...
            </div>
          ) : products.length === 0 ? (
            <div className="p-14 text-center text-sm text-white/40">
              محصولی با این شرایط پیدا نشد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-right text-sm">
                <thead className="bg-black/30 text-xs text-white/45">
                  <tr>
                    <th className="p-4">محصول</th>
                    <th className="p-4">کد</th>
                    <th className="p-4">قیمت فروش</th>
                    <th className="p-4">موجودی</th>
                    <th className="p-4">انتشار</th>
                    <th className="p-4">ویژه</th>
                    <th className="p-4">عملیات</th>
                  </tr>
                </thead>

                <tbody>
                  {products.map(product => (
                    <tr
                      key={product.id}
                      className="border-t border-white/5 hover:bg-white/[.025]"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 overflow-hidden rounded-xl border border-white/10 bg-black/30">
                            {product.image ? (
                              <img
                                src={imageUrl(product.image)}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package className="m-3 text-white/20" />
                            )}
                          </div>

                          <div>
                            <p className="font-bold">{product.name}</p>
                            <p className="mt-1 text-[10px] text-white/35">
                              {typeof product.category === "object"
                                ? product.category.name
                                : "دسته‌بندی"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td
                        dir="ltr"
                        className="p-4 text-xs text-white/60"
                      >
                        {product.sku}
                      </td>

                      <td className="p-4 text-xs text-[#e4bd8c]">
                        {money(product.public_price)}
                      </td>

                      <td className="p-4">
                        {number(product.stock_quantity)}
                      </td>

                      <td className="p-4">
                        <span
                          className={
                            product.is_active
                              ? "text-emerald-300"
                              : "text-red-300"
                          }
                        >
                          {product.is_active ? "فعال" : "غیرفعال"}
                        </span>
                      </td>

                      <td className="p-4">
                        {product.is_featured ? (
                          <Star
                            size={17}
                            className="text-[#e4bd8c]"
                          />
                        ) : (
                          "—"
                        )}
                      </td>

                      <td className="p-4">
                        <div className="flex gap-2">
                          <IconButton
                            title="ویرایش محصول"
                            onClick={() => openEdit(product)}
                          >
                            <Pencil size={16} />
                          </IconButton>

                          <IconButton
                            title="گالری و قیمت پلکانی"
                            onClick={() => openDetails(product)}
                          >
                            <ImageIcon size={16} />
                          </IconButton>

                          <IconButton
                            title="حذف محصول"
                            danger
                            onClick={() => removeProduct(product)}
                          >
                            <Trash2 size={16} />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-white/10 p-4">
            <button
              disabled={!previous || loading}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="page-btn"
            >
              <ChevronRight size={16} />
              قبلی
            </button>

            <span className="text-xs text-white/40">
              صفحه {number(page)}
            </span>

            <button
              disabled={!next || loading}
              onClick={() => setPage(p => p + 1)}
              className="page-btn"
            >
              بعدی
              <ChevronLeft size={16} />
            </button>
          </div>
        </section>
      </div>

      {modal && (
        <Modal
          title={editing ? "ویرایش محصول" : "ثبت محصول جدید"}
          onClose={() => !saving && setModal(false)}
        >
          {error && (
            <Notice
              type="error"
              text={error}
              onClose={() => setError("")}
            />
          )}

          <form onSubmit={saveProduct} className="space-y-6">
            <Section
              title="اطلاعات اصلی"
              icon={<Package size={17} />}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="نام محصول">
                  <input
                    required
                    className="input"
                    value={form.name}
                    onChange={e => setField("name", e.target.value)}
                  />
                </Field>

                <Field label="شناسه آدرس">
                  <input
                    required
                    dir="ltr"
                    className="input text-left"
                    value={form.slug}
                    onChange={e => setField("slug", e.target.value)}
                  />
                </Field>

                <Field label="کد محصول">
                  <input
                    required
                    dir="ltr"
                    className="input text-left"
                    value={form.sku}
                    onChange={e => setField("sku", e.target.value)}
                  />
                </Field>

                <Field label="بارکد">
                  <input
                    dir="ltr"
                    className="input text-left"
                    value={form.barcode}
                    onChange={e => setField("barcode", e.target.value)}
                  />
                </Field>

                <Field label="دسته‌بندی">
                  <select
                    required
                    className="input"
                    value={form.category}
                    onChange={e => setField("category", e.target.value)}
                  >
                    <option value="">انتخاب دسته‌بندی</option>
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="برند">
                  <select
                    className="input"
                    value={form.brand}
                    onChange={e => setField("brand", e.target.value)}
                  >
                    <option value="">بدون برند</option>
                    {brands.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </Section>

            <Section
              title="تصویر اصلی"
              icon={<ImagePlus size={17} />}
            >
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/30">
                  {preview ? (
                    <img
                      src={preview}
                      alt="پیش‌نمایش"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <ImagePlus className="text-white/20" />
                  )}
                </div>

                <label className="cursor-pointer rounded-xl border border-dashed border-[#bd9568]/50 px-5 py-4 text-sm text-[#e4bd8c]">
                  انتخاب تصویر
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0];

                      if (!file) return;

                      if (
                        !file.type.startsWith("image/") ||
                        file.size > 8 * 1024 * 1024
                      ) {
                        setError(
                          "تصویر باید معتبر و حداکثر ۸ مگابایت باشد."
                        );
                        e.target.value = "";
                        return;
                      }

                      setSelectedImage(file);
                      setPreview(URL.createObjectURL(file));
                    }}
                  />
                </label>
              </div>
            </Section>

            <Section
              title="توضیحات محصول"
              icon={<Tag size={17} />}
            >
              <Field label="توضیح کوتاه">
                <input
                  className="input"
                  value={form.short_description}
                  onChange={e =>
                    setField("short_description", e.target.value)
                  }
                />
              </Field>

              <Field label="توضیحات کامل">
                <textarea
                  className="input min-h-28"
                  value={form.description}
                  onChange={e =>
                    setField("description", e.target.value)
                  }
                />
              </Field>
            </Section>

            <Section
              title="قیمت و انبار"
              icon={<Boxes size={17} />}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="قیمت فروش (تومان)">
                  <input
                    type="number"
                    min="0"
                    required
                    className="input"
                    value={form.public_price}
                    onChange={e =>
                      setField("public_price", e.target.value)
                    }
                  />
                </Field>

                <Field label="قیمت خرید (تومان)">
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={form.cost_price}
                    onChange={e =>
                      setField("cost_price", e.target.value)
                    }
                  />
                </Field>

                <Field label="موجودی انبار">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className="input"
                    value={form.stock_quantity}
                    onChange={e =>
                      setField("stock_quantity", e.target.value)
                    }
                  />
                </Field>

                <Field label="حداقل سفارش">
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={form.minimum_order_quantity}
                    onChange={e =>
                      setField("minimum_order_quantity", e.target.value)
                    }
                  />
                </Field>

                <Field label="تعداد در کارتن">
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={form.units_per_carton}
                    onChange={e =>
                      setField("units_per_carton", e.target.value)
                    }
                  />
                </Field>

                <Field label="وزن (گرم)">
                  <input
                    type="number"
                    min="0"
                    className="input"
                    value={form.weight_grams}
                    onChange={e =>
                      setField("weight_grams", e.target.value)
                    }
                  />
                </Field>
              </div>
            </Section>

            <Section
              title="تنظیمات سئو"
              icon={<Search size={17} />}
            >
              <Field label="عنوان سئو">
                <input
                  className="input"
                  value={form.seo_title}
                  onChange={e =>
                    setField("seo_title", e.target.value)
                  }
                />
              </Field>

              <Field label="توضیحات سئو">
                <textarea
                  className="input min-h-20"
                  value={form.seo_description}
                  onChange={e =>
                    setField("seo_description", e.target.value)
                  }
                />
              </Field>
            </Section>

            <Section
              title="وضعیت محصول"
              icon={<Eye size={17} />}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Toggle
                  label="فعال در فروشگاه"
                  checked={form.is_active}
                  onChange={v => setField("is_active", v)}
                />

                <Toggle
                  label="محصول ویژه"
                  checked={form.is_featured}
                  onChange={v => setField("is_featured", v)}
                />
              </div>
            </Section>

            <div className="flex justify-end gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                disabled={saving}
                onClick={() => setModal(false)}
                className="rounded-xl border border-white/10 px-5 py-3 text-sm"
              >
                انصراف
              </button>

              <button
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#e5c18e] to-[#a97845] px-7 py-3 font-bold text-black disabled:opacity-50"
              >
                {saving ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}

                {saving ? "در حال ذخیره..." : "ذخیره محصول"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {collectionModal && (
        <Modal
          title={`${collectionEditing ? "ویرایش" : "افزودن"} ${
            collectionModal === "category" ? "دسته‌بندی" : "برند"
          }`}
          onClose={() => !collectionSaving && setCollectionModal(null)}
        >
          {error && (
            <Notice
              type="error"
              text={error}
              onClose={() => setError("")}
            />
          )}

          <form onSubmit={saveCollection} className="space-y-4">
            <Field label="نام">
              <input
                required
                className="input"
                value={collectionName}
                onChange={e => setCollectionName(e.target.value)}
              />
            </Field>

            <Field label="شناسه آدرس">
              <input
                required
                dir="ltr"
                className="input text-left"
                value={collectionSlug}
                onChange={e => setCollectionSlug(e.target.value)}
              />
            </Field>

            <Field label="توضیحات">
              <textarea
                className="input min-h-24"
                value={collectionDescription}
                onChange={e =>
                  setCollectionDescription(e.target.value)
                }
              />
            </Field>

            {collectionModal === "brand" && (
              <Field label="وب‌سایت رسمی برند">
                <input
                  dir="ltr"
                  className="input text-left"
                  placeholder="https://example.com"
                  value={collectionWebsite}
                  onChange={e =>
                    setCollectionWebsite(e.target.value)
                  }
                />
              </Field>
            )}

            <Toggle
              label="فعال باشد"
              checked={collectionActive}
              onChange={setCollectionActive}
            />

            <button
              disabled={collectionSaving}
              className="w-full rounded-xl bg-gradient-to-l from-[#e5c18e] to-[#a97845] p-4 font-bold text-black disabled:opacity-50"
            >
              {collectionSaving ? (
                <LoaderCircle className="ml-2 inline animate-spin" />
              ) : (
                <Save size={17} className="ml-2 inline" />
              )}
              ذخیره
            </button>
          </form>
        </Modal>
      )}

      {detailProduct && (
        <Modal
          title={`گالری و قیمت پلکانی · ${detailProduct.name}`}
          onClose={() => {
            setDetailProduct(null);
            setGallery([]);
            setTiers([]);
          }}
        >
          {error && (
            <Notice
              type="error"
              text={error}
              onClose={() => setError("")}
            />
          )}

          {detailLoading ? (
            <div className="flex justify-center gap-3 p-10 text-white/50">
              <LoaderCircle className="animate-spin" />
              در حال دریافت جزئیات...
            </div>
          ) : (
            <div className="space-y-7">
              <Section
                title="گالری تصاویر"
                icon={<ImageIcon size={17} />}
              >
                <form
                  onSubmit={addGalleryImage}
                  className="mb-4 space-y-3 rounded-xl border border-white/10 p-4"
                >
                  <input
                    type="file"
                    accept="image/*"
                    onChange={e =>
                      setGalleryFile(e.target.files?.[0] || null)
                    }
                    className="block w-full text-xs text-white/60"
                  />

                  <input
                    className="input"
                    placeholder="متن جایگزین تصویر"
                    value={galleryAlt}
                    onChange={e => setGalleryAlt(e.target.value)}
                  />

                  <button className="rounded-lg bg-[#bd9568] px-4 py-2 text-sm font-bold text-black">
                    افزودن تصویر
                  </button>
                </form>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {gallery.map(item => (
                    <div
                      key={item.id}
                      className="overflow-hidden rounded-xl border border-white/10"
                    >
                      <img
                        src={imageUrl(item.image)}
                        alt={item.alt_text || ""}
                        className="h-32 w-full object-cover"
                      />

                      <div className="space-y-2 p-2">
                        <p className="truncate text-[10px] text-white/50">
                          {item.alt_text || "بدون متن جایگزین"}
                        </p>

                        {item.is_primary && (
                          <span className="text-[10px] text-[#e4bd8c]">
                            تصویر اصلی
                          </span>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <IconButton
                            title="ویرایش تصویر"
                            onClick={() => editGalleryImage(item)}
                          >
                            <Pencil size={13} />
                          </IconButton>

                          {!item.is_primary && (
                            <IconButton
                              title="انتخاب به‌عنوان تصویر اصلی"
                              onClick={() => setPrimaryImage(item)}
                            >
                              <Star size={13} />
                            </IconButton>
                          )}

                          <IconButton
                            title="حذف تصویر"
                            danger
                            onClick={() => deleteGalleryImage(item)}
                          >
                            <Trash2 size={13} />
                          </IconButton>
                        </div>
                      </div>
                    </div>
                  ))}

                  {!gallery.length && (
                    <p className="text-xs text-white/40">
                      تصویری در گالری ثبت نشده است.
                    </p>
                  )}
                </div>
              </Section>

              <Section
                title="قیمت‌گذاری پلکانی عمده"
                icon={<Tag size={17} />}
              >
                <form
                  onSubmit={addTier}
                  className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-3"
                >
                  <Field label="حداقل تعداد">
                    <input
                      type="number"
                      min="1"
                      className="input"
                      value={tierQuantity}
                      onChange={e => setTierQuantity(e.target.value)}
                    />
                  </Field>

                  <Field label="قیمت هر واحد">
                    <input
                      type="number"
                      min="0"
                      className="input"
                      value={tierPrice}
                      onChange={e => setTierPrice(e.target.value)}
                    />
                  </Field>

                  <button className="self-end rounded-xl bg-[#bd9568] p-3 font-bold text-black">
                    ثبت قیمت
                  </button>
                </form>

                <div className="mt-3 space-y-2">
                  {tiers.map(tier => (
                    <div
                      key={tier.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3 text-sm"
                    >
                      <div>
                        <p>
                          از {number(tier.minimum_quantity)} عدد ·{" "}
                          {money(tier.unit_price)}
                        </p>
                        <p
                          className={
                            tier.is_active
                              ? "mt-1 text-[10px] text-emerald-300"
                              : "mt-1 text-[10px] text-red-300"
                          }
                        >
                          {tier.is_active ? "فعال" : "غیرفعال"}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <IconButton
                          title="ویرایش قیمت"
                          onClick={() => editTier(tier)}
                        >
                          <Pencil size={14} />
                        </IconButton>

                        <IconButton
                          title={
                            tier.is_active ? "غیرفعال کردن" : "فعال کردن"
                          }
                          onClick={() => toggleTier(tier)}
                        >
                          {tier.is_active ? (
                            <EyeOff size={14} />
                          ) : (
                            <Eye size={14} />
                          )}
                        </IconButton>

                        <IconButton
                          title="حذف قیمت"
                          danger
                          onClick={() => deleteTier(tier)}
                        >
                          <Trash2 size={14} />
                        </IconButton>
                      </div>
                    </div>
                  ))}

                  {!tiers.length && (
                    <p className="text-xs text-white/40">
                      قیمت پلکانی ثبت نشده است.
                    </p>
                  )}
                </div>
              </Section>
            </div>
          )}
        </Modal>
      )}

      <style jsx global>{`
        .input {
          width: 100%;
          min-width: 0;
          border: 1px solid rgba(255,255,255,.11);
          border-radius: 12px;
          background: rgba(0,0,0,.3);
          padding: 13px 14px;
          color: white;
          font-size: 13px;
          outline: none;
        }
        .input:focus {
          border-color: rgba(217,173,120,.8);
        }
        .input::placeholder {
          color: rgba(255,255,255,.3);
        }
        .input option {
          background: #171511;
          color: white;
        }
        .page-btn {
          display: flex;
          align-items: center;
          gap: 7px;
          border: 1px solid rgba(255,255,255,.1);
          border-radius: 10px;
          padding: 9px 13px;
          font-size: 12px;
        }
        .page-btn:disabled {
          opacity: .3;
          cursor: not-allowed;
        }
      `}</style>
    </main>
  );
}

function Notice({
  type,
  text,
  onClose,
}: {
  type: "error" | "success";
  text: string;
  onClose: () => void;
}) {
  const bad = type === "error";

  return (
    <div
      className={`mb-4 flex items-start justify-between gap-3 rounded-xl border p-4 text-xs leading-6 ${
        bad
          ? "border-red-500/30 bg-red-500/10 text-red-300"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      }`}
    >
      <span className="flex items-start gap-2">
        {bad ? (
          <AlertTriangle size={16} />
        ) : (
          <CheckCircle2 size={16} />
        )}
        {text}
      </span>

      <button type="button" onClick={onClose}>
        <X size={15} />
      </button>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-[#bd9568]/20 bg-[#141311] p-5">
      <div className="flex items-center justify-between text-xs text-white/45">
        {label}
        <span className="text-[#e4bd8c]">{icon}</span>
      </div>

      <p className="mt-4 text-2xl font-black text-[#e4bd8c]">
        {value}
      </p>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2 text-xs text-white/60">
      {label}
      {children}
    </label>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2 text-sm font-bold text-[#e4bd8c]">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 p-4 text-sm">
      {label}
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        className="h-5 w-5 accent-[#bd9568]"
      />
    </label>
  );
}

function IconButton({
  children,
  onClick,
  title,
  danger,
}: {
  children: ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`rounded-lg border p-2 ${
        danger
          ? "border-red-500/20 text-red-300 hover:bg-red-500/10"
          : "border-white/10 text-white/60 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm">
      <div className="my-auto max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#bd9568]/25 bg-[#141311]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#141311] p-5">
          <h2 className="font-black text-[#e4bd8c]">
            {title}
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 p-2"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 sm:p-7">
          {children}
        </div>
      </div>
    </div>
  );
}

function CollectionPanel({
  title,
  icon,
  items,
  onAdd,
  onEdit,
  onDelete,
}: {
  title: string;
  icon: ReactNode;
  items: (Category | Brand)[];
  onAdd: () => void;
  onEdit: (item: Category | Brand) => void;
  onDelete: (item: Category | Brand) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#bd9568]/20 bg-[#141311] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#e4bd8c]">
          {icon}
          {title}
        </h3>

        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-1 rounded-lg bg-[#bd9568] px-3 py-2 text-xs font-bold text-black"
        >
          <Plus size={14} />
          افزودن
        </button>
      </div>

      <div className="space-y-2">
        {items.map(item => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm">{item.name}</p>
              <p
                dir="ltr"
                className="mt-1 truncate text-left text-[10px] text-white/30"
              >
                {item.slug}
              </p>
            </div>

            <div className="flex gap-2">
              <IconButton
                title="ویرایش"
                onClick={() => onEdit(item)}
              >
                <Pencil size={14} />
              </IconButton>

              <IconButton
                title="حذف"
                danger
                onClick={() => onDelete(item)}
              >
                <Trash2 size={14} />
              </IconButton>
            </div>
          </div>
        ))}

        {!items.length && (
          <p className="py-4 text-center text-xs text-white/35">
            موردی ثبت نشده است.
          </p>
        )}
      </div>
    </div>
  );
}
