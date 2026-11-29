"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Boxes,
  Building2,
  Image as ImageIcon,
  Layers3,
  LoaderCircle,
  LogOut,
  Package,
  RefreshCw,
  ShieldCheck,
  Store,
  AlertTriangle,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const URLS = {
  me: "/api/store/admin/auth/me/",
  csrf: "/api/store/admin/auth/csrf/",
  logout: "/api/store/admin/auth/logout/",
  products: "/api/admin/store/products/products/",
  categories: "/api/admin/store/products/categories/",
  brands: "/api/admin/store/products/brands/",
};

type AdminUser = {
  username?: string;
  first_name?: string;
  email?: string;
  is_superuser?: boolean;
};

type Stats = {
  products: number;
  categories: number;
  brands: number;
};

async function readResponse(response: Response): Promise<any> {
  const raw = await response.text();

  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(
      `پاسخ سرور قابل خواندن نیست. کد خطا: ${response.status}`
    );
  }
}

async function request(
  path: string,
  options: RequestInit = {}
): Promise<any> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...options.headers,
    },
  });

  const data = await readResponse(response);

  if (!response.ok) {
    throw new Error(
      data?.detail ||
      data?.message ||
      `خطای سرور (${response.status})`
    );
  }

  return data;
}

function countItems(data: any): number {
  if (Array.isArray(data)) return data.length;

  if (typeof data?.count === "number") {
    return data.count;
  }

  if (Array.isArray(data?.results)) {
    return data.results.length;
  }

  if (Array.isArray(data?.data)) {
    return data.data.length;
  }

  return 0;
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
    <div className="rounded-3xl border border-[#c99a86]/15 bg-[#151414] p-5 transition hover:border-[#c99a86]/40">
      <div className="flex items-center justify-between">
        <div className="rounded-2xl bg-[#c99a86]/10 p-3 text-[#c99a86]">
          <Icon size={23} />
        </div>
        <Activity size={17} className="text-white/20" />
      </div>

      <p className="mt-6 text-sm text-white/50">{title}</p>

      <p className="mt-2 text-3xl font-black tabular-nums text-white">
        {new Intl.NumberFormat("fa-IR").format(value)}
      </p>

      <p className="mt-2 text-xs text-white/35">{description}</p>
    </div>
  );
}

function AdminLink({
  href,
  title,
  description,
  icon: Icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: typeof Package;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#151414] p-5 transition hover:border-[#c99a86]/50 hover:bg-[#1d1a19]"
    >
      <div className="flex min-w-0 items-center gap-4">
        <div className="rounded-xl bg-[#c99a86]/10 p-3 text-[#c99a86] transition group-hover:bg-[#c99a86]/20">
          <Icon size={22} />
        </div>

        <div className="min-w-0">
          <h3 className="font-bold text-white">{title}</h3>
          <p className="mt-1 text-xs leading-6 text-white/40">
            {description}
          </p>
        </div>
      </div>

      <ArrowLeft
        size={19}
        className="shrink-0 text-white/30 transition group-hover:-translate-x-1 group-hover:text-[#c99a86]"
      />
    </Link>
  );
}

