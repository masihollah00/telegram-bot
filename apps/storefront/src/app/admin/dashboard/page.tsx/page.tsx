"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  Boxes,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

type DashboardData = {
  dashboard?: {
    generated_at?: string;
    timezone?: string;
    currency?: string;
  };
  overview?: Record<string, number>;
  products?: Record<string, number>;
  orders?: Record<string, number>;
  payments?: Record<string, number>;
  wholesale?: Record<string, number>;
  recent_orders?: Array<{
    id: string;
    order_number: string;
    customer_name: string;
    customer_type: string;
    status: string;
    status_label: string;
    payment_status: string;
    payment_status_label: string;
    total_amount: number;
    currency: string;
    created_at: string;
  }>;
  low_stock_products?: Array<{
    id: string;
    name: string;
    sku: string;
    stock_quantity: number;
    public_price: number;
    availability: string;
  }>;
};

function money(value: unknown) {
  const amount = Number(value || 0);
  return `${new Intl.NumberFormat("fa-IR").format(amount)} تومان`;
}

function number(value: unknown) {
  return new Intl.NumberFormat("fa-IR").format(Number(value || 0));
}

function date(value?: string) {
  if (!value) return "—";

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(parsed);
}

function statusStyle(status: string) {
  const styles: Record<string, string> = {
    pending: "bg-amber-500/10 text-amber-300 border-amber-500/20",
    confirmed: "bg-sky-500/10 text-sky-300 border-sky-500/20",
    processing: "bg-blue-500/10 text-blue-300 border-blue-500/20",
    shipped: "bg-violet-500/10 text-violet-300 border-violet-500/20",
    delivered: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
    cancelled: "bg-red-500/10 text-red-300 border-red-500/20",
    refunded: "bg-orange-500/10 text-orange-300 border-orange-500/20",
    paid: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
    unpaid: "bg-amber-500/10 text-amber-300 border-amber-500/20",
    failed: "bg-red-500/10 text-red-300 border-red-500/20",
  };

  return styles[status] || "bg-white/5 text-gray-300 border-white/10";
}

function StatCard({
  title,
  value,
  detail,
  icon: Icon,
  accent = "text-[#D5A58F]",
}: {
  title: string;
  value: string;
  detail?: string;
  icon: React.ElementType;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#141416] p-5 transition hover:border-[#C99A86]/40">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-gray-400">{title}</span>
        <div className={`rounded-xl bg-white/[0.05] p-3 ${accent}`}>
          <Icon size={20} />
        </div>
      </div>

      <div className="mt-4 text-2xl font-bold text-white" dir="auto">
        {value}
      </div>

      {detail && (
        <div className="mt-2 text-xs text-gray-500">{detail}</div>
      )}
    </div>
  );
}

