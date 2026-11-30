
"use client";

import { useCallback, useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Boxes,
  Image,
  Palette,
  Settings,
  Menu,
  X,
  LogOut,
  RefreshCw,
  ShieldCheck,
  LoaderCircle,
  AlertTriangle,
  ChevronLeft,
  Store,
  Layers,
  Tag,
  Wallet,
  Globe,
  Users,
} from "lucide-react";

import AdminOverviewPage from "./overview/page";
import AdminProductsPage from "./products/page";
import AdminOrdersPage from "./orders/page.tsx/page";
import AdminCategoriesPage from "./categories/page";
import AdminBrandsPage from "./brands/page";
import AdminGalleryPage from "./gallery/page";
import MediaAdminPage from "./media/page";
import NavigationAdminPage from "./navigation/page";
import AdminPageSections from "./pages/sections/page";
import AdminThemesPage from "./design/themes/page";
import AdminCustomersPage from "./customers/page.tsx/page";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const ENDPOINTS = {
  me: "/api/store/admin/auth/me/",
  csrf: "/api/store/admin/auth/csrf/",
  logout: "/api/store/admin/auth/logout/",
};

type ModuleItem = {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
};

type SessionStatus =
  | "checking"
  | "authenticated"
  | "unauthenticated"
  | "error";

const MODULES: ModuleItem[] = [
  {
    id: "overview",
    title: "نمای کلی",
    description: "خلاصه وضعیت فروشگاه و گزارش مدیریتی",
    href: "/admin/overview",
    icon: LayoutDashboard,
  },
  {
    id: "products",
    title: "محصولات",
    description: "مدیریت محصولات، تصاویر و قیمت عمده",
    href: "/admin/products",
    icon: Package,
  },
  {
    id: "customers",
    title: "مدیریت مشتریان",
    description: "حساب مشتریان و درخواست‌های همکاری",
    href: "/admin/customers",
    icon: Users,
  },
  {
    id: "categories",
    title: "دسته‌بندی‌ها",
    description: "ثبت، ویرایش، تصاویر و ترتیب دسته‌بندی‌ها",
    href: "/admin/categories",
    icon: Layers,
  },
  {
    id: "brands",
    title: "برندها",
    description: "مدیریت برندهای فروشگاه",
    href: "/admin/brands",
    icon: Tag,
  },
  {
    id: "inventory",
    title: "انبار و موجودی",
    description: "کنترل موجودی کالاها",
    href: "/admin/inventory",
    icon: Boxes,
  },
  {
    id: "orders",
    title: "سفارش‌ها",
    description: "پیگیری و مدیریت سفارش‌ها",
    href: "/admin/orders",
    icon: ShoppingBag,
  },
  {
    id: "gallery",
    title: "گالری تصاویر",
    description: "مدیریت تصاویر فروشگاه",
    href: "/admin/gallery",
    icon: Image,
  },
  {
    id: "media",
    title: "رسانه‌ها",
    description: "مدیریت فایل‌های رسانه‌ای",
    href: "/admin/media",
    icon: Image,
  },
  {
    id: "pricing",
    title: "قیمت‌گذاری عمده",
    description: "مدیریت قیمت‌های پلکانی",
    href: "/admin/price-tiers",
    icon: Wallet,
  },
  {
    id: "themes",
    title: "قالب و طراحی",
    description: "تنظیم ظاهر فروشگاه",
    href: "/admin/design/themes",
    icon: Palette,
  },
  {
    id: "sections",
    title: "بخش‌های صفحات",
    description: "مدیریت محتوای صفحات",
    href: "/admin/pages/sections",
    icon: Store,
  },
  {
    id: "navigation",
    title: "منوی سایت",
    description: "مدیریت لینک‌های منو",
    href: "/admin/navigation",
    icon: Globe,
  },
  {
    id: "settings",
    title: "تنظیمات",
    description: "تنظیمات مدیریتی فروشگاه",
    href: "/admin/settings",
    icon: Settings,
  },
];

