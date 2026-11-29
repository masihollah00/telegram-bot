
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Eye,
  LoaderCircle,
  Package,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const ENDPOINTS = {
  orders: "/api/admin/store/orders/",
  me: "/api/store/admin/auth/me/",
  csrf: "/api/store/admin/auth/csrf/",
};

type OrderItem = {
  id: string;
  product_name: string;
  product_sku: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  line_total: number;
};

type StatusHistory = {
  id: string;
  old_status: string;
  new_status: string;
  description: string;
  changed_by_name?: string | null;
  created_at: string;
};

type Order = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  subtotal: number;
  discount_amount: number;
  shipping_amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  province: string;
  city: string;
  postal_code: string;
  shipping_address: string;
  customer_note: string;
  tracking_code: string;
  placed_at: string;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  status_history?: StatusHistory[];
};

type Paginated<T> = {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results?: T[];
};

const STATUS_LABELS: Record<string, string> = {
  pending: "در انتظار بررسی",
  confirmed: "تأیید شده",
  processing: "در حال آماده‌سازی",
  shipped: "ارسال شده",
  delivered: "تحویل شده",
  cancelled: "لغو شده",
  refunded: "مرجوع شده",
};

const PAYMENT_LABELS: Record<string, string> = {
  unpaid: "پرداخت نشده",
  pending: "در انتظار پرداخت",
  paid: "پرداخت شده",
  failed: "پرداخت ناموفق",
  refunded: "بازپرداخت شده",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  confirmed: "border-sky-400/30 bg-sky-400/10 text-sky-200",
  processing: "border-violet-400/30 bg-violet-400/10 text-violet-200",
  shipped: "border-blue-400/30 bg-blue-400/10 text-blue-200",
  delivered: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  cancelled: "border-red-400/30 bg-red-400/10 text-red-200",
  refunded: "border-orange-400/30 bg-orange-400/10 text-orange-200",
};

const PAYMENT_COLORS: Record<string, string> = {
  paid: "text-emerald-300",
  unpaid: "text-amber-200",
  pending: "text-sky-200",
  failed: "text-red-300",
  refunded: "text-orange-200",
};

const NEXT_STATUSES: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  refunded: [],
};

function number(value: number | string | null | undefined) {
  const parsed = Number(value || 0);
  return new Intl.NumberFormat("fa-IR").format(
    Number.isFinite(parsed) ? parsed : 0
  );
}

function money(value: number | string | null | undefined) {
  return `${number(value)} تومان`;
}

function date(value?: string | null) {
  if (!value) return "—";

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function readableError(data: any, fallback: string) {
  if (!data) return fallback;

  if (typeof data === "string") return data;

  if (Array.isArray(data)) {
    return data.map((item) => readableError(item, "")).filter(Boolean).join("، ");
  }

  if (typeof data === "object") {
    const direct =
      data.detail ||
      data.message ||
      data.error;

    if (typeof direct === "string") return direct;

    const messages = Object.entries(data)
      .map(([key, value]) => {
        const message = readableError(value, "");
        return message ? `${key}: ${message}` : "";
      })
      .filter(Boolean);

    return messages.join(" | ") || fallback;
  }

  return fallback;
}

function getCookie(name: string) {
  if (typeof document === "undefined") return "";

  const prefix = `${name}=`;
  const found = document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(prefix));

  if (!found) return "";

  try {
    return decodeURIComponent(found.slice(prefix.length));
  } catch {
    return found.slice(prefix.length);
  }
}

async function request<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");

  const response = await fetch(API + path, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  const raw = await response.text();
  let data: any = null;

  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(
        `پاسخ سرور معتبر نیست. کد HTTP: ${response.status}`
      );
    }
  }

  if (!response.ok) {
    throw new Error(
      readableError(data, `خطای سرور: ${response.status}`)
    );
  }

  return data as T;
}

async function csrfToken() {
  const data = await request<any>(ENDPOINTS.csrf);

  const token =
    data?.csrfToken ||
    data?.csrf_token ||
    getCookie("csrftoken");

  if (!token) {
    throw new Error("توکن امنیتی دریافت نشد. دوباره وارد پنل شو.");
  }

  return token;
}

async function postAction(path: string, body: object) {
  const token = await csrfToken();

  return request(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": token,
    },
    body: JSON.stringify(body),
  });
}

