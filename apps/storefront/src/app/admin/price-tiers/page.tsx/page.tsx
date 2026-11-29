"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgePercent,
  CheckCircle2,
  Edit3,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  AlertTriangle,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const URLS = {
  me: "/api/store/admin/auth/me/",
  csrf: "/api/store/admin/auth/csrf/",
  products: "/api/admin/store/products/products/",
  tiers: "/api/admin/store/products/price-tiers/",
};

type Product = {
  id: string;
  name: string;
  sku: string;
  public_price: number;
  is_active: boolean;
};

type PriceTier = {
  id: number | string;
  product: string;
  minimum_quantity: number;
  unit_price: number;
  is_active: boolean;
  created_at?: string;
};

type TierForm = {
  product: string;
  minimum_quantity: string;
  unit_price: string;
  is_active: boolean;
};

const EMPTY_FORM: TierForm = {
  product: "",
  minimum_quantity: "10",
  unit_price: "",
  is_active: true,
};

async function apiRequest(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const raw = await response.text();
  let data: any = {};

  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(`پاسخ سرور قابل خواندن نیست؛ کد ${response.status}`);
    }
  }

  if (!response.ok) {
    throw new Error(
      data?.detail ||
      data?.message ||
      `خطای سرور (${response.status})`
    );
  }

  return data;
}

function extractList<T>(data: any): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function faNumber(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value || 0);
}

function toman(value: number) {
  return `${faNumber(value)} تومان`;
}