const INTEGRATED_MODULES = [
  "overview",
  "products",
  "customers",
  "orders",
  "categories",
  "brands",
  "gallery",
  "media",
  "themes",
  "sections",
  "navigation",
];

async function readJson(response: Response): Promise<any> {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("json")) {
    const responseText = await response.text().catch(() => "");
    throw new Error(
      responseText.slice(0, 300) ||
      `پاسخ سرور JSON نیست. HTTP ${response.status}`
    );
  }

  try {
    return await response.json();
  } catch {
    throw new Error("پاسخ JSON سرور قابل خواندن نیست.");
  }
}

async function getCsrfToken(): Promise<string> {
  const response = await fetch(`${API}${ENDPOINTS.csrf}`, {
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });

  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(
      data?.detail ||
      data?.message ||
      `دریافت توکن امنیتی ناموفق بود. HTTP ${response.status}`
    );
  }

  const token = data?.csrfToken || data?.csrf_token || "";

  if (typeof token !== "string" || !token.trim()) {
    throw new Error("توکن امنیتی از سرور دریافت نشد.");
  }

  return token;
}

export default function AdminDashboardPage() {
  const [admin, setAdmin] = useState<any>(null);
  const [sessionStatus, setSessionStatus] =
    useState<SessionStatus>("checking");
  const [error, setError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [active, setActive] = useState("overview");

  const checkSession = useCallback(async () => {
    setSessionStatus("checking");
    setError("");

    try {
      const response = await fetch(`${API}${ENDPOINTS.me}`, {
        credentials: "include",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401 || response.status === 403) {
        setAdmin(null);
        setSessionStatus("unauthenticated");
        return;
      }

      if (!response.ok) {
        throw new Error(
          `بررسی نشست با خطای سرور مواجه شد. HTTP ${response.status}`
        );
      }

      const data = await readJson(response);

      if (!data?.success || !data?.user) {
        throw new Error(
          "ساختار پاسخ احراز هویت سرور معتبر نیست."
        );
      }

      setAdmin(data.user);
      setSessionStatus("authenticated");
    } catch (e) {
      setAdmin(null);
      setSessionStatus("error");
      setError(
        e instanceof Error
          ? e.message
          : "ارتباط با سرور برای بررسی نشست برقرار نشد."
      );
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  async function logout() {
    if (logoutLoading) return;

    setLogoutLoading(true);
    setError("");

    try {
      const csrf = await getCsrfToken();

      const response = await fetch(`${API}${ENDPOINTS.logout}`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "X-CSRFToken": csrf,
        },
      });

      if (!response.ok) {
        const data = await readJson(response);
        throw new Error(
          data?.detail ||
          data?.message ||
          `خروج ناموفق بود. HTTP ${response.status}`
        );
      }

      window.location.href = "/admin/login";
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "خروج از حساب ناموفق بود."
      );
    } finally {
      setLogoutLoading(false);
    }
  }

  function openModule(id: string) {
    setMobileMenu(false);
    setError("");

    if (INTEGRATED_MODULES.includes(id)) {
      setActive(id);
      return;
    }

    const item = MODULES.find((module) => module.id === id);

    if (item) {
      window.location.href = item.href;
    }
  }

  const currentModule = MODULES.find(
    (item) => item.id === active
  );

  function renderActiveModule() {
    switch (active) {
      case "overview":
        return <AdminOverviewPage />;

      case "products":
        return <AdminProductsPage />;

      case "customers":
        return <AdminCustomersPage />;

      case "orders":
        return <AdminOrdersPage />;

      case "categories":
        return <AdminCategoriesPage />;

      case "brands":
        return <AdminBrandsPage />;

      case "gallery":
        return <AdminGalleryPage />;

      case "media":
        return <MediaAdminPage />;

      case "themes":
        return <AdminThemesPage />;

      case "sections":
        return <AdminPageSections />;

      case "navigation":
        return <NavigationAdminPage />;

      default:
        return (
          <div className="p-5 sm:p-8">
            <div className="mb-8">
              <p className="text-xs tracking-[.2em] text-[#bd9568]">
                JALALI COSMETICS · GLOBAL ADMIN
              </p>

              <h1 className="mt-3 text-2xl font-black text-[#e4bd8c] sm:text-3xl">
                مرکز مدیریت فروشگاه
              </h1>

              <p className="mt-3 text-sm leading-7 text-white/40">
                بخش موردنظر را از منوی مدیریت انتخاب کنید.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {MODULES.filter(
                (item) => item.id !== "overview"
              ).map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    onClick={() => openModule(item.id)}
                    className="group rounded-2xl border border-[#bd9568]/20 bg-[#141311] p-5 text-right transition hover:border-[#bd9568]/60 hover:bg-[#1a1814]"
                  >
                    <div className="flex items-center justify-between">
                      <div className="rounded-xl border border-[#bd9568]/20 bg-[#bd9568]/10 p-3 text-[#e4bd8c]">
                        <Icon size={22} />
                      </div>

                      <ChevronLeft
                        size={18}
                        className="text-white/20 transition group-hover:-translate-x-1 group-hover:text-[#e4bd8c]"
                      />
                    </div>

                    <h3 className="mt-5 font-bold text-white">
                      {item.title}
                    </h3>

                    <p className="mt-2 text-xs leading-6 text-white/40">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 rounded-2xl border border-[#bd9568]/20 bg-[#141311] p-5">
              <div className="flex items-center gap-3 text-[#e4bd8c]">
                <ShieldCheck size={20} />
                <h3 className="font-bold">
                  وضعیت نشست مدیریت
                </h3>
              </div>

              <p className="mt-3 text-sm text-emerald-300">
                حساب مدیر احراز هویت شده است.
              </p>

              <p className="mt-2 text-xs leading-6 text-white/40">
                عملیات مدیریتی با نشست ورود و درخواست‌های دارای CSRF انجام می‌شوند.
              </p>
            </div>
          </div>
        );
    }
  }

  if (sessionStatus === "checking") {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#080808] text-white"
      >
        <div className="text-center">
          <LoaderCircle
            size={36}
            className="mx-auto animate-spin text-[#d9ad78]"
          />
          <p className="mt-4 text-sm text-white/50">
            در حال بررسی دسترسی مدیریت...
          </p>
        </div>
      </main>
    );
  }

  if (sessionStatus === "error") {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#080808] px-5 text-white"
      >
        <div className="w-full max-w-md rounded-3xl border border-red-500/20 bg-[#151310] p-8 text-center">
          <AlertTriangle
            size={42}
            className="mx-auto text-red-300"
          />

          <h1 className="mt-5 text-xl font-black text-[#e4bd8c]">
            خطا در ارتباط با سرور
          </h1>

          <p className="mt-3 text-sm leading-7 text-white/50">
            در بررسی نشست مدیریت مشکلی رخ داده است. این خطا به معنی خروج از حساب نیست.
          </p>

          {error && (
            <p className="mt-4 break-words rounded-xl bg-red-500/10 p-3 text-xs leading-6 text-red-300">
              {error}
            </p>
          )}

          <button
            onClick={() => void checkSession()}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#e5c18e] to-[#a97845] p-4 font-bold text-black"
          >
            <RefreshCw size={17} />
            تلاش مجدد
          </button>

          <a
            href="/admin/login"
            className="mt-3 block rounded-xl border border-white/10 p-3 text-sm text-white/60"
          >
            رفتن به صفحه ورود مدیر
          </a>
        </div>
      </main>
    );
  }

  if (sessionStatus === "unauthenticated" || !admin) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#080808] px-5 text-white"
      >
        <div className="w-full max-w-md rounded-3xl border border-[#bd9568]/30 bg-[#151310] p-8 text-center">
          <ShieldCheck
            size={42}
            className="mx-auto text-[#d9ad78]"
          />

          <h1 className="mt-5 text-xl font-black text-[#e4bd8c]">
            ورود به پنل مدیریت
          </h1>

          <p className="mt-3 text-sm leading-7 text-white/50">
            نشست مدیریتی فعالی پیدا نشد. برای مشاهده داشبورد ابتدا وارد حساب مدیر شوید.
          </p>

          <a
            href="/admin/login"
            className="mt-6 block rounded-xl bg-gradient-to-l from-[#e5c18e] to-[#a97845] p-4 font-bold text-black"
          >
            ورود به حساب مدیریت
          </a>

          <button
            onClick={() => void checkSession()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 p-3 text-sm text-white/60"
          >
            <RefreshCw size={15} />
            بررسی مجدد نشست
          </button>
        </div>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#080808] text-white"
    >
      <div className="flex min-h-screen">
        {mobileMenu && (
          <button
            aria-label="بستن منو"
            onClick={() => setMobileMenu(false)}
            className="fixed inset-0 z-30 bg-black/70 lg:hidden"
          />
        )}

        <aside
          className={`fixed inset-y-0 right-0 z-40 flex w-[285px] flex-col border-l border-[#bd9568]/20 bg-[#11100e] transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            mobileMenu
              ? "translate-x-0"
              : "translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/10 p-5">
            <div>
              <p className="text-[10px] tracking-[.2em] text-[#bd9568]">
                JALALI COSMETICS
              </p>

              <h1 className="mt-2 text-lg font-black text-[#e4bd8c]">
                مرکز مدیریت
              </h1>
            </div>

            <button
              onClick={() => setMobileMenu(false)}
              aria-label="بستن منو"
              className="rounded-lg border border-white/10 p-2 lg:hidden"
            >
              <X size={18} />
            </button>
          </div>

          <div className="border-b border-white/10 p-4">
            <div className="flex items-center gap-3 rounded-xl border border-[#bd9568]/20 bg-[#bd9568]/5 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#bd9568]/15 text-[#e4bd8c]">
                <ShieldCheck size={20} />
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  {admin?.username || admin?.name || "مدیر فروشگاه"}
                </p>

                <p className="mt-1 text-[10px] text-emerald-300">
                  نشست مدیریتی فعال
                </p>
              </div>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            <p className="px-3 pb-2 pt-2 text-[10px] text-white/30">
              مدیریت فروشگاه
            </p>

            {MODULES.map((item) => {
              const Icon = item.icon;
              const selected = active === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => openModule(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-right transition ${
                    selected
                      ? "border border-[#bd9568]/30 bg-[#bd9568]/10 text-[#e4bd8c]"
                      : "text-white/55 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon size={18} />

                  <span className="flex-1 text-sm font-medium">
                    {item.title}
                  </span>

                  {selected && <ChevronLeft size={15} />}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-white/10 p-4">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="mb-2 flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/50 hover:bg-white/5"
            >
              <Globe size={17} />
              مشاهده فروشگاه
            </a>

            <button
              disabled={logoutLoading}
              onClick={logout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-red-300 hover:bg-red-500/10 disabled:opacity-50"
            >
              {logoutLoading ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <LogOut size={17} />
              )}

              خروج از حساب
            </button>
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#bd9568]/15 bg-[#080808]/95 px-4 py-4 backdrop-blur-xl sm:px-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenu(true)}
                aria-label="باز کردن منو"
                className="rounded-xl border border-white/10 p-2 lg:hidden"
              >
                <Menu size={19} />
              </button>

              <div>
                <p className="text-[10px] text-[#bd9568]">
                  CONTROL CENTER
                </p>

                <h2 className="mt-1 text-base font-black text-[#e4bd8c]">
                  {currentModule?.title || "داشبورد"}
                </h2>
              </div>
            </div>

            <button
              onClick={() => void checkSession()}
              disabled={sessionStatus === "checking"}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs text-white/60 hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={sessionStatus === "checking" ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">
                بررسی نشست
              </span>
            </button>
          </header>

          {error && (
            <div className="mx-4 mt-4 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-xs leading-6 text-red-300 sm:mx-6">
              <AlertTriangle
                size={17}
                className="mt-1 shrink-0"
              />
              {error}
            </div>
          )}

          <div className="min-w-0">
            {renderActiveModule()}
          </div>
        </section>
      </div>
    </main>
  );
}
