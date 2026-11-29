"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Image as ImageIcon,
  Layers3,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Package,
  Palette,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const ENDPOINTS = {
  me: "/api/store/admin/auth/me/",
  csrf: "/api/store/admin/auth/csrf/",
  logout: "/api/store/admin/auth/logout/",
  products: "/api/admin/store/products/products/",
  categories: "/api/admin/store/products/categories/",
  brands: "/api/admin/store/products/brands/",
};

type AdminUser = {
  first_name?: string;
  username?: string;
  email?: string;
};

type Module = {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  group: string;
};

const MODULES: Module[] = [
  {
    id: "products",
    title: "مدیریت محصولات",
    description: "ثبت، ویرایش، جست‌وجو و مشخصات محصولات",
    href: "/admin/products",
    icon: Package,
    group: "فروشگاه",
  },
  {
    id: "categories",
    title: "دسته‌بندی‌ها",
    description: "مدیریت گروه‌ها و ترتیب نمایش",
    href: "/admin/categories",
    icon: Layers3,
    group: "فروشگاه",
  },
  {
    id: "brands",
    title: "برندها",
    description: "مدیریت برندها و اطلاعات آن‌ها",
    href: "/admin/brands",
    icon: Building2,
    group: "فروشگاه",
  },
  {
    id: "inventory",
    title: "انبار و موجودی",
    description: "کنترل موجودی و وضعیت کالاها",
    href: "/admin/inventory",
    icon: Boxes,
    group: "فروشگاه",
  },
  {
    id: "prices",
    title: "قیمت‌گذاری عمده",
    description: "مدیریت پلکان قیمت و فروش عمده",
    href: "/admin/price-tiers",
    icon: SlidersHorizontal,
    group: "فروشگاه",
  },
  {
    id: "orders",
    title: "مدیریت سفارش‌ها",
    description: "وضعیت سفارش و کد رهگیری",
    href: "/admin/orders",
    icon: ShoppingBag,
    group: "سفارش و ارسال",
  },
  {
    id: "gallery",
    title: "گالری تصاویر",
    description: "مدیریت تصاویر فروشگاه",
    href: "/admin/gallery",
    icon: ImageIcon,
    group: "محتوا و طراحی",
  },
  {
    id: "media",
    title: "کتابخانه رسانه",
    description: "بارگذاری و مدیریت فایل‌ها",
    href: "/admin/media",
    icon: ImageIcon,
    group: "محتوا و طراحی",
  },
  {
    id: "themes",
    title: "قالب و ظاهر",
    description: "رنگ، فونت و تنظیمات طراحی",
    href: "/admin/design/themes",
    icon: Palette,
    group: "محتوا و طراحی",
  },
  {
    id: "sections",
    title: "بخش‌های صفحات",
    description: "مدیریت محتوای بخش‌های سایت",
    href: "/admin/pages/sections",
    icon: LayoutDashboard,
    group: "محتوا و طراحی",
  },
  {
    id: "navigation",
    title: "منو و لینک‌ها",
    description: "مدیریت منوهای سایت",
    href: "/admin/navigation",
    icon: Menu,
    group: "محتوا و طراحی",
  },
  {
    id: "settings",
    title: "تنظیمات فروشگاه",
    description: "اطلاعات و پیکربندی فروشگاه",
    href: "/admin/settings",
    icon: Settings,
    group: "تنظیمات",
  },
  {
    id: "overview",
    title: "گزارش مدیریتی",
    description: "نمای کلی گزارش‌ها",
    href: "/admin/overview",
    icon: Activity,
    group: "تنظیمات",
  },
];

const GROUPS = [
  "فروشگاه",
  "سفارش و ارسال",
  "محتوا و طراحی",
  "تنظیمات",
];

async function request(
  path: string,
  options: RequestInit = {}
): Promise<any> {
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");

  const response = await fetch(API + path, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  const raw = await response.text();

  let data: any = {};

  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(
        `پاسخ سرور JSON معتبر نیست. کد HTTP: ${response.status}`
      );
    }
  }

  if (!response.ok) {
    const message =
      data?.detail ||
      data?.message ||
      data?.error ||
      `خطای سرور: ${response.status}`;

    throw new Error(message);
  }

  return data;
}