function SectionTitle({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-bold text-white">{title}</h2>

      {description && (
        <p className="mt-1 text-xs text-gray-500">{description}</p>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const fetchDashboard = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const authResponse = await fetch(
        `${API_BASE}/api/store/admin/auth/me/`,
        {
          credentials: "include",
          cache: "no-store",
        }
      );

      if (!authResponse.ok) {
        throw new Error(
          "نشست مدیریت معتبر نیست؛ ابتدا وارد پنل مدیریت شوید."
        );
      }

      const authData = await authResponse.json();

      if (!authData?.success || !authData?.user) {
        throw new Error("دسترسی مدیریت تأیید نشد.");
      }

      const response = await fetch(
        `${API_BASE}/api/store/admin/dashboard/`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.detail ||
            result?.message ||
            `خطا در دریافت داشبورد: HTTP ${response.status}`
        );
      }

      if (!result?.success) {
        throw new Error(
          result?.message || "پاسخ داشبورد معتبر نیست."
        );
      }

      setData(result);
      setLastUpdated(new Date().toISOString());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ارتباط با سرور برقرار نشد."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const overview = data?.overview || {};
  const products = data?.products || {};
  const orders = data?.orders || {};
  const payments = data?.payments || {};
  const wholesale = data?.wholesale || {};

  const orderRows = useMemo(
    () => data?.recent_orders || [],
    [data]
  );

  const stockRows = useMemo(
    () => data?.low_stock_products || [],
    [data]
  );

  if (loading) {
    return (
      <main
        dir="rtl"
        className="min-h-screen bg-[#0B0B0D] p-6 text-white"
      >
        <div className="flex min-h-[65vh] flex-col items-center justify-center gap-4">
          <LoaderCircle
            className="animate-spin text-[#C99A86]"
            size={38}
          />
          <p className="text-sm text-gray-400">
            در حال دریافت اطلاعات واقعی فروشگاه...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#0B0B0D] p-4 text-white md:p-7"
    >
      <div className="mx-auto max-w-[1600px] space-y-7">
        <header className="flex flex-col justify-between gap-5 border-b border-white/[0.08] pb-6 md:flex-row md:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-[#C99A86]">
              <Activity size={15} />
              JALALI · MANAGEMENT CENTER
            </div>

            <h1 className="text-2xl font-black md:text-3xl">
              داشبورد مدیریت فروشگاه
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              نمای کلی فروش، سفارش‌ها، موجودی و عملکرد فروشگاه
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-white/10 bg-[#141416] px-4 py-3 text-xs text-gray-400">
              آخرین دریافت: {date(lastUpdated)}
            </div>

            <button
              onClick={() => void fetchDashboard(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C99A86] px-4 py-3 text-sm font-bold text-[#171210] transition hover:bg-[#e0b49e] disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              به‌روزرسانی آمار
            </button>
          </div>
        </header>

        {error && (
          <div className="flex flex-col gap-3 rounded-2xl border border-red-500/30 bg-red-500/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 shrink-0 text-red-400" />

              <div>
                <p className="font-bold text-red-300">
                  دریافت داشبورد ناموفق بود
                </p>

                <p className="mt-1 text-sm text-gray-300">{error}</p>
              </div>
            </div>

            <button
              onClick={() => void fetchDashboard(true)}
              disabled={refreshing}
              className="rounded-lg border border-red-400/30 px-4 py-2 text-sm text-red-200 disabled:opacity-50"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {data && (
          <>
            <section>
              <SectionTitle
                title="نمای کلی کسب‌وکار"
                description="مقادیر زیر مستقیماً از API مدیریتی و دیتابیس دریافت می‌شوند."
              />

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  title="مجموع فروش پرداخت‌شده"
                  value={money(overview.total_paid_revenue)}
                  detail={`۳۰ روز اخیر: ${money(
                    overview.last_thirty_days_revenue
                  )}`}
                  icon={Wallet}
                />

                <StatCard
                  title="کل سفارش‌ها"
                  value={number(overview.total_orders)}
                  detail={`امروز: ${number(
                    overview.today_orders
                  )} سفارش`}
                  icon={ShoppingBag}
                  accent="text-sky-300"
                />

                <StatCard
                  title="کل محصولات"
                  value={number(overview.total_products)}
                  detail={`${number(products.active)} محصول فعال`}
                  icon={Package}
                  accent="text-violet-300"
                />

                <StatCard
                  title="درخواست‌های عمده‌فروشی"
                  value={number(overview.total_partner_applications)}
                  detail={`${number(
                    overview.pending_partner_applications
                  )} درخواست در انتظار`}
                  icon={Users}
                  accent="text-amber-300"
                />
              </div>
            </section>

            <section>
              <SectionTitle title="گزارش فروش و پرداخت" />

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  title="فروش امروز"
                  value={money(payments.today_revenue)}
                  icon={TrendingUp}
                />

                <StatCard
                  title="فروش ماه جاری"
                  value={money(payments.monthly_revenue)}
                  icon={Wallet}
                />

                <StatCard
                  title="سفارش‌های پرداخت‌شده"
                  value={number(payments.paid_orders)}
                  icon={CheckCircle2}
                  accent="text-emerald-300"
                />

                <StatCard
                  title="پرداخت‌های ناموفق"
                  value={number(payments.failed_orders)}
                  icon={XCircle}
                  accent="text-red-300"
                />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ["پرداخت‌نشده", payments.unpaid_orders],
                  ["در انتظار پرداخت", payments.pending_orders],
                  ["بازپرداخت‌شده", payments.refunded_orders],
                  ["فروش ۷ روز اخیر", orders.last_seven_days],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl border border-white/[0.07] bg-[#141416] p-4"
                  >
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className="mt-2 text-xl font-bold">
                      {number(value)}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <SectionTitle title="وضعیت سفارش‌ها" />

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <StatCard
                  title="در انتظار"
                  value={number(orders.pending)}
                  icon={Clock3}
                  accent="text-amber-300"
                />

                <StatCard
                  title="در حال پردازش"
                  value={number(orders.processing)}
                  icon={Activity}
                  accent="text-blue-300"
                />

                <StatCard
                  title="ارسال‌شده"
                  value={number(orders.shipped)}
                  icon={Truck}
                  accent="text-violet-300"
                />

                <StatCard
                  title="تحویل‌شده"
                  value={number(orders.delivered)}
                  icon={CheckCircle2}
                  accent="text-emerald-300"
                />

                <StatCard
                  title="لغوشده"
                  value={number(orders.cancelled)}
                  icon={XCircle}
                  accent="text-red-300"
                />
              </div>
            </section>

            <section>
              <SectionTitle title="مدیریت موجودی محصولات" />

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  title="موجود و فعال"
                  value={number(products.in_stock)}
                  icon={Boxes}
                />

                <StatCard
                  title="ناموجود"
                  value={number(products.out_of_stock)}
                  icon={Package}
                  accent="text-red-300"
                />

                <StatCard
                  title="موجودی کم"
                  value={number(products.low_stock)}
                  detail="۵ عدد یا کمتر"
                  icon={AlertTriangle}
                  accent="text-amber-300"
                />

                <StatCard
                  title="محصولات غیرفعال"
                  value={number(products.inactive)}
                  icon={ArrowDownLeft}
                  accent="text-gray-300"
                />
              </div>
            </section>

            <section className="grid gap-6 xl:grid-cols-2">
              <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#141416] p-5">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold">آخرین سفارش‌ها</h2>
                    <p className="mt-1 text-xs text-gray-500">
                      حداکثر ۱۰ سفارش ثبت‌شده اخیر
                    </p>
                  </div>

                  <ShoppingBag className="text-[#C99A86]" />
                </div>

                {orderRows.length === 0 ? (
                  <p className="py-8 text-center text-sm text-gray-500">
                    هنوز سفارشی ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {orderRows.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-xl border border-white/[0.06] bg-black/20 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-white">
                              سفارش {order.order_number || order.id}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              {order.customer_name || "مشتری"} ·{" "}
                              {date(order.created_at)}
                            </p>
                          </div>

                          <p className="font-bold text-[#D5A58F]">
                            {money(order.total_amount)}
                          </p>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <span
                            className={`rounded-full border px-3 py-1 text-xs ${statusStyle(
                              order.status
                            )}`}
                          >
                            {order.status_label || order.status}
                          </span>

                          <span
                            className={`rounded-full border px-3 py-1 text-xs ${statusStyle(
                              order.payment_status
                            )}`}
                          >
                            {order.payment_status_label ||
                              order.payment_status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#141416] p-5">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold">هشدار موجودی کالا</h2>
                    <p className="mt-1 text-xs text-gray-500">
                      محصولات فعال با موجودی ۵ عدد یا کمتر
                    </p>
                  </div>

                  <AlertTriangle className="text-amber-300" />
                </div>

                {stockRows.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-8 text-center">
                    <CheckCircle2
                      className="text-emerald-400"
                      size={28}
                    />

                    <p className="text-sm text-gray-400">
                      محصول کم‌موجودی در فهرست هشدار نیست.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {stockRows.map((product) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-4"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">
                            {product.name}
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            کد کالا: {product.sku || "—"}
                          </p>
                        </div>

                        <div className="shrink-0 text-left">
                          <p
                            className={`font-bold ${
                              product.stock_quantity <= 2
                                ? "text-red-300"
                                : "text-amber-300"
                            }`}
                          >
                            {number(product.stock_quantity)} عدد
                          </p>

                          <p className="mt-1 text-[11px] text-gray-500">
                            {money(product.public_price)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-white/[0.08] bg-[#141416] p-5">
              <SectionTitle
                title="وضعیت همکاری عمده‌فروشی"
                description="آمار درخواست‌های همکاری ثبت‌شده در سامانه"
              />

              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    title: "در انتظار بررسی",
                    value: wholesale.pending,
                    icon: Clock3,
                    color: "text-amber-300",
                  },
                  {
                    title: "تأییدشده",
                    value: wholesale.approved,
                    icon: CheckCircle2,
                    color: "text-emerald-300",
                  },
                  {
                    title: "ردشده",
                    value: wholesale.rejected,
                    icon: XCircle,
                    color: "text-red-300",
                  },
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <div
                      key={item.title}
                      className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/20 p-4"
                    >
                      <div>
                        <p className="text-xs text-gray-500">
                          {item.title}
                        </p>

                        <p className="mt-2 text-2xl font-bold">
                          {number(item.value)}
                        </p>
                      </div>

                      <Icon className={item.color} size={23} />
                    </div>
                  );
                })}
              </div>
            </section>

            <footer className="flex flex-col justify-between gap-2 border-t border-white/[0.08] pt-5 text-xs text-gray-600 sm:flex-row">
              <span>JALALI COSMETICS · MANAGEMENT SYSTEM</span>

              <span>
                زمان تولید آمار: {date(data.dashboard?.generated_at)}
              </span>
            </footer>
          </>
        )}
      </div>
    </main>
  );
    }
