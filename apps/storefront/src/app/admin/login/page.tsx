
"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  LockKeyhole,
  LoaderCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const ENDPOINTS = {
  csrf: "/api/store/admin/auth/csrf/",
  login: "/api/store/admin/auth/login/",
  me: "/api/store/admin/auth/me/",
};

type ApiResponse = {
  success?: boolean;
  message?: string;
  detail?: string;
  csrfToken?: string;
  csrf_token?: string;
  user?: {
    id?: number | string;
    username?: string;
    isStaff?: boolean;
    isSuperuser?: boolean;
  };
};

async function readJson(response: Response): Promise<ApiResponse> {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    const body = await response.text().catch(() => "");
    throw new Error(
      body.slice(0, 250) ||
        `پاسخ نامعتبر سرور: HTTP ${response.status}`
    );
  }

  return response.json().catch(() => ({}));
}

async function getCsrfToken(): Promise<string> {
  const response = await fetch(`${API}${ENDPOINTS.csrf}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });

  const data = await readJson(response);

  if (!response.ok || !data.success) {
    throw new Error(
      data.message || "دریافت توکن امنیتی ناموفق بود."
    );
  }

  const token = data.csrfToken || data.csrf_token;

  if (!token) {
    throw new Error("توکن امنیتی از سرور دریافت نشد.");
  }

  return token;
}

export default function AdminLoginPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkExistingSession() {
      try {
        const response = await fetch(`${API}${ENDPOINTS.me}`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        });

        const data = await readJson(response);

        if (
          active &&
          response.ok &&
          data.success &&
          data.user
        ) {
          router.replace("/admin");
          return;
        }
      } catch {
        // در صورت عدم دسترسی به نشست، فرم ورود نمایش داده می‌شود.
      } finally {
        if (active) {
          setChecking(false);
        }
      }
    }

    void checkExistingSession();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    const cleanPassword = password.trim();

    if (!cleanPassword) {
      setError("رمز ورود را وارد کنید.");
      return;
    }

    if (cleanPassword.length > 256) {
      setError("طول رمز ورود معتبر نیست.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const csrf = await getCsrfToken();

      const response = await fetch(`${API}${ENDPOINTS.login}`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-CSRFToken": csrf,
        },
        body: JSON.stringify({
          password: cleanPassword,
        }),
      });

      const data = await readJson(response);

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            data.detail ||
            `ورود ناموفق بود. HTTP ${response.status}`
        );
      }

      const verifyResponse = await fetch(
        `${API}${ENDPOINTS.me}`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        }
      );

      const verifyData = await readJson(verifyResponse);

      if (
        !verifyResponse.ok ||
        !verifyData.success ||
        !verifyData.user
      ) {
        throw new Error(
          "ورود موفق اعلام شد، اما نشست مدیر تأیید نشد. تنظیمات کوکی و CORS سرور باید بررسی شود."
        );
      }

      setPassword("");
      router.replace("/admin");
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "ارتباط با سرور ورود برقرار نشد."
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#080808] text-white"
      >
        <div className="text-center">
          <LoaderCircle
            size={34}
            className="mx-auto animate-spin text-[#d9ad78]"
          />
          <p className="mt-4 text-sm text-white/50">
            در حال بررسی نشست مدیریت...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080808] px-4 py-10 text-white"
    >
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[#bd9568]/10 blur-[100px]" />

      <div className="pointer-events-none absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-[#bd9568]/10 blur-[110px]" />

      <section className="relative w-full max-w-md rounded-[28px] border border-[#bd9568]/25 bg-[#11100e]/95 p-7 shadow-2xl sm:p-9">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#bd9568]/30 bg-[#bd9568]/10 text-[#e4bd8c]">
            <ShieldCheck size={34} />
          </div>

          <p className="mt-6 text-[10px] tracking-[.28em] text-[#bd9568]">
            JALALI COSMETICS
          </p>

          <h1 className="mt-3 text-2xl font-black text-[#e4bd8c]">
            ورود مدیر اصلی
          </h1>

          <p className="mt-3 text-sm leading-7 text-white/45">
            برای دسترسی به مرکز مدیریت فروشگاه، رمز ورود مدیر را وارد کنید.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-9 space-y-5"
        >
          <div>
            <label
              htmlFor="admin-password"
              className="mb-3 block text-sm font-medium text-white/75"
            >
              رمز ورود مدیر
            </label>

            <div className="relative">
              <LockKeyhole
                size={18}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#bd9568]"
              />

              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                autoComplete="current-password"
                maxLength={256}
                required
                disabled={loading}
                placeholder="رمز ورود را وارد کنید"
                className="w-full rounded-xl border border-white/10 bg-black/40 py-4 pl-12 pr-12 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#bd9568]/70 disabled:opacity-50"
              />

              <button
                type="button"
                aria-label={
                  showPassword ? "مخفی کردن رمز" : "نمایش رمز"
                }
                onClick={() =>
                  setShowPassword((value) => !value)
                }
                className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-[#e4bd8c]"
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-xs leading-6 text-red-300"
            >
              <AlertTriangle
                size={17}
                className="mt-1 shrink-0"
              />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !password.trim()}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-l from-[#e5c18e] to-[#a97845] p-4 font-bold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <LoaderCircle
                  size={19}
                  className="animate-spin"
                />
                در حال بررسی اطلاعات...
              </>
            ) : (
              <>
                ورود امن به پنل مدیریت
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className="mt-7 border-t border-white/10 pt-5 text-center">
          <p className="text-[11px] leading-6 text-white/30">
            دسترسی این بخش فقط برای مدیر اصلی مجاز است.
            <br />
            درخواست‌ها از طریق نشست امن و محافظت CSRF بررسی می‌شوند.
          </p>

          <a
            href="/"
            className="mt-5 inline-block text-xs text-[#bd9568] transition hover:text-[#e4bd8c]"
          >
            بازگشت به فروشگاه
          </a>
        </div>
      </section>
    </main>
  );
}
