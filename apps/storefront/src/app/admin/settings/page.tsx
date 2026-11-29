"use client";

import { useCallback, useEffect, useState } from "react";

type StoreSettings = {
  store_name: string;
  slogan: string;
  site_url: string;
  support_phone: string;
  support_email: string;
  seller_phone: string;
  seller_telegram: string;
  address: string;
  postal_code: string;
  currency: string;
  display_currency: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  announcement_enabled: boolean;
  announcement_text: string;
  announcement_link: string;
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const CONFIG_URL = `${API_BASE}/api/store/admin/configuration/`;
const CSRF_URL = `${API_BASE}/api/store/admin/auth/csrf/`;
const ME_URL = `${API_BASE}/api/store/admin/auth/me/`;

const EMPTY_SETTINGS: StoreSettings = {
  store_name: "",
  slogan: "",
  site_url: "",
  support_phone: "",
  support_email: "",
  seller_phone: "",
  seller_telegram: "",
  address: "",
  postal_code: "",
  currency: "IRR",
  display_currency: "تومان",
  maintenance_mode: false,
  maintenance_message: "",
  announcement_enabled: false,
  announcement_text: "",
  announcement_link: "",
};

function getCookie(name: string) {
  if (typeof document === "undefined") return "";
  const item = document.cookie
    .split("; ")
    .find((value) => value.startsWith(`${name}=`));

  return item ? decodeURIComponent(item.split("=").slice(1).join("=")) : "";
}

async function readJson(response: Response) {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error("پاسخ سرور قابل خواندن نیست.");
  }
}

function getErrorMessage(data: any) {
  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.message === "string") return data.message;

  if (data && typeof data === "object") {
    const messages = Object.entries(data)
      .filter(([key]) => key !== "success")
      .map(([key, value]) => {
        const label: Record<string, string> = {
          store_name: "نام فروشگاه",
          slogan: "شعار",
          site_url: "آدرس سایت",
          support_phone: "شماره پشتیبانی",
          support_email: "ایمیل پشتیبانی",
          seller_phone: "شماره فروشنده",
          seller_telegram: "تلگرام فروشنده",
          announcement_link: "لینک اطلاعیه",
          currency: "واحد پول",
        };

        const message = Array.isArray(value)
          ? value.join("، ")
          : typeof value === "string"
            ? value
            : JSON.stringify(value);

        return `${label[key] || key}: ${message}`;
      });

    if (messages.length) return messages.join("\n");
  }

  return "عملیات با خطا مواجه شد.";
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  dir = "rtl",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  dir?: "rtl" | "ltr";
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-white/80">{label}</span>
      <input
        type={type}
        dir={dir}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder || ""}
        className="w-full rounded-xl border border-white/10 bg-[#111114] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#C99A86]"
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-white/80">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder || ""}
        rows={4}
        className="w-full resize-y rounded-xl border border-white/10 bg-[#111114] px-4 py-3 text-sm leading-7 text-white outline-none transition placeholder:text-white/25 focus:border-[#C99A86]"
      />
    </label>
  );
}

