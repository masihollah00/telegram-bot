"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  LoaderCircle,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  Warehouse,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const PRODUCTS_URL = "/api/admin/store/products/products/";
const ME_URL = "/api/store/admin/auth/me/";
const CSRF_URL = "/api/store/admin/auth/csrf/";

type Product = {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  stock_quantity: number;
  availability: "in_stock" | "out_of_stock";
  public_price: number;
  cost_price: number;
  category?: { name?: string } | null;
  brand?: { name?: string } | null;
  is_active: boolean;
};

type FilterType = "all" | "available" | "empty" | "low";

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
      `خطای سرور: ${response.status}`
    );
  }

  return data;
}

function extractProducts(data: any): Product[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function numberFa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value || 0);
}

function money(value: number) {
  return `${numberFa(value)} تومان`;
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: number;
  description: string;
  icon: typeof Package;
}) {
  return (
    <div className="rounded-3xl border border-[#c99a86]/15 bg-[#151414] p-5">
      <div className="flex items-center justify-between">
        <div className="rounded-2xl bg-[#c99a86]/10 p-3 text-[#c99a86]">
          <Icon size={23} />
        </div>
        <span className="text-xs text-white/30">JALALI</span>
      </div>
      <p className="mt-5 text-sm text-white/50">{title}</p>
      <p className="mt-2 text-3xl font-black tabular-nums text-white">
        {numberFa(value)}
      </p>
      <p className="mt-2 text-xs text-white/35">{description}</p>
    </div>
  );
}

