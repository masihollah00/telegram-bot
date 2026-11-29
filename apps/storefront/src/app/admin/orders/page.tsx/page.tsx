"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight, RefreshCw, Search, Package, Truck, Clock,
  CheckCircle2, XCircle, AlertCircle, Eye, X, Save,
  LoaderCircle, ShoppingBag, User, Phone, MapPin,
  CreditCard, CalendarDays, Hash, FileText, Filter,
  ChevronDown, ExternalLink
} from "lucide-react";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

type OrderItem = {
  id: string;
  product_name: string;
  product_sku?: string;
  quantity: number;
  unit_price: number;
  discount_amount?: number;
  line_total: number;
};

type HistoryItem = {
  old_status?: string;
  new_status: string;
  description?: string;
  created_at: string;
};

type Order = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  province?: string;
  city?: string;
  postal_code?: string;
  shipping_address?: string;
  customer_note?: string;
  tracking_code?: string;
  subtotal: number;
  discount_amount: number;
  shipping_amount: number;
  tax_amount: number;
  total_amount: number;
  currency?: string;
  created_at: string;
  updated_at?: string;
  shipped_at?: string;
  delivered_at?: string;
  items: OrderItem[];
  status_history: HistoryItem[];
};

const STATUS: Record<string, string> = {
  pending: "در انتظار بررسی",
  confirmed: "تأیید شده",
  processing: "در حال آماده‌سازی",
  shipped: "ارسال شده",
  delivered: "تحویل شده",
  cancelled: "لغو شده",
  refunded: "مرجوع / بازپرداخت"
};

const PAYMENT: Record<string, string> = {
  unpaid: "پرداخت نشده",
  pending: "در انتظار پرداخت",
  paid: "پرداخت موفق",
  failed: "پرداخت ناموفق",
  refunded: "بازپرداخت شده"
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-300 border-amber-500/20",
  confirmed: "bg-sky-500/10 text-sky-300 border-sky-500/20",
  processing: "bg-purple-500/10 text-purple-300 border-purple-500/20",
  shipped: "bg-indigo-500/10 text-indigo-300 border-indigo-500/20",
  delivered: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
  cancelled: "bg-red-500/10 text-red-300 border-red-500/20",
  refunded: "bg-orange-500/10 text-orange-300 border-orange-500/20"
};

const STATUS_OPTIONS = [
  "pending", "confirmed", "processing",
  "shipped", "delivered", "cancelled", "refunded"
];

function money(value?: number) {
  return new Intl.NumberFormat("fa-IR").format(Number(value || 0)) + " تومان";
}

function date(value?: string) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(parsed);
}

function statusLabel(value: string) {
  return STATUS[value] || value || "نامشخص";
}

function paymentLabel(value: string) {
  return PAYMENT[value] || value || "نامشخص";
}

