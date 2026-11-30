
"use client";

import { useCallback, useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Clock3,
  CreditCard,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
  Package,
  Truck,
  LoaderCircle,
  BarChart3,
  CalendarDays,
  ShieldCheck,
} from "lucide-react";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const DASHBOARD_URL = `${API}/api/store/admin/dashboard/`;

type DashboardData = {
  dashboard?: {
    generated_at?: string;
    timezone?: string;
    currency?: string;
  };
  overview?: {
    total_products?: number;
    active_products?: number;
    inactive_products?: number;
    total_orders?: number;
    today_orders?: number;
    last_seven_days_orders?: number;
    last_thirty_days_orders?: number;
    total_paid_revenue?: number;
    today_revenue?: number;
    monthly_revenue?: number;
    last_thirty_days_revenue?: number;
    total_partner_applications?: number;
    pending_partner_applications?: number;
  };
  products?: {
    total?: number;
    active?: number;
    inactive?: number;
    in_stock?: number;
    out_of_stock?: number;
    low_stock?: number;
  };
  orders?: {
    total?: number;
    today?: number;
    last_seven_days?: number;
    last_thirty_days?: number;
    pending?: number;
    processing?: number;
    shipped?: number;
    delivered?: number;
    cancelled?: number;
  };
  payments?: {
    paid_orders?: number;
    unpaid_orders?: number;
    pending_orders?: number;
    failed_orders?: number;
    refunded_orders?: number;
    total_paid_revenue?: number;
    today_revenue?: number;
    monthly_revenue?: number;
    last_thirty_days_revenue?: number;
  };
  wholesale?: {
    total?: number;
    pending?: number;
    approved?: number;
    rejected?: number;
  };
  recent_orders?: Array<{
    id: string;
    order_number: string;
    customer_name: string;
    customer_type: string;
    status: string;
    status_label: string;
    payment_status: string;
    payment_status_label: string;
    total_amount: number | string;
    currency: string;
    created_at: string;
  }>;
  low_stock_products?: Array<{
    id: string;
    name: string;
    sku: string;
    stock_quantity: number;
    public_price: number | string;
    availability: string;
  }>;
};

function number(value: number | string | undefined) {
  const parsed = Number(value || 0);

  return new Intl.NumberFormat("fa-IR").format(
    Number.isFinite(parsed) ? parsed : 0
  );
}

function money(value: number | string | undefined) {
  return `${number(value)} تومان`;
}