export default function AdminPriceTiersPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [tiers, setTiers] = useState<PriceTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [form, setForm] = useState<TierForm>(EMPTY_FORM);

  const productMap = useMemo(() => {
    return new Map(products.map(product => [String(product.id), product]));
  }, [products]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const [productData, tierData] = await Promise.all([
        apiRequest(URLS.products),
        apiRequest(URLS.tiers),
      ]);

      setProducts(extractList<Product>(productData));
      setTiers(extractList<PriceTier>(tierData));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "دریافت اطلاعات قیمت‌ها ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function verifyAdmin() {
      try {
        const data = await apiRequest(URLS.me);

        if (!data?.success || !data?.user) {
          throw new Error("نشست مدیریتی معتبر نیست.");
        }

        if (active) await loadData();
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "دسترسی مدیریتی تأیید نشد."
          );
          setLoading(false);
        }
      }
    }

    verifyAdmin();

    return () => {
      active = false;
    };
  }, [loadData]);

  const filteredTiers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return tiers.filter(tier => {
      const product = productMap.get(String(tier.product));

      const matchesSearch =
        !term ||
        product?.name?.toLowerCase().includes(term) ||
        product?.sku?.toLowerCase().includes(term) ||
        String(tier.minimum_quantity).includes(term);

      const matchesProduct =
        !productFilter || String(tier.product) === productFilter;

      const matchesActive =
        activeFilter === "all" ||
        (activeFilter === "active" && tier.is_active) ||
        (activeFilter === "inactive" && !tier.is_active);

      return matchesSearch && matchesProduct && matchesActive;
    });
  }, [tiers, productMap, search, productFilter, activeFilter]);

  const activeCount = tiers.filter(tier => tier.is_active).length;
  const inactiveCount = tiers.length - activeCount;

  function openCreate() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      product: products[0] ? String(products[0].id) : "",
    });
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  function openEdit(tier: PriceTier) {
    setEditingId(tier.id);
    setForm({
      product: String(tier.product),
      minimum_quantity: String(tier.minimum_quantity),
      unit_price: String(tier.unit_price),
      is_active: tier.is_active,
    });
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  function updateForm<K extends keyof TierForm>(
    key: K,
    value: TierForm[K]
  ) {
    setForm(current => ({ ...current, [key]: value }));
  }

  async function getCsrfToken() {
    const data = await apiRequest(URLS.csrf);

    if (!data?.csrfToken) {
      throw new Error("دریافت توکن امنیتی ناموفق بود.");
    }

    return data.csrfToken as string;
  }

  async function saveTier(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const quantity = Number(form.minimum_quantity);
    const price = Number(form.unit_price);

    if (!form.product) {
      setError("ابتدا یک محصول انتخاب کن.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("حداقل تعداد باید عدد صحیح و حداقل یک باشد.");
      return;
    }

    if (!Number.isInteger(price) || price < 0) {
      setError("قیمت باید عدد صحیح و صفر یا بیشتر باشد.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const csrfToken = await getCsrfToken();

      const payload = {
        product: form.product,
        minimum_quantity: quantity,
        unit_price: price,
        is_active: form.is_active,
      };

      const url = editingId !== null
        ? `${URLS.tiers}${encodeURIComponent(String(editingId))}/`
        : URLS.tiers;

      const data = await apiRequest(url, {
        method: editingId !== null ? "PATCH" : "POST",
        headers: { "X-CSRFToken": csrfToken },
        body: JSON.stringify(payload),
      });

      if (editingId !== null) {
        setTiers(current =>
          current.map(tier =>
            String(tier.id) === String(editingId)
              ? { ...tier, ...data }
              : tier
          )
        );
        setSuccess("قیمت پلکانی با موفقیت ویرایش شد.");
      } else {
        setTiers(current => [data, ...current]);
        setSuccess("قیمت پلکانی جدید ثبت شد.");
      }

      setModalOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ذخیره قیمت پلکانی ناموفق بود."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteTier(tier: PriceTier) {
    const product = productMap.get(String(tier.product));
    const confirmed = window.confirm(
      `قیمت پلکانی ${product?.name || "این محصول"} برای حداقل ${tier.minimum_quantity} عدد حذف شود؟`
    );

    if (!confirmed) return;

    setDeleting(tier.id);
    setError("");
    setSuccess("");

    try {
      const csrfToken = await getCsrfToken();

      await apiRequest(
        `${URLS.tiers}${encodeURIComponent(String(tier.id))}/`,
        {
          method: "DELETE",
          headers: { "X-CSRFToken": csrfToken },
        }
      );

      setTiers(current =>
        current.filter(item => String(item.id) !== String(tier.id))
      );

      setSuccess("قیمت پلکانی حذف شد.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "حذف قیمت پلکانی انجام نشد."
      );
    } finally {
      setDeleting(null);
    }
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#0b0b0d] px-4 py-7 text-white sm:px-6"
    >
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-[#c99a86]/25 bg-[#c99a86]/10 p-3 text-[#c99a86]">
              <BadgePercent size={26} />
            </div>
            <div>
              <p className="text-xs tracking-[3px] text-[#c99a86]">
                JALALI COSMETICS
              </p>
              <h1 className="mt-1 text-xl font-black">
                مدیریت قیمت‌های پلکانی
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-white/70"
            >
              <ArrowRight size={16} />
              داشبورد
            </Link>
            <button
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-white/70 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              بروزرسانی
            </button>
            <button
              onClick={openCreate}
              disabled={products.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[#c99a86] px-4 py-2.5 text-sm font-black text-[#171313] disabled:opacity-40"
            >
              <Plus size={17} />
              ثبت قیمت جدید
            </button>
          </div>
        </header>

        <section className="mt-7 rounded-3xl border border-[#c99a86]/20 bg-gradient-to-l from-[#241d1a] to-[#151414] p-6">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#c99a86]/25 bg-[#c99a86]/10 px-3 py-1.5 text-xs text-[#e4c2b2]">
                <ShieldCheck size={14} />
                مدیریت فروش عمده
              </div>
              <h2 className="mt-4 text-2xl font-black">
                سیستم قیمت‌گذاری بر اساس تعداد خرید
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-white/50">
                برای محصولات مختلف، حداقل تعداد خرید و قیمت هر واحد را
                تعریف کن. قیمت‌ها در مدل قیمت پلکانی بک‌اند ذخیره می‌شوند.
              </p>
            </div>
            <BadgePercent size={48} className="text-[#c99a86]" />
          </div>
        </section>

        {error && (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-200">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <p className="flex-1 leading-7">{error}</p>
            <button onClick={() => setError("")} aria-label="بستن">×</button>
          </div>
        )}

        {success && (
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 size={18} />
            {success}
          </div>
        )}

        <section className="mt-7 grid gap-4 sm:grid-cols-3">
          {[
            ["کل قیمت‌های پلکانی", tiers.length],
            ["قیمت‌های فعال", activeCount],
            ["قیمت‌های غیرفعال", inactiveCount],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="rounded-3xl border border-[#c99a86]/15 bg-[#151414] p-5"
            >
              <p className="text-sm text-white/50">{label}</p>
              <p className="mt-3 text-3xl font-black text-white">
                {faNumber(Number(value))}
              </p>
            </div>
          ))}
        </section>

        <section className="mt-8 rounded-3xl border border-white/10 bg-[#151414] p-5">
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-black">فهرست قیمت‌های عمده</h2>
              <p className="mt-1 text-xs text-white/40">
                مدیریت، جست‌وجو، ویرایش و حذف قیمت‌های ثبت‌شده
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30"
                />
                <input
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="جست‌وجوی محصول یا کد..."
                  className="w-full rounded-xl border border-white/10 bg-black/20 py-3 pr-11 pl-4 text-sm outline-none focus:border-[#c99a86]/50"
                />
              </div>

              <select
                value={productFilter}
                onChange={event => setProductFilter(event.target.value)}
                className="rounded-xl border border-white/10 bg-[#0b0b0d] px-4 py-3 text-sm text-white outline-none"
              >
                <option value="">همه محصولات</option>
                {products.map(product => (
                  <option key={product.id} value={String(product.id)}>
                    {product.name}
                  </option>
                ))}
              </select>

              <select
                value={activeFilter}
                onChange={event => setActiveFilter(event.target.value)}
                className="rounded-xl border border-white/10 bg-[#0b0b0d] px-4 py-3 text-sm text-white outline-none"
              >
                <option value="all">همه وضعیت‌ها</option>
                <option value="active">فعال</option>
                <option value="inactive">غیرفعال</option>
              </select>
            </div>
          </div>

          {loading && (
            <div className="flex items-center justify-center gap-3 py-14 text-sm text-white/50">
              <LoaderCircle size={20} className="animate-spin text-[#c99a86]" />
              در حال دریافت اطلاعات...
            </div>
          )}

          {!loading && filteredTiers.length === 0 && (
            <div className="py-14 text-center">
              <BadgePercent size={38} className="mx-auto text-white/20" />
              <p className="mt-4 text-sm text-white/50">
                قیمت پلکانی مطابق فیلترها پیدا نشد.
              </p>
              {products.length > 0 && (
                <button
                  onClick={openCreate}
                  className="mt-5 rounded-xl bg-[#c99a86] px-5 py-3 text-sm font-bold text-[#171313]"
                >
                  ثبت اولین قیمت
                </button>
              )}
            </div>
          )}

          {!loading && filteredTiers.length > 0 && (
            <div className="mt-5 space-y-3">
              {filteredTiers.map(tier => {
                const product = productMap.get(String(tier.product));

                return (
                  <article
                    key={tier.id}
                    className="rounded-2xl border border-white/10 bg-black/20 p-4"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold">
                            {product?.name || "محصول حذف‌شده یا نامشخص"}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] ${
                              tier.is_active
                                ? "bg-emerald-400/10 text-emerald-300"
                                : "bg-white/10 text-white/40"
                            }`}
                          >
                            {tier.is_active ? "فعال" : "غیرفعال"}
                          </span>
                        </div>

                        <p className="mt-2 text-xs text-white/40">
                          کد محصول: {product?.sku || "—"}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-5 text-sm">
                          <span className="text-white/60">
                            حداقل خرید:{" "}
                            <strong className="text-[#e4c2b2]">
                              {faNumber(tier.minimum_quantity)} عدد
                            </strong>
                          </span>
                          <span className="text-white/60">
                            قیمت هر واحد:{" "}
                            <strong className="text-[#e4c2b2]">
                              {toman(tier.unit_price)}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => openEdit(tier)}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#c99a86]/30 px-4 py-3 text-xs text-[#e4c2b2] hover:bg-[#c99a86]/10"
                        >
                          <Edit3 size={15} />
                          ویرایش
                        </button>
                        <button
                          onClick={() => deleteTier(tier)}
                          disabled={deleting === tier.id}
                          className="inline-flex items-center gap-2 rounded-xl border border-red-400/20 px-4 py-3 text-xs text-red-300 hover:bg-red-400/10 disabled:opacity-50"
                        >
                          {deleting === tier.id ? (
                            <LoaderCircle size={15} className="animate-spin" />
                          ) : (
                            <Trash2 size={15} />
                          )}
                          حذف
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4">
            <div className="my-auto w-full max-w-xl rounded-3xl border border-[#c99a86]/20 bg-[#171515] p-5 shadow-2xl sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">
                    {editingId !== null
                      ? "ویرایش قیمت پلکانی"
                      : "ثبت قیمت پلکانی جدید"}
                  </h2>
                  <p className="mt-1 text-xs text-white/40">
                    اطلاعات قیمت عمده محصول
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-xl border border-white/10 p-2 text-white/60"
                  aria-label="بستن پنجره"
                >
                  <X size={19} />
                </button>
              </div>

              <form onSubmit={saveTier} className="mt-6 space-y-5">
                <div>
                  <label className="mb-2 block text-sm text-white/60">
                    انتخاب محصول
                  </label>
                  <select
                    required
                    value={form.product}
                    onChange={event =>
                      updateForm("product", event.target.value)
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-4 py-3 text-sm text-white outline-none focus:border-[#c99a86]/50"
                  >
                    <option value="">انتخاب محصول</option>
                    {products.map(product => (
                      <option key={product.id} value={String(product.id)}>
                        {product.name} — {product.sku}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm text-white/60">
                      حداقل تعداد خرید
                    </label>
                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={form.minimum_quantity}
                      onChange={event =>
                        updateForm("minimum_quantity", event.target.value)
                      }
                      className="w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-4 py-3 text-sm outline-none focus:border-[#c99a86]/50"
                      placeholder="مثلاً ۱۰"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm text-white/60">
                      قیمت هر واحد (تومان)
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      step="1"
                      value={form.unit_price}
                      onChange={event =>
                        updateForm("unit_price", event.target.value)
                      }
                      className="w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-4 py-3 text-sm outline-none focus:border-[#c99a86]/50"
                      placeholder="قیمت عمده"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={event =>
                      updateForm("is_active", event.target.checked)
                    }
                    className="size-4 accent-[#c99a86]"
                  />
                  <span className="text-sm text-white/70">
                    این قیمت پلکانی فعال باشد
                  </span>
                </label>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#c99a86] px-5 py-3 text-sm font-black text-[#171313] disabled:opacity-50"
                  >
                    {saving ? (
                      <LoaderCircle size={17} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={17} />
                    )}
                    {editingId !== null ? "ذخیره ویرایش" : "ثبت قیمت"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    disabled={saving}
                    className="rounded-xl border border-white/10 px-5 py-3 text-sm text-white/60"
                  >
                    انصراف
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <footer className="mt-10 border-t border-white/10 pt-5 text-center">
          <p className="text-xs text-white/30">
            JALALI COSMETICS · WHOLESALE PRICE MANAGEMENT
          </p>
          <p className="mt-2 text-[11px] text-white/20">
            API: {API_BASE}
          </p>
        </footer>
      </div>
    </main>
  );
}