export default function AdminDashboardPage() {
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [stats, setStats] = useState<Stats>({
    products: 0,
    categories: 0,
    brands: 0,
  });
  const [error, setError] = useState("");
  const [logoutLoading, setLogoutLoading] = useState(false);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [products, categories, brands] = await Promise.all([
        request(URLS.products),
        request(URLS.categories),
        request(URLS.brands),
      ]);

      setStats({
        products: countItems(products),
        categories: countItems(categories),
        brands: countItems(brands),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "دریافت آمار مدیریت ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function verifyAdmin() {
      try {
        const data = await request(URLS.me);

        if (!data?.success || !data?.user) {
          throw new Error("نشست مدیریتی معتبر نیست.");
        }

        if (!active) return;

        setAdmin(data.user);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "تأیید دسترسی مدیر ناموفق بود."
          );
        }
      } finally {
        if (active) setChecking(false);
      }
    }

    verifyAdmin();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (admin) {
      loadStats();
    }
  }, [admin, loadStats]);

  async function logout() {
    setLogoutLoading(true);
    setError("");

    try {
      const csrfData = await request(URLS.csrf);

      if (!csrfData?.csrfToken) {
        throw new Error("دریافت توکن امنیتی ناموفق بود.");
      }

      await request(URLS.logout, {
        method: "POST",
        headers: {
          "X-CSRFToken": csrfData.csrfToken,
        },
      });

      window.location.href = "/";
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "خروج از پنل انجام نشد."
      );
    } finally {
      setLogoutLoading(false);
    }
  }

  if (checking) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#0b0b0d] text-white"
      >
        <div className="flex flex-col items-center gap-4">
          <LoaderCircle
            size={36}
            className="animate-spin text-[#c99a86]"
          />
          <p className="text-sm text-white/50">
            در حال بررسی نشست مدیریتی...
          </p>
          <span className="text-xs tracking-[5px] text-[#c99a86]">
            JALALI ADMIN
          </span>
        </div>
      </main>
    );
  }

  if (!admin) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#0b0b0d] px-5 text-white"
      >
        <div className="w-full max-w-lg rounded-3xl border border-red-400/20 bg-[#151414] p-7 text-center">
          <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-2xl bg-red-400/10 text-red-300">
            <ShieldCheck size={32} />
          </div>

          <h1 className="text-xl font-black">
            دسترسی مدیریتی تأیید نشد
          </h1>

          <p className="mt-3 text-sm leading-7 text-white/50">
            برای مشاهده داشبورد، ابتدا باید با حساب مدیر وارد سایت شوی.
          </p>

          {error && (
            <p className="mt-4 rounded-xl bg-red-400/10 p-3 text-sm text-red-200">
              {error}
            </p>
          )}

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#c99a86] px-6 py-3 text-sm font-bold text-[#171313]"
          >
            بازگشت به سایت
            <ArrowLeft size={17} />
          </Link>
        </div>
      </main>
    );
  }

  const adminName =
    admin.first_name ||
    admin.username ||
    "مدیر فروشگاه";

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#0b0b0d] text-white"
    >
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-2xl border border-[#c99a86]/30 bg-[#c99a86]/10 text-[#c99a86]">
              <Store size={25} />
            </div>

            <div>
              <p className="text-xs tracking-[3px] text-[#c99a86]">
                JALALI COSMETICS
              </p>
              <h1 className="mt-1 text-xl font-black">
                مرکز مدیریت فروشگاه
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs text-white/70 transition hover:border-[#c99a86]/40"
            >
              <Store size={16} />
              مشاهده سایت
            </Link>

            <button
              type="button"
              onClick={logout}
              disabled={logoutLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-red-400/20 px-4 py-2.5 text-xs text-red-200 transition hover:bg-red-400/10 disabled:opacity-50"
            >
              {logoutLoading ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <LogOut size={16} />
              )}
              خروج مدیر
            </button>
          </div>
        </header>

        <section className="mt-8 rounded-3xl border border-[#c99a86]/20 bg-gradient-to-l from-[#241d1a] to-[#151414] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#c99a86]/25 bg-[#c99a86]/10 px-3 py-1.5 text-xs text-[#e4c2b2]">
                <ShieldCheck size={14} />
                نشست مدیریتی تأییدشده
              </div>

              <h2 className="text-2xl font-black sm:text-3xl">
                خوش آمدی، {adminName}
              </h2>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-white/50">
                از این بخش می‌توانی محصولات، دسته‌بندی‌ها، برندها و تصاویر
                فروشگاه را مدیریت کنی. اطلاعات این داشبورد از API بک‌اند
                دریافت می‌شود.
              </p>
            </div>

            <div className="hidden rounded-3xl border border-[#c99a86]/20 bg-black/20 p-5 text-[#c99a86] sm:block">
              <Building2 size={42} />
            </div>
          </div>
        </section>

        {error && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-200">
            <AlertTriangle size={19} className="mt-0.5 shrink-0" />
            <p className="flex-1 leading-7">{error}</p>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="بستن پیام"
            >
              ×
            </button>
          </div>
        )}

        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">وضعیت فروشگاه</h2>
              <p className="mt-1 text-xs text-white/40">
                آمار دریافت‌شده از سرویس مدیریت محصولات
              </p>
            </div>

            <button
              type="button"
              onClick={loadStats}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs text-white/70 transition hover:border-[#c99a86]/40 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              به‌روزرسانی آمار
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              title="محصولات"
              value={stats.products}
              description="تعداد موارد ثبت‌شده در API محصولات"
              icon={Package}
            />

            <StatCard
              title="دسته‌بندی‌ها"
              value={stats.categories}
              description="تعداد دسته‌بندی‌های ثبت‌شده"
              icon={Layers3}
            />

            <StatCard
              title="برندها"
              value={stats.brands}
              description="تعداد برندهای ثبت‌شده"
              icon={Boxes}
            />
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-4">
            <h2 className="text-lg font-bold">بخش‌های مدیریتی</h2>
            <p className="mt-1 text-xs text-white/40">
              انتخاب بخش برای ورود به ابزار مدیریت مربوطه
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <AdminLink
              href="/admin/products"
              title="مدیریت محصولات"
              description="ثبت، ویرایش، جست‌وجو، قیمت، موجودی و مشخصات محصولات"
              icon={Package}
            />

            <AdminLink
              href="/admin/categories"
              title="مدیریت دسته‌بندی‌ها"
              description="ساخت و ویرایش دسته‌بندی‌ها، تصویر و ترتیب نمایش"
              icon={Layers3}
            />

            <AdminLink
              href="/admin/brands"
              title="مدیریت برندها"
              description="ثبت برند، ویرایش اطلاعات، لوگو و وب‌سایت"
              icon={Building2}
            />

            <AdminLink
              href="/admin/gallery"
              title="گالری تصاویر"
              description="مدیریت تصاویر محصولات، متن جایگزین و تصویر اصلی"
              icon={ImageIcon}
            />
          </div>
        </section>

        <footer className="mt-12 border-t border-white/10 pt-5 text-center">
          <p className="text-xs text-white/30">
            JALALI COSMETICS · پنل مدیریت فروشگاه
          </p>
          <p className="mt-2 text-[11px] text-white/20">
            اتصال API: {API_BASE}
          </p>
        </footer>
      </div>
    </main>
  );
      }