function dateText(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function percent(part = 0, total = 0) {
  if (!total) return 0;

  return Math.min(100, Math.max(0, (part / total) * 100));
}

async function readResponse(response: Response): Promise<any> {
  const text = await response.text();

  let data: any = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error("پاسخ سرور JSON معتبر نیست.");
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

async function prepareSession() {
  const csrf = await fetch(
    `${API}/api/store/admin/auth/csrf/`,
    {
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    }
  );

  if (!csrf.ok) {
    throw new Error("دریافت نشست امنیتی ناموفق بود.");
  }

  const response = await fetch(
    `${API}/api/store/admin/auth/me/`,
    {
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    }
  );

  if (!response.ok) {
    throw new Error(
      "برای مشاهده داشبورد ابتدا وارد پنل مدیریت شوید."
    );
  }

  const data = await readResponse(response);

  if (!data?.success || !data?.user) {
    throw new Error("حساب کاربری دسترسی مدیریت ندارد.");
  }
}

function StatCard({
  title,
  value,
  detail,
  icon: Icon,
  tone = "gold",
}: {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: "gold" | "green" | "blue" | "red";
}) {
  const tones = {
    gold: "border-[#c99a86]/20 text-[#d9a995] bg-[#c99a86]/[0.07]",
    green: "border-emerald-500/20 text-emerald-300 bg-emerald-500/[0.06]",
    blue: "border-sky-500/20 text-sky-300 bg-sky-500/[0.06]",
    red: "border-rose-500/20 text-rose-300 bg-rose-500/[0.06]",
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#151518] p-4 transition hover:border-[#c99a86]/30">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-white/45">{title}</span>

        <div className={`rounded-xl border p-2 ${tones[tone]}`}>
          <Icon size={18} />
        </div>
      </div>

      <div className="mt-4 break-words text-xl font-black tabular-nums md:text-2xl">
        {value}
      </div>

      <div className="mt-2 text-xs text-white/35">
        {detail}
      </div>
    </div>
  );
}

function ProgressRow({
  title,
  value,
  total,
  tone = "gold",
}: {
  title: string;
  value: number;
  total: number;
  tone?: "gold" | "green" | "blue" | "red";
}) {
  const colors = {
    gold: "bg-[#c99a86]",
    green: "bg-emerald-400",
    blue: "bg-sky-400",
    red: "bg-rose-400",
  };

  const width = percent(value, total);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-white/55">{title}</span>

        <span className="font-bold tabular-nums">
          {number(value)}
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colors[tone]}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await prepareSession();

      const response = await fetch(DASHBOARD_URL, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const result = await readResponse(response);

      if (!result?.success || !result?.overview) {
        throw new Error("ساختار اطلاعات داشبورد معتبر نیست.");
      }

      setData(result);
      setLastUpdated(new Date().toISOString());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "دریافت اطلاعات داشبورد ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const overview = data?.overview;
  const products = data?.products;
  const orders = data?.orders;
  const payments = data?.payments;
  const wholesale = data?.wholesale;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#09090b] p-4 text-[#f5f1ee] md:p-7"
    >
      <div className="mx-auto max-w-[1550px] space-y-6">
        <header className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-[#c99a86]">
              <Activity size={16} />
              JALALI COSMETICS / CONTROL CENTER
            </div>

            <h1 className="text-2xl font-black md:text-3xl">
              داشبورد مدیریتی
            </h1>

            <p className="mt-2 text-sm text-white/40">
              مرکز تحلیل فروش، سفارش‌ها، موجودی و عملکرد فروشگاه
            </p>
          </div>

          <button
            onClick={() => void loadDashboard()}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#c99a86]/30 bg-[#c99a86]/10 px-5 py-3 text-sm font-bold text-[#e4b9a7] transition hover:bg-[#c99a86]/20 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            به‌روزرسانی آمار
          </button>
        </header>

        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-200">
            <AlertTriangle size={19} className="shrink-0" />
            <div className="flex-1">{error}</div>

            <button
              onClick={() => setError("")}
              aria-label="بستن پیام خطا"
            >
              ×
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="flex min-h-80 flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-[#151518]">
            <LoaderCircle
              size={34}
              className="animate-spin text-[#c99a86]"
            />

            <p className="text-sm text-white/45">
              در حال دریافت آمار واقعی فروشگاه...
            </p>
          </div>
        ) : data ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#151518] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-white/50">
                <ShieldCheck size={16} className="text-emerald-400" />
                اطلاعات دریافت‌شده از پایگاه داده
              </div>

              <div className="flex items-center gap-2 text-xs text-white/35">
                <CalendarDays size={15} />
                آخرین دریافت: {dateText(lastUpdated)}
              </div>
            </div>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="مجموع درآمد پرداخت‌شده"
                value={money(overview?.total_paid_revenue)}
                detail="مجموع سفارش‌های پرداخت‌شده"
                icon={Wallet}
                tone="green"
              />

              <StatCard
                title="درآمد امروز"
                value={money(overview?.today_revenue)}
                detail="فقط سفارش‌های پرداخت‌شده امروز"
                icon={TrendingUp}
                tone="gold"
              />

              <StatCard
                title="درآمد ماه جاری"
                value={money(overview?.monthly_revenue)}
                detail="از ابتدای ماه جاری"
                icon={BarChart3}
                tone="blue"
              />

              <StatCard
                title="درآمد ۳۰ روز اخیر"
                value={money(overview?.last_thirty_days_revenue)}
                detail="بر اساس زمان ثبت سفارش"
                icon={CreditCard}
                tone="green"
              />
            </section>

            <section>
              <div className="mb-3 flex items-center gap-2">
                <ShoppingBag size={19} className="text-[#c99a86]" />
                <h2 className="font-bold">عملکرد سفارش‌ها</h2>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  title="کل سفارش‌ها"
                  value={number(orders?.total)}
                  detail="تمام سفارش‌های ثبت‌شده"
                  icon={ShoppingBag}
                />

                <StatCard
                  title="سفارش‌های امروز"
                  value={number(orders?.today)}
                  detail="از ابتدای امروز"
                  icon={Clock3}
                  tone="blue"
                />

                <StatCard
                  title="۷ روز اخیر"
                  value={number(orders?.last_seven_days)}
                  detail="سفارش‌های ثبت‌شده"
                  icon={CalendarDays}
                  tone="green"
                />

                <StatCard
                  title="۳۰ روز اخیر"
                  value={number(orders?.last_thirty_days)}
                  detail="سفارش‌های ثبت‌شده"
                  icon={Activity}
                />
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#151518] p-5">
                <h2 className="mb-5 flex items-center gap-2 font-bold">
                  <Truck size={18} className="text-[#c99a86]" />
                  وضعیت سفارش‌ها
                </h2>

                <div className="space-y-5">
                  <ProgressRow
                    title="در انتظار بررسی"
                    value={orders?.pending || 0}
                    total={orders?.total || 0}
                  />

                  <ProgressRow
                    title="در حال آماده‌سازی"
                    value={orders?.processing || 0}
                    total={orders?.total || 0}
                    tone="blue"
                  />

                  <ProgressRow
                    title="ارسال‌شده"
                    value={orders?.shipped || 0}
                    total={orders?.total || 0}
                    tone="gold"
                  />

                  <ProgressRow
                    title="تحویل‌شده"
                    value={orders?.delivered || 0}
                    total={orders?.total || 0}
                    tone="green"
                  />

                  <ProgressRow
                    title="لغوشده"
                    value={orders?.cancelled || 0}
                    total={orders?.total || 0}
                    tone="red"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#151518] p-5">
                <h2 className="mb-5 flex items-center gap-2 font-bold">
                  <CreditCard size={18} className="text-[#c99a86]" />
                  گزارش پرداخت‌ها
                </h2>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/[0.05] p-4">
                    <div className="text-xs text-white/45">
                      پرداخت موفق
                    </div>
                    <div className="mt-2 text-2xl font-black text-emerald-300">
                      {number(payments?.paid_orders)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.05] p-4">
                    <div className="text-xs text-white/45">
                      پرداخت‌نشده
                    </div>
                    <div className="mt-2 text-2xl font-black text-amber-300">
                      {number(payments?.unpaid_orders)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-sky-500/15 bg-sky-500/[0.05] p-4">
                    <div className="text-xs text-white/45">
                      در انتظار پرداخت
                    </div>
                    <div className="mt-2 text-2xl font-black text-sky-300">
                      {number(payments?.pending_orders)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-rose-500/15 bg-rose-500/[0.05] p-4">
                    <div className="text-xs text-white/45">
                      پرداخت ناموفق
                    </div>
                    <div className="mt-2 text-2xl font-black text-rose-300">
                      {number(payments?.failed_orders)}
                    </div>
                  </div>

                  <div className="col-span-2 rounded-xl border border-white/10 bg-black/20 p-4">
                    <div className="text-xs text-white/45">
                      سفارش‌های بازپرداخت‌شده
                    </div>
                    <div className="mt-2 text-xl font-black">
                      {number(payments?.refunded_orders)}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-center gap-2">
                <Boxes size={19} className="text-[#c99a86]" />
                <h2 className="font-bold">وضعیت محصولات و انبار</h2>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  title="کل محصولات"
                  value={number(products?.total)}
                  detail="تمام محصولات ثبت‌شده"
                  icon={Package}
                />

                <StatCard
                  title="محصولات فعال"
                  value={number(products?.active)}
                  detail="فعال در فروشگاه"
                  icon={CheckCircle2}
                  tone="green"
                />

                <StatCard
                  title="ناموجود"
                  value={number(products?.out_of_stock)}
                  detail="موجودی صفر"
                  icon={AlertTriangle}
                  tone="red"
                />

                <StatCard
                  title="موجودی کم"
                  value={number(products?.low_stock)}
                  detail="موجودی حداکثر ۵ عدد"
                  icon={Boxes}
                  tone="gold"
                />
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#151518] p-5">
                <h2 className="mb-5 flex items-center gap-2 font-bold">
                  <AlertTriangle size={18} className="text-amber-300" />
                  هشدار موجودی محصولات
                </h2>

                {!data.low_stock_products?.length ? (
                  <div className="rounded-xl bg-white/[0.025] p-5 text-center text-sm text-white/40">
                    محصول کم‌موجودی برای نمایش وجود ندارد.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.low_stock_products.map((product) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/20 p-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">
                            {product.name}
                          </div>
                          <div className="mt-1 text-xs text-white/35">
                            کد محصول: {product.sku || "—"}
                          </div>
                        </div>

                        <div className="shrink-0 text-left">
                          <div
                            className={`text-lg font-black ${
                              product.stock_quantity === 0
                                ? "text-rose-300"
                                : "text-amber-300"
                            }`}
                          >
                            {number(product.stock_quantity)}
                          </div>
                          <div className="text-[10px] text-white/35">
                            موجودی
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#151518] p-5">
                <h2 className="mb-5 flex items-center gap-2 font-bold">
                  <Users size={18} className="text-[#c99a86]" />
                  درخواست‌های همکاری عمده
                </h2>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                    <div className="text-xs text-white/40">
                      کل درخواست‌ها
                    </div>
                    <div className="mt-2 text-2xl font-black">
                      {number(wholesale?.total)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.05] p-4">
                    <div className="text-xs text-white/40">
                      در انتظار بررسی
                    </div>
                    <div className="mt-2 text-2xl font-black text-amber-300">
                      {number(wholesale?.pending)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/[0.05] p-4">
                    <div className="text-xs text-white/40">
                      تأییدشده
                    </div>
                    <div className="mt-2 text-2xl font-black text-emerald-300">
                      {number(wholesale?.approved)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-rose-500/15 bg-rose-500/[0.05] p-4">
                    <div className="text-xs text-white/40">
                      ردشده
                    </div>
                    <div className="mt-2 text-2xl font-black text-rose-300">
                      {number(wholesale?.rejected)}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-white/40">
                  <span>نسبت درخواست‌های تأییدشده</span>
                  <span className="font-bold text-emerald-300">
                    {number(
                      percent(
                        wholesale?.approved || 0,
                        wholesale?.total || 0
                      ).toFixed(0)
                    )}٪
                  </span>
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#151518]">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <div>
                  <h2 className="font-bold">آخرین سفارش‌ها</h2>
                  <p className="mt-1 text-xs text-white/35">
                    ۱۰ سفارش اخیر ثبت‌شده در سیستم
                  </p>
                </div>

                <ShoppingBag
                  size={19}
                  className="text-[#c99a86]"
                />
              </div>

              {!data.recent_orders?.length ? (
                <div className="p-8 text-center text-sm text-white/40">
                  هنوز سفارشی ثبت نشده است.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] text-right text-sm">
                    <thead className="bg-black/20 text-xs text-white/40">
                      <tr>
                        <th className="px-5 py-4">شماره سفارش</th>
                        <th className="px-5 py-4">مشتری</th>
                        <th className="px-5 py-4">نوع مشتری</th>
                        <th className="px-5 py-4">وضعیت</th>
                        <th className="px-5 py-4">پرداخت</th>
                        <th className="px-5 py-4">مبلغ</th>
                        <th className="px-5 py-4">تاریخ</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-white/5">
                      {data.recent_orders.map((order) => (
                        <tr
                          key={order.id}
                          className="transition hover:bg-white/[0.025]"
                        >
                          <td className="px-5 py-4 font-bold text-[#e3b7a5]">
                            {order.order_number}
                          </td>

                          <td className="px-5 py-4">
                            {order.customer_name}
                          </td>

                          <td className="px-5 py-4 text-xs text-white/45">
                            {order.customer_type === "wholesale"
                              ? "عمده"
                              : "عادی"}
                          </td>

                          <td className="px-5 py-4 text-xs">
                            {order.status_label || order.status}
                          </td>

                          <td className="px-5 py-4 text-xs">
                            {order.payment_status_label ||
                              order.payment_status}
                          </td>

                          <td className="px-5 py-4 font-bold">
                            {money(order.total_amount)}
                          </td>

                          <td className="px-5 py-4 text-xs text-white/40">
                            {dateText(order.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-white/35">
              <span className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-emerald-400" />
                داشبورد متصل به API مدیریتی
              </span>

              <span>
                منطقه زمانی: {data.dashboard?.timezone || "تنظیم سرور"}
              </span>
            </footer>
          </>
        ) : null}
      </div>
    </main>
  );
}