function getCount(data: any): number {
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

function formatNumber(value: number): string {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function getCookie(name: string): string {
  if (typeof document === "undefined") return "";

  const prefix = `${name}=`;
  const item = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));

  if (!item) return "";

  return decodeURIComponent(item.slice(prefix.length));
}

export default function AdminDashboardPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const [statsLoading, setStatsLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(false);

  const [stats, setStats] = useState({
    products: 0,
    categories: 0,
    brands: 0,
  });

  const [active, setActive] = useState<Module | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setError("");

    try {
      const [products, categories, brands] = await Promise.all([
        request(ENDPOINTS.products),
        request(ENDPOINTS.categories),
        request(ENDPOINTS.brands),
      ]);

      setStats({
        products: getCount(products),
        categories: getCount(categories),
        brands: getCount(brands),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "دریافت آمار فروشگاه ناموفق بود."
      );
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;

    request(ENDPOINTS.me)
      .then((data) => {
        if (!data?.success || !data?.user) {
          throw new Error("نشست مدیریت معتبر نیست.");
        }

        if (alive) {
          setAdmin(data.user);
          setError("");
        }
      })
      .catch((err) => {
        if (alive) {
          setAdmin(null);
          setError(
            err instanceof Error
              ? err.message
              : "تأیید دسترسی مدیر ناموفق بود."
          );
        }
      })
      .finally(() => {
        if (alive) setChecking(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (admin) {
      loadStats();
    }
  }, [admin, loadStats]);

  function openModule(item: Module) {
    setActive(item);
    setIframeLoading(true);
    setMobileMenu(false);
    setError("");
  }

  function backToDashboard() {
    setActive(null);
    setIframeLoading(false);
    setError("");
  }

  async function logout() {
    if (logoutLoading) return;

    setLogoutLoading(true);
    setError("");

    try {
      const csrfResponse = await request(ENDPOINTS.csrf);

      const token =
        csrfResponse?.csrfToken ||
        csrfResponse?.csrf_token ||
        getCookie("csrftoken");

      if (!token) {
        throw new Error(
          "توکن امنیتی دریافت نشد؛ خروج انجام نشد."
        );
      }

      await request(ENDPOINTS.logout, {
        method: "POST",
        headers: {
          "X-CSRFToken": token,
        },
      });

      window.location.assign("/");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "خروج از حساب ناموفق بود."
      );
    } finally {
      setLogoutLoading(false);
    }
  }

  const adminName =
    admin?.first_name ||
    admin?.username ||
    "مدیر فروشگاه";

  if (checking) {
    return (
      <main
        dir="rtl"
        className="grid min-h-screen place-items-center bg-[#0b0b0d] text-white"
      >
        <div className="text-center">
          <LoaderCircle
            size={40}
            className="mx-auto animate-spin text-[#c99a86]"
          />
          <p className="mt-4 text-sm text-white/60">
            در حال بررسی دسترسی مدیریت...
          </p>
        </div>
      </main>
    );
  }

  if (!admin) {
    return (
      <main
        dir="rtl"
        className="grid min-h-screen place-items-center bg-[#0b0b0d] p-5 text-white"
      >
        <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#151414] p-8 text-center">
          <ShieldCheck
            size={42}
            className="mx-auto text-[#c99a86]"
          />

          <h1 className="mt-4 text-xl font-black">
            ورود مدیر لازم است
          </h1>

          <p className="mt-3 text-sm leading-7 text-white/50">
            برای دسترسی به مرکز مدیریت، ابتدا وارد حساب مدیریت شو.
          </p>

          {error && (
            <p className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm leading-7 text-red-200">
              {error}
            </p>
          )}

          <a
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#c99a86] px-5 py-3 text-sm font-bold text-black"
          >
            بازگشت به سایت
          </a>
        </section>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#0b0b0d] text-white"
    >
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside
          className={
            (mobileMenu
              ? "fixed inset-y-0 right-0 z-50 flex "
              : "hidden ") +
            "w-72 shrink-0 flex-col border-l border-white/10 bg-[#111012] p-5 lg:sticky lg:top-0 lg:flex lg:h-screen"
          }
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-5">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-2xl border border-[#c99a86]/30 bg-[#c99a86]/10 text-[#c99a86]">
                <Store size={23} />
              </div>

              <div>
                <p className="text-[10px] tracking-[3px] text-[#c99a86]">
                  JALALI COSMETICS
                </p>
                <p className="mt-1 font-black">
                  مرکز مدیریت
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenu(false)}
              className="rounded-lg p-2 text-white/50 lg:hidden"
              aria-label="بستن منو"
            >
              <X size={19} />
            </button>
          </div>

          <button
            type="button"
            onClick={backToDashboard}
            className={
              "mt-5 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold " +
              (!active
                ? "bg-[#c99a86] text-[#171313]"
                : "text-white/65 hover:bg-white/5")
            }
          >
            <LayoutDashboard size={18} />
            داشبورد اصلی
          </button>

          <nav className="mt-5 flex-1 space-y-6 overflow-y-auto">
            {GROUPS.map((group) => (
              <div key={group}>
                <p className="mb-2 px-3 text-[11px] font-bold text-[#c99a86]/75">
                  {group}
                </p>

                <div className="space-y-1">
                  {MODULES.filter(
                    (item) => item.group === group
                  ).map((item) => {
                    const Icon = item.icon;
                    const selected = active?.id === item.id;

                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => openModule(item)}
                        className={
                          "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-right text-sm transition " +
                          (selected
                            ? "bg-white/10 text-[#e8c5b5]"
                            : "text-white/60 hover:bg-white/5 hover:text-white")
                        }
                      >
                        <Icon
                          size={18}
                          className={
                            selected
                              ? "text-[#c99a86]"
                              : "text-white/40"
                          }
                        />

                        <span className="flex-1">
                          {item.title}
                        </span>

                        <ChevronLeft
                          size={15}
                          className="opacity-40"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="truncate text-sm font-bold">
              {adminName}
            </p>

            <p className="mt-1 truncate text-xs text-white/35">
              {admin.email || admin.username || "حساب مدیر"}
            </p>

            <button
              type="button"
              onClick={logout}
              disabled={logoutLoading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-red-400/20 px-4 py-3 text-xs text-red-200 hover:bg-red-400/10 disabled:opacity-50"
            >
              {logoutLoading ? (
                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />
              ) : (
                <LogOut size={16} />
              )}

              خروج امن
            </button>
          </div>
        </aside>

        {mobileMenu && (
          <button
            type="button"
            aria-label="بستن منو"
            onClick={() => setMobileMenu(false)}
            className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          />
        )}

        <section className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenu(true)}
                className="rounded-xl border border-white/10 p-3 text-white/70 lg:hidden"
                aria-label="بازکردن منو"
              >
                <Menu size={19} />
              </button>

              <div>
                <p className="text-xs text-[#c99a86]">
                  JALALI ADMINISTRATION
                </p>

                <h1 className="mt-1 text-xl font-black sm:text-2xl">
                  {active?.title || "داشبورد اصلی"}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-white/10 px-4 py-2.5 text-xs text-white/65 hover:border-[#c99a86]/40"
              >
                مشاهده فروشگاه
              </a>

              <span className="hidden items-center gap-2 rounded-xl bg-emerald-400/10 px-3 py-2.5 text-xs text-emerald-200 sm:flex">
                <CheckCircle2 size={15} />
                نشست فعال
              </span>
            </div>
          </header>

          {error && (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-200">
              <AlertTriangle size={18} />

              <p className="flex-1 leading-7">
                {error}
              </p>

              <button
                type="button"
                onClick={() => setError("")}
                aria-label="بستن پیام"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {active ? (
            <div className="relative mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#111012]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4">
                <div>
                  <p className="font-bold">
                    {active.title}
                  </p>

                  <p className="mt-1 text-xs text-white/40">
                    {active.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={backToDashboard}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#c99a86]/30 px-3 py-2 text-xs text-[#e8c5b5]"
                >
                  <ArrowLeft size={14} />
                  بازگشت به داشبورد
                </button>
              </div>

              {iframeLoading && (
                <div className="absolute inset-x-0 top-[72px] z-10 flex items-center justify-center bg-[#0b0b0d]/90 py-5 text-sm text-white/60">
                  <LoaderCircle
                    size={18}
                    className="ml-2 animate-spin text-[#c99a86]"
                  />
                  در حال بازکردن بخش مدیریت...
                </div>
              )}

              <iframe
                key={active.id}
                title={active.title}
                src={active.href}
                onLoad={() => setIframeLoading(false)}
                className="block h-[calc(100vh-190px)] min-h-[680px] w-full border-0 bg-[#0b0b0d]"
              />
            </div>
          ) : (
            <>
              <section className="mt-7 rounded-3xl border border-[#c99a86]/20 bg-gradient-to-l from-[#241d1a] to-[#151414] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-5">
                  <div>
                    <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#c99a86]/25 bg-[#c99a86]/10 px-3 py-1.5 text-xs text-[#e4c2b2]">
                      <ShieldCheck size={14} />
                      پنل مدیریت
                    </div>

                    <h2 className="text-2xl font-black sm:text-3xl">
                      خوش آمدی، {adminName}
                    </h2>

                    <p className="mt-3 max-w-2xl text-sm leading-7 text-white/50">
                      تمام بخش‌های مدیریت فروشگاه از این مرکز
                      قابل دسترسی هستند. بخش موردنظر را انتخاب
                      کن تا داخل همین پنل باز شود.
                    </p>
                  </div>

                  <Store
                    size={42}
                    className="hidden text-[#c99a86] sm:block"
                  />
                </div>
              </section>

              <section className="mt-7">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold">
                      آمار پایه فروشگاه
                    </h2>

                    <p className="mt-1 text-xs text-white/40">
                      دریافت اطلاعات از API مدیریت
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={loadStats}
                    disabled={statsLoading}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs text-white/70 hover:border-[#c99a86]/40 disabled:opacity-50"
                  >
                    <RefreshCw
                      size={15}
                      className={
                        statsLoading ? "animate-spin" : ""
                      }
                    />
                    تازه‌سازی
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  {[
                    {
                      label: "محصولات",
                      value: stats.products,
                      icon: Package,
                    },
                    {
                      label: "دسته‌بندی‌ها",
                      value: stats.categories,
                      icon: Layers3,
                    },
                    {
                      label: "برندها",
                      value: stats.brands,
                      icon: Building2,
                    },
                  ].map((card) => {
                    const Icon = card.icon;

                    return (
                      <div
                        key={card.label}
                        className="rounded-2xl border border-white/10 bg-[#151414] p-5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-white/50">
                            {card.label}
                          </span>

                          <Icon
                            className="text-[#c99a86]"
                            size={21}
                          />
                        </div>

                        <p className="mt-4 text-3xl font-black tabular-nums">
                          {statsLoading
                            ? "..."
                            : formatNumber(card.value)}
                        </p>

                        <p className="mt-2 text-[11px] text-white/30">
                          تعداد دریافت‌شده از سرویس مدیریت
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="mt-8">
                <div className="mb-4">
                  <h2 className="font-bold">
                    تمام بخش‌های مدیریت
                  </h2>

                  <p className="mt-1 text-xs text-white/40">
                    برای ورود به هر بخش روی کارت آن بزن.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {MODULES.map((item) => {
                    const Icon = item.icon;

                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => openModule(item)}
                        className="group flex min-h-28 items-center gap-4 rounded-2xl border border-white/10 bg-[#151414] p-4 text-right transition hover:border-[#c99a86]/50 hover:bg-[#1b1817]"
                      >
                        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#c99a86]/10 text-[#c99a86]">
                          <Icon size={22} />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block font-bold">
                            {item.title}
                          </span>

                          <span className="mt-1 block text-xs leading-6 text-white/40">
                            {item.description}
                          </span>
                        </span>

                        <ChevronLeft
                          size={17}
                          className="shrink-0 text-white/25 transition group-hover:-translate-x-1 group-hover:text-[#c99a86]"
                        />
                      </button>
                    );
                  })}
                </div>
              </section>

              <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-white/30">
                <span>
                  JALALI COSMETICS · مرکز یکپارچه مدیریت
                </span>

                <span className="inline-flex items-center gap-2">
                  <Clock3 size={14} />
                  اتصال به سرویس مدیریت
                </span>
              </footer>
            </>
          )}
        </section>
      </div>
    </main>
  );
    }