function StatusBadge({ value }: { value: string }) {
  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-[11px] ${
        STATUS_COLORS[value] || "border-white/10 bg-white/5 text-white/60"
      }`}
    >
      {STATUS_LABELS[value] || value || "نامشخص"}
    </span>
  );
}

function PaymentBadge({ value }: { value: string }) {
  return (
    <span
      className={`text-xs ${
        PAYMENT_COLORS[value] || "text-white/50"
      }`}
    >
      {PAYMENT_LABELS[value] || value || "نامشخص"}
    </span>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141311] p-5">
      <h3 className="mb-4 text-sm font-black text-[#e4bd8c]">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Info({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-black/20 p-3">
      <p className="text-[10px] text-white/40">{label}</p>
      <p className="mt-2 break-words text-sm text-white/85">
        {value === null || value === undefined || value === ""
          ? "—"
          : String(value)}
      </p>
    </div>
  );
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");

  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [statusDescription, setStatusDescription] = useState("");
  const [trackingCode, setTrackingCode] = useState("");

  const [statusTarget, setStatusTarget] = useState("");

  const pageSize = 20;

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      params.set("page", String(page));

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (paymentStatus) {
        params.set("payment_status", paymentStatus);
      }

      const data = await request<any>(
        `${ENDPOINTS.orders}?${params.toString()}`
      );

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data?.data)
            ? data.data
            : [];

      setOrders(list);
      setCount(
        typeof data?.count === "number"
          ? data.count
          : list.length
      );
      setHasNext(Boolean(data?.next));
      setHasPrevious(Boolean(data?.previous));
    } catch (err) {
      setOrders([]);
      setCount(0);
      setHasNext(false);
      setHasPrevious(false);
      setError(
        err instanceof Error
          ? err.message
          : "دریافت سفارش‌ها ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, status, paymentStatus]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadOrders();
    }, 350);

    return () => window.clearTimeout(timer);
  }, [loadOrders]);

  const stats = useMemo(() => {
    return {
      pending: orders.filter((item) => item.status === "pending").length,
      processing: orders.filter((item) => item.status === "processing").length,
      shipped: orders.filter((item) => item.status === "shipped").length,
      delivered: orders.filter((item) => item.status === "delivered").length,
    };
  }, [orders]);

  async function openDetails(order: Order) {
    setSelected(order);
    setStatusDescription("");
    setTrackingCode(order.tracking_code || "");
    setStatusTarget("");
    setDetailLoading(true);
    setError("");
    setSuccess("");

    try {
      const detail = await request<Order>(
        `${ENDPOINTS.orders}${encodeURIComponent(order.id)}/`
      );

      setSelected(detail);
      setTrackingCode(detail.tracking_code || "");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "دریافت جزئیات سفارش ناموفق بود."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function refreshSelected() {
    if (!selected) return;

    try {
      const detail = await request<Order>(
        `${ENDPOINTS.orders}${encodeURIComponent(selected.id)}/`
      );

      setSelected(detail);
      setTrackingCode(detail.tracking_code || "");
      await loadOrders();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "به‌روزرسانی سفارش ناموفق بود."
      );
    }
  }

  async function changeStatus() {
    if (!selected || !statusTarget || actionLoading) return;

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const updated = await postAction(
        `${ENDPOINTS.orders}${encodeURIComponent(selected.id)}/change_status/`,
        {
          status: statusTarget,
          description: statusDescription.trim(),
        }
      );

      setSelected(updated);
      setStatusTarget("");
      setStatusDescription("");
      setSuccess("وضعیت سفارش با موفقیت به‌روزرسانی شد.");
      await loadOrders();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تغییر وضعیت سفارش ناموفق بود."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function saveTracking() {
    if (!selected || actionLoading) return;

    if (!trackingCode.trim()) {
      setError("کد رهگیری را وارد کن.");
      return;
    }

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const updated = await postAction(
        `${ENDPOINTS.orders}${encodeURIComponent(selected.id)}/set_tracking/`,
        {
          tracking_code: trackingCode.trim(),
        }
      );

      setSelected(updated);
      setSuccess("کد رهگیری ثبت شد.");
      await loadOrders();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ثبت کد رهگیری ناموفق بود."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setSuccess("متن کپی شد.");
    } catch {
      setError("کپی خودکار انجام نشد.");
    }
  }

  function closeDetails() {
    if (actionLoading) return;
    setSelected(null);
    setError("");
    setSuccess("");
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#0b0b0d] p-4 text-white sm:p-6"
    >
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-[10px] tracking-[3px] text-[#c99a86]">
              JALALI COSMETICS · ORDER CENTER
            </p>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">
              مدیریت سفارش‌ها
            </h1>
            <p className="mt-2 text-xs text-white/40">
              مشاهده، پیگیری و مدیریت مراحل سفارش مشتریان
            </p>
          </div>

          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-[#c99a86]/30 px-4 py-3 text-xs text-[#e4bd8c] disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={loading ? "animate-spin" : ""}
            />
            بروزرسانی
          </button>
        </header>

        {error && (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-sm text-red-200">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p className="flex-1 leading-7">{error}</p>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="بستن پیام"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {success && (
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 size={18} />
            <p className="flex-1">{success}</p>
            <button
              type="button"
              onClick={() => setSuccess("")}
              aria-label="بستن پیام"
            >
              <X size={17} />
            </button>
          </div>
        )}

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="در انتظار بررسی"
            value={stats.pending}
            icon={<Clock3 size={19} />}
          />
          <StatCard
            label="در حال آماده‌سازی"
            value={stats.processing}
            icon={<Package size={19} />}
          />
          <StatCard
            label="ارسال شده"
            value={stats.shipped}
            icon={<Truck size={19} />}
          />
          <StatCard
            label="تحویل شده"
            value={stats.delivered}
            icon={<CheckCircle2 size={19} />}
          />
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#141311]">
          <div className="flex flex-col gap-3 border-b border-white/10 p-4 lg:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                size={17}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30"
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="جست‌وجو با شماره سفارش، نام، تلفن یا کد رهگیری..."
                className="w-full rounded-xl border border-white/10 bg-black/25 py-3 pr-10 pl-3 text-sm outline-none focus:border-[#c99a86]/50"
              />
            </div>

            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-white/10 bg-[#1a1917] px-3 py-3 text-xs outline-none"
            >
              <option value="">همه وضعیت‌های سفارش</option>
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>

            <select
              value={paymentStatus}
              onChange={(event) => {
                setPaymentStatus(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-white/10 bg-[#1a1917] px-3 py-3 text-xs outline-none"
            >
              <option value="">همه وضعیت‌های پرداخت</option>
              {Object.entries(PAYMENT_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-right">
              <thead className="bg-black/20 text-[11px] text-white/45">
                <tr>
                  <th className="p-4">شماره سفارش</th>
                  <th className="p-4">مشتری</th>
                  <th className="p-4">مبلغ نهایی</th>
                  <th className="p-4">وضعیت سفارش</th>
                  <th className="p-4">پرداخت</th>
                  <th className="p-4">تاریخ ثبت</th>
                  <th className="p-4">جزئیات</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-sm text-white/45">
                      <LoaderCircle className="mx-auto mb-3 animate-spin text-[#c99a86]" />
                      در حال دریافت سفارش‌ها...
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-sm text-white/40">
                      <ShoppingBag size={28} className="mx-auto mb-3 opacity-40" />
                      سفارشی برای نمایش پیدا نشد.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order.id} className="text-xs hover:bg-white/[0.025]">
                      <td className="p-4 font-bold text-[#e4bd8c]" dir="ltr">
                        {order.order_number}
                      </td>
                      <td className="p-4">
                        <p className="font-bold">{order.customer_name}</p>
                        <p className="mt-1 text-[10px] text-white/40" dir="ltr">
                          {order.customer_phone}
                        </p>
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        {money(order.total_amount)}
                      </td>
                      <td className="p-4">
                        <StatusBadge value={order.status} />
                      </td>
                      <td className="p-4">
                        <PaymentBadge value={order.payment_status} />
                      </td>
                      <td className="p-4 whitespace-nowrap text-white/50">
                        {date(order.created_at)}
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={() => openDetails(order)}
                          className="inline-flex items-center gap-2 rounded-lg border border-[#c99a86]/30 px-3 py-2 text-[#e4bd8c]"
                        >
                          <Eye size={14} />
                          مشاهده
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-4">
            <p className="text-xs text-white/40">
              تعداد کل سفارش‌ها: {number(count)}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!hasPrevious || loading}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs disabled:opacity-30"
              >
                <ChevronRight size={15} />
                قبلی
              </button>

              <span className="px-2 text-xs text-white/50">
                صفحه {number(page)}
              </span>

              <button
                type="button"
                disabled={!hasNext || loading}
                onClick={() => setPage((value) => value + 1)}
                className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs disabled:opacity-30"
              >
                بعدی
                <ChevronLeft size={15} />
              </button>
            </div>
          </div>
        </section>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6">
          <div className="my-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-[#c99a86]/25 bg-[#111012] shadow-2xl">
            <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#151414] p-5">
              <div>
                <p className="text-[10px] text-[#c99a86]">ORDER DETAILS</p>
                <h2 className="mt-1 text-lg font-black" dir="ltr">
                  {selected.order_number}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={refreshSelected}
                  disabled={detailLoading || actionLoading}
                  className="rounded-xl border border-white/10 p-3 text-white/60"
                  title="بروزرسانی جزئیات"
                >
                  <RefreshCw size={17} />
                </button>

                <button
                  type="button"
                  onClick={closeDetails}
                  disabled={actionLoading}
                  className="rounded-xl border border-white/10 p-3 text-white/60"
                  aria-label="بستن جزئیات"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            <div className="max-h-[82vh] space-y-5 overflow-y-auto p-4 sm:p-6">
              {detailLoading ? (
                <div className="p-12 text-center text-white/50">
                  <LoaderCircle className="mx-auto mb-3 animate-spin text-[#c99a86]" />
                  در حال دریافت جزئیات سفارش...
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <StatusBadge value={selected.status} />
                    <PaymentBadge value={selected.payment_status} />
                    <span className="text-xs text-white/35">
                      ثبت: {date(selected.created_at)}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Info label="نام مشتری" value={selected.customer_name} />
                    <Info label="شماره تماس" value={selected.customer_phone} />
                    <Info label="ایمیل" value={selected.customer_email} />
                    <Info label="کد پستی" value={selected.postal_code} />
                    <Info label="استان" value={selected.province} />
                    <Info label="شهر" value={selected.city} />
                    <Info label="تاریخ ثبت سفارش" value={date(selected.placed_at)} />
                    <Info label="کد رهگیری" value={selected.tracking_code} />
                  </div>

                  <Panel title="نشانی ارسال">
                    <p className="text-sm leading-8 text-white/70">
                      {selected.shipping_address || "نشانی ثبت نشده است."}
                    </p>
                  </Panel>

                  <Panel title="اقلام سفارش">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[600px] text-right text-xs">
                        <thead className="text-white/40">
                          <tr>
                            <th className="p-3">محصول</th>
                            <th className="p-3">کد کالا</th>
                            <th className="p-3">تعداد</th>
                            <th className="p-3">قیمت واحد</th>
                            <th className="p-3">تخفیف</th>
                            <th className="p-3">جمع</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {(selected.items || []).map((item) => (
                            <tr key={item.id}>
                              <td className="p-3">{item.product_name}</td>
                              <td className="p-3 text-white/45" dir="ltr">
                                {item.product_sku}
                              </td>
                              <td className="p-3">{number(item.quantity)}</td>
                              <td className="p-3 whitespace-nowrap">
                                {money(item.unit_price)}
                              </td>
                              <td className="p-3 whitespace-nowrap">
                                {money(item.discount_amount)}
                              </td>
                              <td className="p-3 whitespace-nowrap text-[#e4bd8c]">
                                {money(item.line_total)}
                              </td>
                            </tr>
                          ))}

                          {!selected.items?.length && (
                            <tr>
                              <td colSpan={6} className="p-5 text-center text-white/40">
                                اطلاعات اقلام سفارش موجود نیست.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Panel>

                  <Panel title="خلاصه مالی سفارش">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      <Info label="جمع کالاها" value={money(selected.subtotal)} />
                      <Info label="تخفیف" value={money(selected.discount_amount)} />
                      <Info label="هزینه ارسال" value={money(selected.shipping_amount)} />
                      <Info label="مالیات" value={money(selected.tax_amount)} />
                      <Info label="مبلغ نهایی" value={money(selected.total_amount)} />
                    </div>
                  </Panel>

                  {selected.customer_note && (
                    <Panel title="یادداشت مشتری">
                      <p className="whitespace-pre-wrap text-sm leading-7 text-white/65">
                        {selected.customer_note}
                      </p>
                    </Panel>
                  )}

                  <Panel title="تاریخچه تغییر وضعیت">
                    <div className="space-y-3">
                      {(selected.status_history || []).map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-white/10 bg-black/20 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Activity size={15} className="text-[#c99a86]" />
                              <span className="text-xs">
                                {STATUS_LABELS[item.old_status] || "شروع"}
                                {" ← "}
                                {STATUS_LABELS[item.new_status] || item.new_status}
                              </span>
                            </div>
                            <span className="text-[10px] text-white/35">
                              {date(item.created_at)}
                            </span>
                          </div>

                          {item.description && (
                            <p className="mt-3 text-xs leading-6 text-white/55">
                              {item.description}
                            </p>
                          )}

                          {item.changed_by_name && (
                            <p className="mt-2 text-[10px] text-white/35">
                              ثبت توسط: {item.changed_by_name}
                            </p>
                          )}
                        </div>
                      ))}

                      {!selected.status_history?.length && (
                        <p className="text-xs text-white/40">
                          تاریخچه‌ای ثبت نشده است.
                        </p>
                      )}
                    </div>
                  </Panel>

                  <Panel title="مدیریت وضعیت سفارش">
                    <div className="space-y-3">
                      <p className="text-xs leading-6 text-white/45">
                        فقط انتقال‌های مجاز تعریف‌شده در بک‌اند نمایش داده می‌شوند.
                      </p>

                      <select
                        value={statusTarget}
                        onChange={(event) => setStatusTarget(event.target.value)}
                        className="w-full rounded-xl border border-white/10 bg-[#1b1917] p-3 text-sm outline-none"
                      >
                        <option value="">انتخاب وضعیت بعدی</option>
                        {(NEXT_STATUSES[selected.status] || []).map((value) => (
                          <option key={value} value={value}>
                            {STATUS_LABELS[value]}
                          </option>
                        ))}
                      </select>

                      <textarea
                        value={statusDescription}
                        onChange={(event) => setStatusDescription(event.target.value)}
                        maxLength={2000}
                        rows={3}
                        placeholder="توضیحات تغییر وضعیت (اختیاری)"
                        className="w-full resize-y rounded-xl border border-white/10 bg-black/25 p-3 text-sm outline-none focus:border-[#c99a86]/50"
                      />

                      <button
                        type="button"
                        onClick={changeStatus}
                        disabled={!statusTarget || actionLoading}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#c99a86] p-3 text-sm font-black text-black disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {actionLoading ? (
                          <LoaderCircle size={17} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={17} />
                        )}
                        ثبت تغییر وضعیت
                      </button>
                    </div>
                  </Panel>

                  <Panel title="ثبت کد رهگیری ارسال">
                    <p className="mb-3 text-xs leading-6 text-white/45">
                      ثبت کد رهگیری فقط برای سفارش‌های در حال آماده‌سازی یا ارسال‌شده در بک‌اند مجاز است. اگر سفارش در حال آماده‌سازی باشد، با ثبت کد به وضعیت ارسال‌شده می‌رود.
                    </p>

                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        value={trackingCode}
                        onChange={(event) => setTrackingCode(event.target.value)}
                        maxLength={100}
                        dir="ltr"
                        placeholder="Tracking code"
                        className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 p-3 text-left text-sm outline-none focus:border-[#c99a86]/50"
                      />

                      <button
                        type="button"
                        onClick={saveTracking}
                        disabled={
                          actionLoading ||
                          !trackingCode.trim() ||
                          !["processing", "shipped"].includes(selected.status)
                        }
                        className="flex items-center justify-center gap-2 rounded-xl border border-[#c99a86]/40 px-5 py-3 text-sm text-[#e4bd8c] disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        {actionLoading ? (
                          <LoaderCircle size={16} className="animate-spin" />
                        ) : (
                          <Send size={16} />
                        )}
                        ثبت کد رهگیری
                      </button>
                    </div>
                  </Panel>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(selected.customer_phone || "")}
                      disabled={!selected.customer_phone}
                      className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs text-white/65 disabled:opacity-30"
                    >
                      <Copy size={14} />
                      کپی شماره مشتری
                    </button>

                    <button
                      type="button"
                      onClick={() => copyText(selected.order_number)}
                      className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs text-white/65"
                    >
                      <Copy size={14} />
                      کپی شماره سفارش
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#c99a86]/15 bg-[#141311] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 text-xs text-white/45">
        {label}
        <span className="text-[#c99a86]">{icon}</span>
      </div>
      <p className="mt-4 text-2xl font-black text-[#e4bd8c]">
        {number(value)}
      </p>
    </div>
  );
}