async function readJson(response: Response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error("پاسخ سرور معتبر نیست.");
  }
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");

  const [newStatus, setNewStatus] = useState("");
  const [statusDescription, setStatusDescription] = useState("");
  const [trackingCode, setTrackingCode] = useState("");

  const [csrfToken, setCsrfToken] = useState("");

  const apiFetch = useCallback(
    async (path: string, options: RequestInit = {}) => {
      const headers = new Headers(options.headers || {});
      headers.set("Accept", "application/json");

      if (options.body) {
        headers.set("Content-Type", "application/json");
      }

      if (options.method && options.method.toUpperCase() !== "GET") {
        if (csrfToken) headers.set("X-CSRFToken", csrfToken);
      }

      const response = await fetch(`${API}${path}`, {
        ...options,
        headers,
        credentials: "include",
        cache: "no-store"
      });

      const data = await readJson(response);

      if (!response.ok) {
        throw new Error(
          data.message ||
          data.detail ||
          "ارتباط با سرور با خطا مواجه شد."
        );
      }

      return data;
    },
    [csrfToken]
  );

  const loadOrders = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (paymentFilter) params.set("payment_status", paymentFilter);

      const query = params.toString();
      const data = await apiFetch(
        `/api/admin/store/orders/${query ? `?${query}` : ""}`
      );

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data.results)
          ? data.results
          : [];

      setOrders(list);

      if (selected) {
        const updated = list.find((item: Order) => item.id === selected.id);
        if (updated) setSelected(updated);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "دریافت سفارش‌ها ناموفق بود."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiFetch, search, statusFilter, paymentFilter, selected]);

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const csrfResponse = await fetch(`${API}/api/store/admin/auth/csrf/`, {
          credentials: "include",
          cache: "no-store"
        });

        const csrfData = await readJson(csrfResponse);

        if (!csrfResponse.ok || !csrfData.csrfToken) {
          throw new Error("دریافت مجوز امنیتی انجام نشد.");
        }

        if (!active) return;
        setCsrfToken(csrfData.csrfToken);

        const authResponse = await fetch(`${API}/api/store/admin/auth/me/`, {
          credentials: "include",
          cache: "no-store",
          headers: { Accept: "application/json" }
        });

        const authData = await readJson(authResponse);

        if (!authResponse.ok || !authData.success || !authData.user) {
          throw new Error("نشست مدیر فعال نیست. ابتدا وارد پنل مدیریت شوید.");
        }

        if (!active) return;
        setAuthorized(true);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "بررسی دسترسی ناموفق بود."
          );
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authorized) return;
    const timer = window.setTimeout(() => loadOrders(), 350);
    return () => window.clearTimeout(timer);
  }, [authorized, search, statusFilter, paymentFilter]);

  const stats = useMemo(() => ({
    total: orders.length,
    pending: orders.filter(o => o.status === "pending").length,
    processing: orders.filter(o => o.status === "processing").length,
    shipped: orders.filter(o => o.status === "shipped").length,
    delivered: orders.filter(o => o.status === "delivered").length
  }), [orders]);

  function openOrder(order: Order) {
    setSelected(order);
    setNewStatus(order.status);
    setStatusDescription("");
    setTrackingCode(order.tracking_code || "");
    setNotice("");
  }

  async function changeStatus() {
    if (!selected || !newStatus) return;

    if (newStatus === selected.status) {
      setNotice("وضعیت جدید با وضعیت فعلی یکسان است.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const updated = await apiFetch(
        `/api/admin/store/orders/${selected.id}/change_status/`,
        {
          method: "POST",
          body: JSON.stringify({
            status: newStatus,
            description: statusDescription
          })
        }
      );

      setSelected(updated);
      setNotice("وضعیت سفارش با موفقیت تغییر کرد.");
      await loadOrders(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تغییر وضعیت انجام نشد."
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveTracking() {
    if (!selected || !trackingCode.trim()) {
      setError("کد رهگیری را وارد کنید.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const updated = await apiFetch(
        `/api/admin/store/orders/${selected.id}/set_tracking/`,
        {
          method: "POST",
          body: JSON.stringify({
            tracking_code: trackingCode.trim()
          })
        }
      );

      setSelected(updated);
      setNotice("کد رهگیری ثبت شد.");
      await loadOrders(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ثبت کد رهگیری انجام نشد."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#09090b] text-[#f5f1ee]">
      <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8">

        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <a
              href="/admin"
              className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-white/70 transition hover:bg-white/10"
              aria-label="بازگشت"
            >
              <ArrowRight size={20} />
            </a>
            <div>
              <div className="flex items-center gap-2">
                <Package className="text-[#c99a86]" size={22} />
                <h1 className="text-2xl font-black">مدیریت سفارشات</h1>
              </div>
              <p className="mt-1 text-xs text-white/45">
                مدیریت و پیگیری سفارش‌های فروشگاه پخش جلالی
              </p>
            </div>
          </div>

          <button
            onClick={() => loadOrders(true)}
            disabled={refreshing || loading}
            className="flex items-center gap-2 rounded-xl border border-[#c99a86]/30 bg-[#c99a86]/10 px-4 py-3 text-sm text-[#e6b9a6] transition hover:bg-[#c99a86]/20 disabled:opacity-50"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            بروزرسانی سفارش‌ها
          </button>
        </header>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            <CheckCircle2 size={18} />
            {notice}
          </div>
        )}

        <section className="mb-7 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            { title: "کل سفارش‌های دریافتی", value: stats.total, icon: ShoppingBag },
            { title: "در انتظار بررسی", value: stats.pending, icon: Clock },
            { title: "در حال آماده‌سازی", value: stats.processing, icon: Package },
            { title: "ارسال شده", value: stats.shipped, icon: Truck },
            { title: "تحویل شده", value: stats.delivered, icon: CheckCircle2 }
          ].map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-white/[0.08] bg-[#141416] p-4"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs text-white/45">{item.title}</span>
                  <Icon size={18} className="text-[#c99a86]" />
                </div>
                <div className="text-2xl font-black tabular-nums">
                  {loading ? "—" : item.value.toLocaleString("fa-IR")}
                </div>
              </div>
            );
          })}
        </section>

        <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#141416]">
          <div className="border-b border-white/[0.08] p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Filter size={18} className="text-[#c99a86]" />
              <h2 className="font-bold">جست‌وجو و فیلتر سفارش‌ها</h2>
            </div>

            <div className="grid gap-3 md:grid-cols-[1fr_220px_220px]">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/35"
                />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="شماره سفارش، نام یا شماره مشتری، کد رهگیری..."
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b0d] py-3 pr-11 pl-4 text-sm outline-none transition placeholder:text-white/30 focus:border-[#c99a86]/60"
                />
              </div>

              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-3 text-sm outline-none focus:border-[#c99a86]/60"
              >
                <option value="">همه وضعیت‌های سفارش</option>
                {STATUS_OPTIONS.map(s => (
                  <option key={s} value={s}>{statusLabel(s)}</option>
                ))}
              </select>

              <select
                value={paymentFilter}
                onChange={e => setPaymentFilter(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-3 text-sm outline-none focus:border-[#c99a86]/60"
              >
                <option value="">همه وضعیت‌های پرداخت</option>
                {Object.entries(PAYMENT).map(([key, value]) => (
                  <option key={key} value={key}>{value}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 text-xs text-white/45 sm:px-5">
            <span>فهرست سفارش‌ها</span>
            <span>{orders.length.toLocaleString("fa-IR")} سفارش دریافت‌شده</span>
          </div>

          {loading ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-white/50">
              <LoaderCircle size={30} className="animate-spin text-[#c99a86]" />
              <span className="text-sm">در حال دریافت سفارش‌ها...</span>
            </div>
          ) : orders.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-5 text-center">
              <ShoppingBag size={36} className="text-white/20" />
              <p className="font-bold">سفارشی پیدا نشد</p>
              <p className="text-xs text-white/40">
                سفارش ثبت‌شده‌ای با فیلترهای فعلی وجود ندارد.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-right text-sm">
                <thead className="bg-white/[0.025] text-xs text-white/45">
                  <tr>
                    <th className="px-5 py-4 font-medium">شماره سفارش</th>
                    <th className="px-5 py-4 font-medium">مشتری</th>
                    <th className="px-5 py-4 font-medium">مبلغ نهایی</th>
                    <th className="px-5 py-4 font-medium">وضعیت سفارش</th>
                    <th className="px-5 py-4 font-medium">پرداخت</th>
                    <th className="px-5 py-4 font-medium">تاریخ ثبت</th>
                    <th className="px-5 py-4 font-medium">جزئیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {orders.map(order => (
                    <tr key={order.id} className="transition hover:bg-white/[0.025]">
                      <td className="px-5 py-4 font-bold text-[#e6b9a6]">
                        {order.order_number || order.id.slice(0, 8)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold">{order.customer_name || "مشتری"}</div>
                        <div className="mt-1 text-xs text-white/40" dir="ltr">
                          {order.customer_phone || "—"}
                        </div>
                      </td>
                      <td className="px-5 py-4 font-bold tabular-nums">
                        {money(order.total_amount)}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs ${STATUS_STYLE[order.status] || "border-white/10 bg-white/5 text-white/60"}`}>
                          {statusLabel(order.status)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-white/65">
                        {paymentLabel(order.payment_status)}
                      </td>
                      <td className="px-5 py-4 text-xs text-white/50">
                        {date(order.created_at)}
                      </td>
                      <td className="px-5 py-4">
                        <button
                          onClick={() => openOrder(order)}
                          className="inline-flex items-center gap-2 rounded-lg border border-[#c99a86]/25 bg-[#c99a86]/10 px-3 py-2 text-xs text-[#e6b9a6] hover:bg-[#c99a86]/20"
                        >
                          <Eye size={15} />
                          مشاهده
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {selected && (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
            onMouseDown={e => {
              if (e.target === e.currentTarget) setSelected(null);
            }}
          >
            <div className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#141416] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 p-5">
                <div>
                  <h2 className="text-lg font-black">جزئیات سفارش</h2>
                  <p className="mt-1 text-xs text-[#c99a86]">
                    شماره سفارش: {selected.order_number}
                  </p>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="rounded-xl bg-white/5 p-2 text-white/60 hover:bg-white/10"
                  aria-label="بستن"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="max-h-[75vh] space-y-5 overflow-y-auto p-4 sm:p-6">

                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-4">
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold">
                      <User size={17} className="text-[#c99a86]" />
                      اطلاعات مشتری
                    </div>
                    <p className="text-sm">{selected.customer_name || "—"}</p>
                    <p className="mt-2 text-sm text-white/60" dir="ltr">
                      {selected.customer_phone || "—"}
                    </p>
                    {selected.customer_email && (
                      <p className="mt-2 break-all text-xs text-white/45" dir="ltr">
                        {selected.customer_email}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-4">
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold">
                      <MapPin size={17} className="text-[#c99a86]" />
                      اطلاعات ارسال
                    </div>
                    <p className="text-sm">
                      {[selected.province, selected.city].filter(Boolean).join("، ") || "—"}
                    </p>
                    <p className="mt-2 text-xs leading-6 text-white/55">
                      {selected.shipping_address || "نشانی ثبت نشده"}
                    </p>
                    {selected.postal_code && (
                      <p className="mt-2 text-xs text-white/45">
                        کد پستی: {selected.postal_code}
                      </p>
                    )}
                  </div>
                </section>

                <section className="rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-4">
                  <div className="mb-3 flex items-center gap-2 font-bold">
                    <ShoppingBag size={17} className="text-[#c99a86]" />
                    اقلام سفارش
                  </div>

                  {!selected.items?.length ? (
                    <p className="text-sm text-white/40">اطلاعات اقلام موجود نیست.</p>
                  ) : (
                    <div className="space-y-3">
                      {selected.items.map((item, index) => (
                        <div
                          key={item.id || index}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3 last:border-0 last:pb-0"
                        >
                          <div>
                            <p className="text-sm font-semibold">
                              {item.product_name || "محصول"}
                            </p>
                            <p className="mt-1 text-xs text-white/40">
                              تعداد: {Number(item.quantity).toLocaleString("fa-IR")}
                              {item.product_sku ? ` | کد: ${item.product_sku}` : ""}
                            </p>
                          </div>
                          <div className="text-sm font-bold text-[#e6b9a6]">
                            {money(item.line_total)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-4">
                  <div className="mb-3 flex items-center gap-2 font-bold">
                    <CreditCard size={17} className="text-[#c99a86]" />
                    خلاصه مالی
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-white/60">
                      <span>جمع اقلام</span>
                      <span>{money(selected.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-white/60">
                      <span>تخفیف</span>
                      <span>{money(selected.discount_amount)}</span>
                    </div>
                    <div className="flex justify-between text-white/60">
                      <span>هزینه ارسال</span>
                      <span>{money(selected.shipping_amount)}</span>
                    </div>
                    <div className="flex justify-between text-white/60">
                      <span>مالیات</span>
                      <span>{money(selected.tax_amount)}</span>
                    </div>
                    <div className="flex justify-between border-t border-white/10 pt-3 font-black text-[#e6b9a6]">
                      <span>مبلغ نهایی</span>
                      <span>{money(selected.total_amount)}</span>
                    </div>
                    <div className="flex justify-between border-t border-white/[0.06] pt-3 text-xs">
                      <span className="text-white/45">وضعیت پرداخت</span>
                      <span>{paymentLabel(selected.payment_status)}</span>
                    </div>
                  </div>
                </section>

                {selected.customer_note && (
                  <section className="rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-bold">
                      <FileText size={16} className="text-[#c99a86]" />
                      توضیحات مشتری
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-7 text-white/65">
                      {selected.customer_note}
                    </p>
                  </section>
                )}

                <section className="rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-4">
                  <div className="mb-4 flex items-center gap-2 font-bold">
                    <RefreshCw size={17} className="text-[#c99a86]" />
                    تغییر وضعیت سفارش
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={newStatus}
                      onChange={e => setNewStatus(e.target.value)}
                      className="rounded-xl border border-white/10 bg-[#171719] px-3 py-3 text-sm outline-none focus:border-[#c99a86]/60"
                    >
                      {STATUS_OPTIONS.map(s => (
                        <option key={s} value={s}>{statusLabel(s)}</option>
                      ))}
                    </select>

                    <input
                      value={statusDescription}
                      onChange={e => setStatusDescription(e.target.value)}
                      placeholder="توضیح تغییر وضعیت (اختیاری)"
                      maxLength={2000}
                      className="rounded-xl border border-white/10 bg-[#171719] px-3 py-3 text-sm outline-none placeholder:text-white/30 focus:border-[#c99a86]/60"
                    />
                  </div>

                  <button
                    onClick={changeStatus}
                    disabled={saving || newStatus === selected.status}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#c99a86] px-4 py-3 text-sm font-bold text-[#17100d] transition hover:bg-[#d9aa96] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {saving ? <LoaderCircle size={17} className="animate-spin" /> : <Save size={17} />}
                    ثبت وضعیت جدید
                  </button>
                </section>

                <section className="rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-4">
                  <div className="mb-3 flex items-center gap-2 font-bold">
                    <Truck size={17} className="text-[#c99a86]" />
                    کد رهگیری مرسوله
                  </div>

                  {["processing", "shipped"].includes(selected.status) ? (
                    <>
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                          value={trackingCode}
                          onChange={e => setTrackingCode(e.target.value)}
                          maxLength={100}
                          placeholder="کد رهگیری مرسوله را وارد کنید"
                          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#171719] px-4 py-3 text-sm outline-none placeholder:text-white/30 focus:border-[#c99a86]/60"
                        />
                        <button
                          onClick={saveTracking}
                          disabled={saving || !trackingCode.trim()}
                          className="flex items-center justify-center gap-2 rounded-xl border border-[#c99a86]/30 bg-[#c99a86]/10 px-5 py-3 text-sm text-[#e6b9a6] hover:bg-[#c99a86]/20 disabled:opacity-40"
                        >
                          {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
                          ثبت کد رهگیری
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-white/35">
                        ثبت کد رهگیری برای سفارش در حال آماده‌سازی، وضعیت آن را به «ارسال شده» تغییر می‌دهد.
                      </p>
                    </>
                  ) : (
                    <p className="text-xs leading-6 text-white/45">
                      ثبت کد رهگیری فقط برای سفارش‌های در حال آماده‌سازی یا ارسال‌شده فعال است.
                    </p>
                  )}

                  {selected.tracking_code && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                      <span className="text-xs text-white/50">کد ثبت‌شده</span>
                      <span dir="ltr" className="font-mono text-sm text-emerald-300">
                        {selected.tracking_code}
                      </span>
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-white/[0.07] bg-[#0b0b0d] p-4">
                  <div className="mb-4 flex items-center gap-2 font-bold">
                    <CalendarDays size={17} className="text-[#c99a86]" />
                    تاریخچه سفارش
                  </div>

                  <div className="space-y-4">
                    <div className="border-r border-[#c99a86]/40 pr-4">
                      <p className="text-sm font-semibold">ثبت سفارش</p>
                      <p className="mt-1 text-xs text-white/40">{date(selected.created_at)}</p>
                    </div>

                    {(selected.status_history || []).map((history, index) => (
                      <div key={index} className="border-r border-[#c99a86]/40 pr-4">
                        <p className="text-sm font-semibold">
                          {statusLabel(history.new_status)}
                        </p>
                        {history.description && (
                          <p className="mt-1 text-xs text-white/55">
                            {history.description}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-white/40">
                          {date(history.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                <div className="grid gap-2 text-xs text-white/35 sm:grid-cols-2">
                  <p>آخرین بروزرسانی: {date(selected.updated_at)}</p>
                  <p>تاریخ ارسال: {date(selected.shipped_at)}</p>
                  <p>تاریخ تحویل: {date(selected.delivered_at)}</p>
                  <p className="break-all">شناسه: {selected.id}</p>
                </div>

              </div>

              <div className="border-t border-white/10 p-4">
                <button
                  onClick={() => setSelected(null)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-3 text-sm text-white/70 hover:bg-white/[0.08]"
                >
                  بستن جزئیات
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
  }