function Switch({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.025] p-4">
      <div>
        <div className="font-semibold text-white">{title}</div>
        <p className="mt-1 text-xs leading-6 text-white/45">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${
          checked ? "bg-[#C99A86]" : "bg-white/20"
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${
            checked ? "right-1" : "right-6"
          }`}
        />
      </button>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#151519]">
      <div className="border-b border-white/10 px-5 py-4">
        <h2 className="font-bold text-white">{title}</h2>
        <p className="mt-1 text-xs leading-6 text-white/45">{description}</p>
      </div>
      <div className="grid gap-5 p-5 md:grid-cols-2">{children}</div>
    </section>
  );
}

export default function AdminStoreSettingsPage() {
  const [settings, setSettings] = useState<StoreSettings>(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [lastSaved, setLastSaved] = useState("");

  const update = useCallback(
    <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) => {
      setSettings((current) => ({ ...current, [key]: value }));
      setSuccess("");
    },
    []
  );

  const request = useCallback(async (url: string, options: RequestInit = {}) => {
    return fetch(url, {
      ...options,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const authResponse = await request(ME_URL);
      const authData = await readJson(authResponse);

      if (!authResponse.ok || !authData?.success) {
        throw new Error("برای مشاهده تنظیمات باید وارد پنل مدیریت شوید.");
      }

      setAuthorized(true);

      const response = await request(CONFIG_URL);
      const data = await readJson(response);

      if (!response.ok || data?.success === false) {
        throw new Error(getErrorMessage(data));
      }

      const config = data?.data || data;

      setSettings({
        ...EMPTY_SETTINGS,
        ...config,
      });

      setLastSaved(config?.updated_at || "");
    } catch (err) {
      setAuthorized(false);
      setError(
        err instanceof Error
          ? err.message
          : "دریافت تنظیمات ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const saveSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!authorized || saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      let csrf = getCookie("csrftoken");

      if (!csrf) {
        const csrfResponse = await request(CSRF_URL);
        const csrfData = await readJson(csrfResponse);

        if (!csrfResponse.ok) {
          throw new Error(getErrorMessage(csrfData));
        }

        csrf =
          getCookie("csrftoken") ||
          csrfData?.csrfToken ||
          csrfData?.csrf_token ||
          "";
      }

      if (!csrf) {
        throw new Error(
          "توکن امنیتی دریافت نشد. دوباره وارد پنل مدیریت شوید."
        );
      }

      const response = await request(CONFIG_URL, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrf,
        },
        body: JSON.stringify(settings),
      });

      const data = await readJson(response);

      if (!response.ok || data?.success === false) {
        throw new Error(getErrorMessage(data));
      }

      const saved = data?.data || data;

      setSettings((current) => ({
        ...current,
        ...saved,
      }));

      setLastSaved(saved?.updated_at || new Date().toISOString());
      setSuccess(data?.message || "تنظیمات با موفقیت ذخیره شد.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ذخیره تنظیمات انجام نشد."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main dir="rtl" className="min-h-screen bg-[#0B0B0D] p-6 text-white">
        <div className="mx-auto max-w-5xl animate-pulse space-y-5">
          <div className="h-9 w-64 rounded-lg bg-white/10" />
          <div className="h-48 rounded-2xl bg-white/5" />
          <div className="h-64 rounded-2xl bg-white/5" />
        </div>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main dir="rtl" className="min-h-screen bg-[#0B0B0D] p-6 text-white">
        <div className="mx-auto mt-16 max-w-xl rounded-2xl border border-red-400/20 bg-[#151519] p-7 text-center">
          <div className="text-3xl">🔒</div>
          <h1 className="mt-4 text-xl font-bold">دسترسی مدیریت لازم است</h1>
          <p className="mt-3 whitespace-pre-line text-sm leading-7 text-white/55">
            {error}
          </p>
          <button
            onClick={loadSettings}
            className="mt-6 rounded-xl bg-[#C99A86] px-6 py-3 font-bold text-[#171114]"
          >
            تلاش مجدد
          </button>
        </div>
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#0B0B0D] px-4 py-7 text-white md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold tracking-[0.25em] text-[#C99A86]">
              JALALI COSMETICS
            </div>
            <h1 className="mt-2 text-2xl font-black md:text-3xl">
              تنظیمات مرکزی فروشگاه
            </h1>
            <p className="mt-2 text-sm text-white/45">
              مدیریت اطلاعات عمومی، راه‌های ارتباطی و وضعیت نمایش سایت
            </p>
          </div>

          <button
            type="button"
            onClick={loadSettings}
            className="rounded-xl border border-white/15 px-4 py-3 text-sm text-white/75 transition hover:border-[#C99A86] hover:text-white"
          >
            ↻ بارگذاری مجدد
          </button>
        </header>

        {error && (
          <div className="whitespace-pre-line rounded-xl border border-red-400/25 bg-red-400/10 p-4 text-sm leading-7 text-red-200">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-sm text-emerald-200">
            ✓ {success}
          </div>
        )}

        <form onSubmit={saveSettings} className="space-y-5">
          <Section
            title="اطلاعات هویتی فروشگاه"
            description="نام و مشخصات اصلی که در بخش‌های عمومی سایت استفاده می‌شوند."
          >
            <Field
              label="نام فروشگاه"
              value={settings.store_name}
              onChange={(v) => update("store_name", v)}
              placeholder="JALALI"
            />
            <Field
              label="شعار فروشگاه"
              value={settings.slogan}
              onChange={(v) => update("slogan", v)}
              placeholder="BEAUTY. BUSINESS. TRUST."
            />
            <Field
              label="آدرس اصلی سایت"
              value={settings.site_url}
              onChange={(v) => update("site_url", v)}
              placeholder="https://example.com"
              dir="ltr"
            />
            <Field
              label="کد پستی"
              value={settings.postal_code}
              onChange={(v) => update("postal_code", v)}
            />
            <div className="md:col-span-2">
              <TextArea
                label="نشانی فروشگاه"
                value={settings.address}
                onChange={(v) => update("address", v)}
                placeholder="نشانی و اطلاعات محل فعالیت فروشگاه"
              />
            </div>
          </Section>

          <Section
            title="اطلاعات تماس و پشتیبانی"
            description="راه‌های ارتباطی فروشگاه و اطلاعات تماس مسئول فروش."
          >
            <Field
              label="تلفن پشتیبانی"
              value={settings.support_phone}
              onChange={(v) => update("support_phone", v)}
              placeholder="شماره تماس پشتیبانی"
              dir="ltr"
            />
            <Field
              label="ایمیل پشتیبانی"
              value={settings.support_email}
              onChange={(v) => update("support_email", v)}
              placeholder="support@example.com"
              type="email"
              dir="ltr"
            />
            <Field
              label="شماره فروشنده"
              value={settings.seller_phone}
              onChange={(v) => update("seller_phone", v)}
              placeholder="09xxxxxxxxx"
              dir="ltr"
            />
            <Field
              label="آیدی تلگرام فروشنده"
              value={settings.seller_telegram}
              onChange={(v) => update("seller_telegram", v)}
              placeholder="@username"
              dir="ltr"
            />
          </Section>

          <Section
            title="واحد پول و نمایش قیمت"
            description="تنظیم واحد پول مورد استفاده در اطلاعات فروشگاه."
          >
            <Field
              label="کد واحد پول"
              value={settings.currency}
              onChange={(v) => update("currency", v.toUpperCase())}
              placeholder="IRR"
              dir="ltr"
            />
            <Field
              label="عنوان نمایشی واحد پول"
              value={settings.display_currency}
              onChange={(v) => update("display_currency", v)}
              placeholder="تومان"
            />
          </Section>

          <Section
            title="حالت تعمیر و نگهداری"
            description="در صورت فعال‌سازی، وضعیت تعمیرات در تنظیمات عمومی فروشگاه ثبت می‌شود."
          >
            <div className="md:col-span-2">
              <Switch
                title="فعال‌سازی حالت تعمیرات"
                description="این گزینه را فقط هنگام نیاز به توقف موقت نمایش عادی سایت فعال کنید."
                checked={settings.maintenance_mode}
                onChange={(v) => update("maintenance_mode", v)}
              />
            </div>
            <div className="md:col-span-2">
              <TextArea
                label="پیام حالت تعمیرات"
                value={settings.maintenance_message}
                onChange={(v) => update("maintenance_message", v)}
                placeholder="متن اطلاع‌رسانی به بازدیدکنندگان..."
              />
            </div>
          </Section>

          <Section
            title="اطلاعیه عمومی سایت"
            description="مدیریت پیام اطلاع‌رسانی و لینک مرتبط با آن."
          >
            <div className="md:col-span-2">
              <Switch
                title="نمایش اطلاعیه"
                description="فعال بودن این گزینه، وضعیت اطلاعیه را در تنظیمات عمومی فروشگاه فعال می‌کند."
                checked={settings.announcement_enabled}
                onChange={(v) => update("announcement_enabled", v)}
              />
            </div>
            <div className="md:col-span-2">
              <TextArea
                label="متن اطلاعیه"
                value={settings.announcement_text}
                onChange={(v) => update("announcement_text", v)}
                placeholder="متن اطلاعیه فروشگاه..."
              />
            </div>
            <div className="md:col-span-2">
              <Field
                label="لینک اطلاعیه"
                value={settings.announcement_link}
                onChange={(v) => update("announcement_link", v)}
                placeholder="/products یا https://example.com"
                dir="ltr"
              />
            </div>
          </Section>

          <div className="sticky bottom-3 z-10 rounded-2xl border border-white/10 bg-[#151519]/95 p-4 shadow-2xl backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-white/45">
                {lastSaved
                  ? `آخرین ثبت: ${new Date(lastSaved).toLocaleString("fa-IR")}`
                  : "تغییرات پس از ذخیره در سرور ثبت می‌شوند."}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="min-w-40 rounded-xl bg-[#C99A86] px-7 py-3.5 font-black text-[#171114] transition hover:bg-[#ddb19e] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}
              </button>
            </div>
          </div>
        </form>

        <footer className="pb-8 text-center text-xs text-white/25">
          JALALI COSMETICS · STORE CONFIGURATION
        </footer>
      </div>
    </main>
  );
}