export default function AdminInventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest(PRODUCTS_URL);
      setProducts(extractProducts(data));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "دریافت اطلاعات انبار ناموفق بود."
      );
    } finally {
      setLoading(false);
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function verify() {
      try {
        const data = await apiRequest(ME_URL);

        if (!data?.success || !data?.user) {
          throw new Error("نشست مدیریتی معتبر نیست.");
        }

        if (active) await loadProducts();
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "تأیید دسترسی مدیر انجام نشد."
          );
          setChecking(false);
        }
      }
    }

    verify();

    return () => {
      active = false;
    };
  }, [loadProducts]);

  const stats = useMemo(() => {
    const total = products.length;
    const available = products.filter(p => p.stock_quantity > 0).length;
    const empty = products.filter(p => p.stock_quantity <= 0).length;
    const low = products.filter(
      p => p.stock_quantity > 0 && p.stock_quantity <= 5
    ).length;
    const totalUnits = products.reduce(
      (sum, product) => sum + (Number(product.stock_quantity) || 0),
      0
    );

    return { total, available, empty, low, totalUnits };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter(product => {
      const matchesSearch =
        !term ||
        product.name?.toLowerCase().includes(term) ||
        product.sku?.toLowerCase().includes(term) ||
        product.barcode?.toLowerCase().includes(term) ||
        product.category?.name?.toLowerCase().includes(term) ||
        product.brand?.name?.toLowerCase().includes(term);

      const matchesFilter =
        filter === "all" ||
        (filter === "available" && product.stock_quantity > 0) ||
        (filter === "empty" && product.stock_quantity <= 0) ||
        (filter === "low" &&
          product.stock_quantity > 0 &&
          product.stock_quantity <= 5);

      return matchesSearch && matchesFilter;
    });
  }, [products, search, filter]);

  function updateDraft(id: string, value: string) {
    setDrafts(current => ({ ...current, [id]: value }));
  }

  async function saveStock(product: Product) {
    const raw = drafts[product.id];

    if (raw === undefined || raw.trim() === "") {
      setError("مقدار موجودی را وارد کن.");
      return;
    }

    const quantity = Number(raw);

    if (!Number.isInteger(quantity) || quantity < 0) {
      setError("موجودی باید یک عدد صحیح و صفر یا بیشتر باشد.");
      return;
    }

    setSavingId(product.id);
    setError("");
    setSuccess("");

    try {
      const csrfData = await apiRequest(CSRF_URL);
      const csrfToken = csrfData?.csrfToken;

      if (!csrfToken) {
        throw new Error("دریافت توکن امنیتی ناموفق بود.");
      }

      const updated = await apiRequest(
        `${PRODUCTS_URL}${encodeURIComponent(product.id)}/`,
        {
          method: "PATCH",
          headers: { "X-CSRFToken": csrfToken },
          body: JSON.stringify({ stock_quantity: quantity }),
        }
      );

      const savedProduct = updated?.id ? updated : {
        ...product,
        stock_quantity: quantity,
        availability: quantity > 0 ? "in_stock" : "out_of_stock",
      };

      setProducts(current =>
        current.map(item =>
          item.id === product.id ? { ...item, ...savedProduct } : item
        )
      );

      setDrafts(current => {
        const next = { ...current };
        delete next[product.id];
        return next;
      });

      setSuccess(`موجودی «${product.name}» با موفقیت به‌روزرسانی شد.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ذخیره موجودی انجام نشد."
      );
    } finally {
      setSavingId(null);
    }
  }

  if (checking) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#0b0b0d] text-white"
      >
        <div className="text-center">
          <LoaderCircle
            size={36}
            className="mx-auto animate-spin text-[#c99a86]"
          />
          <p className="mt-4 text-sm text-white/50">
            در حال بررسی دسترسی مدیریتی...
          </p>
        </div>
      </main>
    );
  }

  if (error && products.length === 0) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#0b0b0d] px-5 text-white"
      >
        <div className="w-full max-w-lg rounded-3xl border border-red-400/20 bg-[#151414] p-7 text-center">
          <AlertTriangle size={35} className="mx-auto text-red-300" />
          <h1 className="mt-4 text-xl font-black">
            دریافت اطلاعات انبار ناموفق بود
          </h1>
          <p className="mt-3 text-sm leading-7 text-red-200/80">{error}</p>
          <button
            onClick={loadProducts}
            className="mt-6 rounded-xl bg-[#c99a86] px-6 py-3 font-bold text-[#171313]"
          >
            تلاش دوباره
          </button>
          <Link
            href="/admin"
            className="mt-4 block text-sm text-white/50"
          >
            بازگشت به مدیریت
          </Link>
        </div>
      </main>
    );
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
              <Warehouse size={26} />
            </div>
            <div>
              <p className="text-xs tracking-[3px] text-[#c99a86]">
                JALALI COSMETICS
              </p>
              <h1 className="mt-1 text-xl font-black">
                مدیریت انبار و موجودی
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
              onClick={loadProducts}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-[#c99a86]/30 px-4 py-2.5 text-sm text-[#e4c2b2] disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              بروزرسانی
            </button>
          </div>
        </header>

        <section className="mt-7 rounded-3xl border border-[#c99a86]/20 bg-gradient-to-l from-[#241d1a] to-[#151414] p-6">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#c99a86]/25 bg-[#c99a86]/10 px-3 py-1.5 text-xs text-[#e4c2b2]">
                <ShieldCheck size={14} />
                پنل کنترل موجودی
              </div>
              <h2 className="mt-4 text-2xl font-black">
                مرکز کنترل انبار فروشگاه
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-white/50">
                موجودی واقعی محصولات را مشاهده و اصلاح کن. تغییرات مستقیماً
                از طریق API مدیریت محصولات در بک‌اند ذخیره می‌شوند.
              </p>
            </div>
            <Boxes size={48} className="text-[#c99a86]" />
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

        <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="کل محصولات"
            value={stats.total}
            description="محصولات دریافت‌شده از API"
            icon={Package}
          />
          <StatCard
            title="دارای موجودی"
            value={stats.available}
            description="محصولات با موجودی بیشتر از صفر"
            icon={CheckCircle2}
          />
          <StatCard
            title="ناموجود"
            value={stats.empty}
            description="محصولات بدون موجودی"
            icon={AlertTriangle}
          />
          <StatCard
            title="تعداد کل واحدها"
            value={stats.totalUnits}
            description={`${numberFa(stats.low)} محصول با موجودی کم`}
            icon={Boxes}
          />
        </section>

        <section className="mt-8 rounded-3xl border border-white/10 bg-[#151414] p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-black">فهرست موجودی محصولات</h2>
              <p className="mt-1 text-xs text-white/40">
                {numberFa(filteredProducts.length)} محصول در نتیجه فیلتر
              </p>
            </div>

            <div className="relative w-full lg:max-w-sm">
              <Search
                size={18}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30"
              />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="جست‌وجوی نام، کد، برند یا دسته..."
                className="w-full rounded-xl border border-white/10 bg-black/20 py-3 pr-11 pl-4 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#c99a86]/50"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {([
              ["all", "همه محصولات"],
              ["available", "موجود"],
              ["empty", "ناموجود"],
              ["low", "موجودی کم"],
            ] as [FilterType, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`rounded-xl px-4 py-2 text-xs transition ${
                  filter === key
                    ? "bg-[#c99a86] font-bold text-[#171313]"
                    : "border border-white/10 text-white/60 hover:border-[#c99a86]/40"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading && (
            <div className="flex items-center justify-center gap-3 py-12 text-sm text-white/50">
              <LoaderCircle size={20} className="animate-spin text-[#c99a86]" />
              در حال دریافت محصولات...
            </div>
          )}

          {!loading && filteredProducts.length === 0 && (
            <div className="py-14 text-center">
              <Package size={36} className="mx-auto text-white/20" />
              <p className="mt-4 text-sm text-white/50">
                محصولی مطابق جست‌وجو پیدا نشد.
              </p>
            </div>
          )}

          {!loading && filteredProducts.length > 0 && (
            <div className="mt-5 space-y-3">
              {filteredProducts.map(product => {
                const draft = drafts[product.id] ?? String(product.stock_quantity);
                const isLow =
                  product.stock_quantity > 0 &&
                  product.stock_quantity <= 5;

                return (
                  <article
                    key={product.id}
                    className="rounded-2xl border border-white/10 bg-black/20 p-4"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-white">
                            {product.name}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] ${
                              product.stock_quantity <= 0
                                ? "bg-red-400/10 text-red-300"
                                : isLow
                                  ? "bg-amber-400/10 text-amber-200"
                                  : "bg-emerald-400/10 text-emerald-300"
                            }`}
                          >
                            {product.stock_quantity <= 0
                              ? "ناموجود"
                              : isLow
                                ? "موجودی کم"
                                : "موجود"}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/40">
                          <span>کد: {product.sku || "—"}</span>
                          <span>دسته: {product.category?.name || "—"}</span>
                          <span>برند: {product.brand?.name || "—"}</span>
                        </div>

                        <p className="mt-2 text-xs text-white/50">
                          قیمت فروش: {money(product.public_price)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-end gap-3">
                        <div>
                          <label
                            htmlFor={`stock-${product.id}`}
                            className="mb-2 block text-xs text-white/50"
                          >
                            موجودی جدید
                          </label>
                          <input
                            id={`stock-${product.id}`}
                            type="number"
                            min="0"
                            step="1"
                            inputMode="numeric"
                            value={draft}
                            onChange={event =>
                              updateDraft(product.id, event.target.value)
                            }
                            className="w-32 rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-3 text-center text-sm text-white outline-none focus:border-[#c99a86]/60"
                          />
                        </div>

                        <button
                          onClick={() => saveStock(product)}
                          disabled={savingId === product.id}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#c99a86] px-5 py-3 text-xs font-black text-[#171313] transition hover:bg-[#d8ad9a] disabled:opacity-50"
                        >
                          {savingId === product.id ? (
                            <LoaderCircle size={16} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={16} />
                          )}
                          ذخیره موجودی
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="mt-10 border-t border-white/10 pt-5 text-center">
          <p className="text-xs text-white/30">
            JALALI COSMETICS · INVENTORY MANAGEMENT
          </p>
          <p className="mt-2 text-[11px] text-white/20">
            اتصال به API مدیریت محصولات
          </p>
        </footer>
      </div>
    </main>
  );
}
