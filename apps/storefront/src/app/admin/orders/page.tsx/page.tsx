"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
Search,
RefreshCw,
Eye,
X,
Package,
Truck,
CheckCircle2,
Clock3,
AlertTriangle,
ChevronRight,
ChevronLeft,
ClipboardList,
MapPin,
User,
CreditCard,
Save,
LoaderCircle,
Filter,
FileText,
} from "lucide-react";

type OrderItem = {
id: string;
product_name: string;
product_sku: string;
quantity: number;
unit_price: number | string;
discount_amount: number | string;
line_total: number | string;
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
subtotal: number | string;
discount_amount: number | string;
shipping_amount: number | string;
tax_amount: number | string;
total_amount: number | string;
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
items: OrderItem[];
status_history: StatusHistory[];
};

const API = (
process.env.NEXT_PUBLIC_API_BASE_URL ||
"https://jalali-backend.onrender.com"
).replace(//+$/, "");

const ORDERS_URL = "${API}/api/admin/store/orders/";

const ORDER_STATUSES = [
{ value: "pending", label: "در انتظار بررسی" },
{ value: "confirmed", label: "تأیید شده" },
{ value: "processing", label: "در حال آماده‌سازی" },
{ value: "shipped", label: "ارسال شده" },
{ value: "delivered", label: "تحویل شده" },
{ value: "cancelled", label: "لغو شده" },
{ value: "refunded", label: "مرجوع شده" },
];

const PAYMENT_STATUSES = [
{ value: "unpaid", label: "پرداخت نشده" },
{ value: "pending", label: "در انتظار پرداخت" },
{ value: "paid", label: "پرداخت شده" },
{ value: "failed", label: "ناموفق" },
{ value: "refunded", label: "بازپرداخت شده" },
];

function money(value: number | string | undefined) {
const amount = Number(value || 0);
return new Intl.NumberFormat("fa-IR").format(
Number.isFinite(amount) ? amount : 0
);
}

function dateText(value?: string | null) {
if (!value) return "—";

const date = new Date(value);
if (Number.isNaN(date.getTime())) return "—";

return new Intl.DateTimeFormat("fa-IR", {
dateStyle: "medium",
timeStyle: "short",
}).format(date);
}

function statusLabel(value: string) {
return (
ORDER_STATUSES.find((item) => item.value === value)?.label ||
value ||
"نامشخص"
);
}

function paymentLabel(value: string) {
return (
PAYMENT_STATUSES.find((item) => item.value === value)?.label ||
value ||
"نامشخص"
);
}

function statusStyle(value: string) {
const styles: Record<string, string> = {
pending: "border-amber-500/30 bg-amber-500/10 text-amber-300",
confirmed: "border-sky-500/30 bg-sky-500/10 text-sky-300",
processing: "border-violet-500/30 bg-violet-500/10 text-violet-300",
shipped: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
delivered: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
cancelled: "border-rose-500/30 bg-rose-500/10 text-rose-300",
refunded: "border-orange-500/30 bg-orange-500/10 text-orange-300",
};

return styles[value] || "border-white/10 bg-white/5 text-white/60";
}

function paymentStyle(value: string) {
if (value === "paid") {
return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
}

if (value === "failed" || value === "refunded") {
return "border-rose-500/30 bg-rose-500/10 text-rose-300";
}

return "border-amber-500/30 bg-amber-500/10 text-amber-300";
}

function getCookie(name: string) {
if (typeof document === "undefined") return "";

const prefix = "${name}=";

const item = document.cookie
.split(";")
.map((part) => part.trim())
.find((part) => part.startsWith(prefix));

return item ? decodeURIComponent(item.slice(prefix.length)) : "";
}

async function readResponse(response: Response) {
const text = await response.text();

let data: any = {};

try {
data = text ? JSON.parse(text) : {};
} catch {
data = {
detail: text || "پاسخ سرور قابل خواندن نیست.",
};
}

if (!response.ok) {
const message =
data?.detail ||
data?.message ||
data?.error ||
"خطای سرور: ${response.status}";

throw new Error(
  typeof message === "string"
    ? message
    : `خطای سرور: ${response.status}`
);

}

return data;
}

export default function AdminOrdersPage() {
const [orders, setOrders] = useState<Order[]>([]);
const [selected, setSelected] = useState<Order | null>(null);

const [search, setSearch] = useState("");
const [statusFilter, setStatusFilter] = useState("");
const [paymentFilter, setPaymentFilter] = useState("");

const [page, setPage] = useState(1);
const [count, setCount] = useState(0);
const [hasNext, setHasNext] = useState(false);
const [hasPrevious, setHasPrevious] = useState(false);

const [loading, setLoading] = useState(true);
const [saving, setSaving] = useState(false);
const [sessionReady, setSessionReady] = useState(false);

const [error, setError] = useState("");
const [notice, setNotice] = useState("");

const [newStatus, setNewStatus] = useState("");
const [statusDescription, setStatusDescription] = useState("");

const [trackingCode, setTrackingCode] = useState("");
const [trackingError, setTrackingError] = useState("");

const csrfToken = useCallback(() => {
return getCookie("csrftoken");
}, []);

const prepareSession = useCallback(async () => {
const csrfResponse = await fetch(
"${API}/api/store/admin/auth/csrf/",
{
method: "GET",
credentials: "include",
cache: "no-store",
}
);

if (!csrfResponse.ok) {
  throw new Error("دریافت اطلاعات امنیتی نشست ناموفق بود.");
}

const response = await fetch(
  `${API}/api/store/admin/auth/me/`,
  {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  }
);

if (!response.ok) {
  throw new Error(
    "نشست مدیریت معتبر نیست. ابتدا وارد پنل مدیریت شوید."
  );
}

const data = await readResponse(response);

if (!data?.success || !data?.user) {
  throw new Error("دسترسی مدیریت تأیید نشد.");
}

}, []);

const loadOrders = useCallback(async () => {
setLoading(true);
setError("");

try {
  const params = new URLSearchParams();

  params.set("page", String(page));

  if (search.trim()) {
    params.set("search", search.trim());
  }

  if (statusFilter) {
    params.set("status", statusFilter);
  }

  if (paymentFilter) {
    params.set("payment_status", paymentFilter);
  }

  const response = await fetch(
    `${ORDERS_URL}?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    }
  );

  const data = await readResponse(response);

  const rows: Order[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.data)
        ? data.data
        : [];

  setOrders(rows);

  setCount(
    typeof data?.count === "number"
      ? data.count
      : rows.length
  );

  setHasNext(Boolean(data?.next));
  setHasPrevious(Boolean(data?.previous));
} catch (err: any) {
  setError(
    err?.message || "دریافت سفارش‌ها ناموفق بود."
  );
  setOrders([]);
  setCount(0);
  setHasNext(false);
  setHasPrevious(false);
} finally {
  setLoading(false);
}

}, [page, search, statusFilter, paymentFilter]);

useEffect(() => {
let active = true;

async function initialize() {
  try {
    await prepareSession();

    if (active) {
      setSessionReady(true);
    }
  } catch (err: any) {
    if (active) {
      setError(
        err?.message || "اتصال به پنل مدیریت برقرار نشد."
      );
      setLoading(false);
    }
  }
}

initialize();

return () => {
  active = false;
};

}, [prepareSession]);

useEffect(() => {
if (!sessionReady) return;

loadOrders();

}, [sessionReady, loadOrders]);

const refresh = async () => {
setError("");

try {
  await prepareSession();
  await loadOrders();
} catch (err: any) {
  setError(
    err?.message || "به‌روزرسانی اطلاعات انجام نشد."
  );
}

};

const openOrder = (order: Order) => {
setSelected(order);
setNewStatus(order.status);
setStatusDescription("");
setTrackingCode(order.tracking_code || "");
setTrackingError("");
setNotice("");
};

const loadOrderDetail = async (id: string) => {
const response = await fetch(
"${ORDERS_URL}${id}/",
{
method: "GET",
credentials: "include",
cache: "no-store",
}
);

return (await readResponse(response)) as Order;

};

const updateSelected = async (id: string) => {
const updated = await loadOrderDetail(id);

setSelected(updated);

setOrders((current) =>
  current.map((item) =>
    item.id === id ? updated : item
  )
);

};

const changeStatus = async () => {
if (!selected || !newStatus) return;

if (newStatus === selected.status) {
  setNotice("وضعیت سفارش تغییری نکرده است.");
  return;
}

setSaving(true);
setError("");
setNotice("");

try {
  const token = csrfToken();

  const response = await fetch(
    `${ORDERS_URL}${selected.id}/change_status/`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(token
          ? { "X-CSRFToken": token }
          : {}),
      },
      body: JSON.stringify({
        status: newStatus,
        description: statusDescription.trim(),
      }),
    }
  );

  const updated = (await readResponse(response)) as Order;

  setSelected(updated);

  setOrders((current) =>
    current.map((item) =>
      item.id === updated.id ? updated : item
    )
  );

  setStatusDescription("");
  setNotice("وضعیت سفارش با موفقیت ثبت شد.");
} catch (err: any) {
  setError(
    err?.message || "تغییر وضعیت سفارش انجام نشد."
  );
} finally {
  setSaving(false);
}

};

const saveTracking = async () => {
if (!selected) return;

const code = trackingCode.trim();

if (!code) {
  setTrackingError("کد رهگیری را وارد کنید.");
  return;
}

if (code.length > 100) {
  setTrackingError(
    "کد رهگیری نباید بیشتر از ۱۰۰ نویسه باشد."
  );
  return;
}

if (
  !["processing", "shipped"].includes(selected.status)
) {
  setTrackingError(
    "ثبت کد رهگیری فقط برای سفارش در حال آماده‌سازی یا ارسال‌شده مجاز است."
  );
  return;
}

setSaving(true);
setTrackingError("");
setError("");
setNotice("");

try {
  const token = csrfToken();

  const response = await fetch(
    `${ORDERS_URL}${selected.id}/set_tracking/`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(token
          ? { "X-CSRFToken": token }
          : {}),
      },
      body: JSON.stringify({
        tracking_code: code,
      }),
    }
  );

  const updated = (await readResponse(response)) as Order;

  setSelected(updated);

  setOrders((current) =>
    current.map((item) =>
      item.id === updated.id ? updated : item
    )
  );

  setNotice("کد رهگیری با موفقیت ثبت شد.");
} catch (err: any) {
  setTrackingError(
    err?.message || "ثبت کد رهگیری انجام نشد."
  );
} finally {
  setSaving(false);
}

};

const summary = useMemo(() => {
return {
total: count,
visible: orders.length,
pending: orders.filter(
(item) => item.status === "pending"
).length,
paid: orders.filter(
(item) => item.payment_status === "paid"
).length,
};
}, [orders, count]);

const closeModal = () => {
setSelected(null);
setNotice("");
setTrackingError("");
};

return (
<main
dir="rtl"
className="min-h-screen bg-[#09090b] p-4 text-[#f5f1ee] md:p-7"
>
<div className="mx-auto max-w-[1500px] space-y-6">
<header className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center">
<div>
<div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.2em] text-[#c99a86]">
<ClipboardList size={16} />
JALALI COSMETICS / MANAGEMENT
</div>

        <h1 className="text-2xl font-black md:text-3xl">
          مدیریت سفارش‌ها
        </h1>

        <p className="mt-2 text-sm text-white/45">
          بررسی سفارش‌ها، پیگیری وضعیت پرداخت و مدیریت ارسال مشتریان
        </p>
      </div>

      <button
        onClick={refresh}
        disabled={loading}
        className="flex items-center justify-center gap-2 rounded-xl border border-[#c99a86]/30 bg-[#c99a86]/10 px-5 py-3 text-sm font-bold text-[#e4b9a7] transition hover:bg-[#c99a86]/20 disabled:opacity-50"
      >
        <RefreshCw
          size={17}
          className={loading ? "animate-spin" : ""}
        />
        به‌روزرسانی اطلاعات
      </button>
    </header>

    {error && (
      <div className="flex items-start gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-200">
        <AlertTriangle
          className="mt-0.5 shrink-0"
          size={19}
        />

        <div className="min-w-0 flex-1">{error}</div>

        <button
          onClick={() => setError("")}
          aria-label="بستن"
        >
          <X size={17} />
        </button>
      </div>
    )}

    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="rounded-2xl border border-white/10 bg-[#151518] p-4">
        <div className="flex items-center justify-between text-white/45">
          <span className="text-xs">
            کل سفارش‌های فهرست
          </span>
          <Package size={18} />
        </div>

        <div className="mt-3 text-2xl font-black tabular-nums">
          {money(summary.total)}
        </div>
      </div>

      <div className="rounded-2xl border border-amber-500/20 bg-[#151518] p-4">
        <div className="flex items-center justify-between text-amber-300/70">
          <span className="text-xs">
            در انتظار بررسی
          </span>
          <Clock3 size={18} />
        </div>

        <div className="mt-3 text-2xl font-black tabular-nums">
          {money(summary.pending)}
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-500/20 bg-[#151518] p-4">
        <div className="flex items-center justify-between text-emerald-300/70">
          <span className="text-xs">
            پرداخت‌شده در این صفحه
          </span>
          <CreditCard size={18} />
        </div>

        <div className="mt-3 text-2xl font-black tabular-nums">
          {money(summary.paid)}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#151518] p-4">
        <div className="flex items-center justify-between text-white/45">
          <span className="text-xs">نمایش فعلی</span>
          <Filter size={18} />
        </div>

        <div className="mt-3 text-2xl font-black tabular-nums">
          {money(summary.visible)}
        </div>
      </div>
    </section>

    <section className="rounded-2xl border border-white/10 bg-[#151518] p-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="relative">
          <Search
            size={18}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-white/35"
          />

          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="جست‌وجو: شماره سفارش، نام، تلفن یا کد رهگیری"
            className="w-full rounded-xl border border-white/10 bg-black/30 py-3 pr-11 pl-4 text-sm outline-none transition placeholder:text-white/25 focus:border-[#c99a86]/60"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-white/10 bg-[#101013] px-4 py-3 text-sm outline-none focus:border-[#c99a86]/60"
        >
          <option value="">
            همه وضعیت‌های سفارش
          </option>

          {ORDER_STATUSES.map((item) => (
            <option
              key={item.value}
              value={item.value}
            >
              {item.label}
            </option>
          ))}
        </select>

        <select
          value={paymentFilter}
          onChange={(event) => {
            setPaymentFilter(event.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-white/10 bg-[#101013] px-4 py-3 text-sm outline-none focus:border-[#c99a86]/60"
        >
          <option value="">
            همه وضعیت‌های پرداخت
          </option>

          {PAYMENT_STATUSES.map((item) => (
            <option
              key={item.value}
              value={item.value}
            >
              {item.label}
            </option>
          ))}
        </select>
      </div>
    </section>

    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#151518]">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <h2 className="font-bold">
            فهرست سفارش‌ها
          </h2>

          <p className="mt-1 text-xs text-white/35">
            اطلاعات از سامانه سفارش‌ها دریافت می‌شود
          </p>
        </div>

        {loading && (
          <LoaderCircle
            className="animate-spin text-[#c99a86]"
            size={20}
          />
        )}
      </div>

      {loading ? (
        <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-sm text-white/45">
          <LoaderCircle
            className="animate-spin text-[#c99a86]"
            size={30}
          />
          در حال دریافت سفارش‌ها...
        </div>
      ) : orders.length === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center gap-3 px-5 text-center">
          <Package
            size={35}
            className="text-white/20"
          />

          <p className="font-bold text-white/70">
            سفارشی پیدا نشد
          </p>

          <p className="text-xs text-white/35">
            فیلترها را تغییر دهید یا دوباره اطلاعات را به‌روزرسانی کنید.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[950px] text-right text-sm">
              <thead className="bg-black/20 text-xs text-white/40">
                <tr>
                  <th className="px-5 py-4 font-medium">
                    شماره سفارش
                  </th>
                  <th className="px-5 py-4 font-medium">
                    مشتری
                  </th>
                  <th className="px-5 py-4 font-medium">
                    مبلغ کل
                  </th>
                  <th className="px-5 py-4 font-medium">
                    وضعیت سفارش
                  </th>
                  <th className="px-5 py-4 font-medium">
                    پرداخت
                  </th>
                  <th className="px-5 py-4 font-medium">
                    تاریخ ثبت
                  </th>
                  <th className="px-5 py-4 font-medium">
                    جزئیات
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/5">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-4 font-bold text-[#e3b7a5]">
                      {order.order_number}
                    </td>

                    <td className="px-5 py-4">
                      <div className="font-semibold">
                        {order.customer_name}
                      </div>

                      <div
                        className="mt-1 text-xs text-white/40"
                        dir="ltr"
                      >
                        {order.customer_phone}
                      </div>
                    </td>

                    <td className="px-5 py-4 font-bold tabular-nums">
                      {money(order.total_amount)}
                      <span className="mr-1 text-xs font-normal text-white/40">
                        تومان
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-lg border px-2.5 py-1 text-xs ${statusStyle(order.status)}`}
                      >
                        {statusLabel(order.status)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-lg border px-2.5 py-1 text-xs ${paymentStyle(order.payment_status)}`}
                      >
                        {paymentLabel(order.payment_status)}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-xs text-white/50">
                      {dateText(order.created_at)}
                    </td>

                    <td className="px-5 py-4">
                      <button
                        onClick={() => openOrder(order)}
                        className="flex items-center gap-2 rounded-lg border border-[#c99a86]/25 px-3 py-2 text-xs text-[#e4b9a7] hover:bg-[#c99a86]/10"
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

          <div className="divide-y divide-white/5 md:hidden">
            {orders.map((order) => (
              <article
                key={order.id}
                className="space-y-3 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-[#e3b7a5]">
                      {order.order_number}
                    </div>

                    <div className="mt-1 text-xs text-white/40">
                      {dateText(order.created_at)}
                    </div>
                  </div>

                  <span
                    className={`rounded-lg border px-2 py-1 text-[11px] ${statusStyle(order.status)}`}
                  >
                    {statusLabel(order.status)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-semibold">
                      {order.customer_name}
                    </div>

                    <div
                      className="mt-1 text-xs text-white/40"
                      dir="ltr"
                    >
                      {order.customer_phone}
                    </div>
                  </div>

                  <div className="text-left font-bold">
                    {money(order.total_amount)}
                    <span className="mr-1 text-xs text-white/40">
                      تومان
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-lg border px-2 py-1 text-xs ${paymentStyle(order.payment_status)}`}
                  >
                    {paymentLabel(order.payment_status)}
                  </span>

                  <button
                    onClick={() => openOrder(order)}
                    className="flex items-center gap-2 rounded-lg border border-[#c99a86]/25 px-3 py-2 text-xs text-[#e4b9a7]"
                  >
                    <Eye size={15} />
                    جزئیات سفارش
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <div className="flex items-center justify-between border-t border-white/10 px-4 py-4">
        <button
          disabled={!hasPrevious || loading}
          onClick={() =>
            setPage((value) => Math.max(1, value - 1))
          }
          className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs disabled:opacity-30"
        >
          <ChevronRight size={16} />
          صفحه قبل
        </button>

        <span className="text-xs text-white/40">
          صفحه {money(page)} · {money(count)} سفارش
        </span>

        <button
          disabled={!hasNext || loading}
          onClick={() => setPage((value) => value + 1)}
          className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs disabled:opacity-30"
        >
          صفحه بعد
          <ChevronLeft size={16} />
        </button>
      </div>
    </section>
  </div>

  {selected && (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm md:p-7"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closeModal();
        }
      }}
    >
      <section className="my-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-[#121215] shadow-2xl">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#17171a] px-5 py-4">
          <div>
            <div className="text-xs text-[#c99a86]">
              ORDER DETAILS
            </div>

            <h2 className="mt-1 text-lg font-black">
              سفارش {selected.order_number}
            </h2>
          </div>

          <button
            onClick={closeModal}
            className="rounded-xl border border-white/10 p-2 text-white/60 hover:bg-white/5"
            aria-label="بستن جزئیات"
          >
            <X size={20} />
          </button>
        </header>

        <div className="max-h-[calc(100vh-110px)] space-y-5 overflow-y-auto p-4 md:p-6">
          {notice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-200">
              <CheckCircle2 size={18} />
              {notice}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-200">
              <AlertTriangle size={18} />
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <div className="text-xs text-white/40">
                وضعیت سفارش
              </div>

              <div className="mt-2">
                <span
                  className={`rounded-lg border px-2 py-1 text-xs ${statusStyle(selected.status)}`}
                >
                  {statusLabel(selected.status)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <div className="text-xs text-white/40">
                وضعیت پرداخت
              </div>

              <div className="mt-2">
                <span
                  className={`rounded-lg border px-2 py-1 text-xs ${paymentStyle(selected.payment_status)}`}
                >
                  {paymentLabel(selected.payment_status)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <div className="text-xs text-white/40">
                مبلغ نهایی
              </div>

              <div className="mt-2 font-black">
                {money(selected.total_amount)} تومان
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <div className="text-xs text-white/40">
                زمان ثبت
              </div>

              <div className="mt-2 text-sm">
                {dateText(selected.created_at)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/10 p-4">
              <h3 className="mb-4 flex items-center gap-2 font-bold">
                <User
                  size={17}
                  className="text-[#c99a86]"
                />
                اطلاعات مشتری
              </h3>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-white/40">نام</span>
                  <span>{selected.customer_name}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-white/40">تلفن</span>
                  <span dir="ltr">
                    {selected.customer_phone}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-white/40">ایمیل</span>
                  <span className="break-all">
                    {selected.customer_email || "—"}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 p-4">
              <h3 className="mb-4 flex items-center gap-2 font-bold">
                <MapPin
                  size={17}
                  className="text-[#c99a86]"
                />
                نشانی ارسال
              </h3>

              <div className="space-y-2 text-sm text-white/75">
                <p>
                  {selected.province}، {selected.city}
                </p>

                <p className="leading-7">
                  {selected.shipping_address}
                </p>

                <p className="text-xs text-white/40">
                  کد پستی: {selected.postal_code || "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 p-4">
            <h3 className="mb-4 flex items-center gap-2 font-bold">
              <Package
                size={17}
                className="text-[#c99a86]"
              />
              اقلام سفارش
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-right text-sm">
                <thead className="text-xs text-white/40">
                  <tr>
                    <th className="pb-3">محصول</th>
                    <th className="pb-3">شناسه</th>
                    <th className="pb-3">تعداد</th>
                    <th className="pb-3">قیمت واحد</th>
                    <th className="pb-3">جمع</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/5">
                  {(selected.items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 font-semibold">
                        {item.product_name}
                      </td>

                      <td className="py-3 text-xs text-white/40">
                        {item.product_sku || "—"}
                      </td>

                      <td className="py-3">
                        {money(item.quantity)}
                      </td>

                      <td className="py-3">
                        {money(item.unit_price)}
                      </td>

                      <td className="py-3 font-bold">
                        {money(item.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-sm">
              <div className="flex justify-between text-white/55">
                <span>جمع محصولات</span>
                <span>{money(selected.subtotal)} تومان</span>
              </div>

              <div className="flex justify-between text-white/55">
                <span>تخفیف</span>
                <span>
                  {money(selected.discount_amount)} تومان
                </span>
              </div>

              <div className="flex justify-between text-white/55">
                <span>هزینه ارسال</span>
                <span>
                  {money(selected.shipping_amount)} تومان
                </span>
              </div>

              <div className="flex justify-between text-white/55">
                <span>مالیات</span>
                <span>{money(selected.tax_amount)} تومان</span>
              </div>

              <div className="flex justify-between border-t border-white/10 pt-3 text-base font-black">
                <span>مبلغ نهایی</span>
                <span className="text-[#e3b7a5]">
                  {money(selected.total_amount)} تومان
                </span>
              </div>
            </div>
          </div>

          {selected.customer_note && (
            <div className="rounded-2xl border border-white/10 p-4">
              <h3 className="mb-2 flex items-center gap-2 font-bold">
                <FileText
                  size={17}
                  className="text-[#c99a86]"
                />
                توضیحات مشتری
              </h3>

              <p className="whitespace-pre-wrap text-sm leading-7 text-white/65">
                {selected.customer_note}
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-[#c99a86]/20 bg-[#c99a86]/[0.04] p-4">
            <h3 className="mb-4 flex items-center gap-2 font-bold">
              <ClipboardList
                size={17}
                className="text-[#c99a86]"
              />
              تغییر وضعیت سفارش
            </h3>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto]">
              <select
                value={newStatus}
                onChange={(event) =>
                  setNewStatus(event.target.value)
                }
                className="rounded-xl border border-white/10 bg-[#101013] px-3 py-3 text-sm outline-none focus:border-[#c99a86]/60"
              >
                {ORDER_STATUSES.map((item) => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                ))}
              </select>

              <input
                value={statusDescription}
                onChange={(event) =>
                  setStatusDescription(event.target.value)
                }
                maxLength={2000}
                placeholder="توضیحات تغییر وضعیت (اختیاری)"
                className="min-w-0 rounded-xl border border-white/10 bg-[#101013] px-3 py-3 text-sm outline-none placeholder:text-white/25 focus:border-[#c99a86]/60"
              />

              <button
                onClick={changeStatus}
                disabled={
                  saving || newStatus === selected.status
                }
                className="flex items-center justify-center gap-2 rounded-xl bg-[#c99a86] px-4 py-3 text-sm font-black text-[#17110e] disabled:opacity-40"
              >
                {saving ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Save size={17} />
                )}
                ثبت وضعیت
              </button>
            </div>

            <p className="mt-3 text-xs leading-6 text-white/35">
              تغییر وضعیت از سرویس سفارش‌ها انجام می‌شود و در تاریخچه سفارش ثبت خواهد شد.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 p-4">
            <h3 className="mb-4 flex items-center gap-2 font-bold">
              <Truck
                size={17}
                className="text-[#c99a86]"
              />
              کد رهگیری مرسوله
            </h3>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                value={trackingCode}
                onChange={(event) => {
                  setTrackingCode(event.target.value);
                  setTrackingError("");
                }}
                maxLength={100}
                disabled={
                  !["processing", "shipped"].includes(
                    selected.status
                  )
                }
                placeholder="کد رهگیری مرسوله را وارد کنید"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm outline-none placeholder:text-white/25 focus:border-[#c99a86]/60 disabled:opacity-40"
                dir="ltr"
              />

              <button
                onClick={saveTracking}
                disabled={
                  saving ||
                  !["processing", "shipped"].includes(
                    selected.status
                  )
                }
                className="flex items-center justify-center gap-2 rounded-xl border border-[#c99a86]/30 bg-[#c99a86]/10 px-5 py-3 text-sm font-bold text-[#e4b9a7] disabled:opacity-40"
              >
                {saving ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Truck size={17} />
                )}
                ثبت کد رهگیری
              </button>
            </div>

            {trackingError && (
              <p className="mt-3 text-xs text-rose-300">
                {trackingError}
              </p>
            )}

            {selected.tracking_code && (
              <p className="mt-3 text-xs text-emerald-300">
                کد ثبت‌شده:{" "}
                <span dir="ltr">
                  {selected.tracking_code}
                </span>
              </p>
            )}

            <p className="mt-3 text-xs leading-6 text-white/35">
              ثبت کد رهگیری فقط برای سفارش‌های در حال آماده‌سازی یا ارسال‌شده مجاز است. با ثبت کد برای سفارش در حال آماده‌سازی، وضعیت آن نیز به ارسال‌شده تغییر می‌کند.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 p-4">
            <h3 className="mb-4 flex items-center gap-2 font-bold">
              <Clock3
                size={17}
                className="text-[#c99a86]"
              />
              تاریخچه وضعیت سفارش
            </h3>

            {!selected.status_history?.length ? (
              <p className="text-sm text-white/35">
                تاریخچه‌ای برای این سفارش ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-4">
                {selected.status_history.map((entry) => (
                  <div
                    key={entry.id}
                    className="relative border-r border-[#c99a86]/30 pr-4"
                  >
                    <div className="absolute -right-[5px] top-1 h-2.5 w-2.5 rounded-full bg-[#c99a86]" />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold">
                        {statusLabel(entry.new_status)}
                      </span>

                      <span className="text-[11px] text-white/35">
                        {dateText(entry.created_at)}
                      </span>
                    </div>

                    {entry.description && (
                      <p className="mt-2 text-xs leading-6 text-white/55">
                        {entry.description}
                      </p>
                    )}

                    {entry.changed_by_name && (
                      <p className="mt-1 text-[11px] text-white/30">
                        ثبت‌کننده: {entry.changed_by_name}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div className="text-xs text-white/35">
              آخرین به‌روزرسانی:{" "}
              {dateText(selected.updated_at)}
            </div>

            <button
              onClick={async () => {
                setSaving(true);

                try {
                  await updateSelected(selected.id);
                } catch (err: any) {
                  setError(
                    err?.message ||
                      "دریافت جزئیات جدید ناموفق بود."
                  );
                } finally {
                  setSaving(false);
                }
              }}
              disabled={saving}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs text-white/70 hover:bg-white/5 disabled:opacity-40"
            >
              <RefreshCw
                size={15}
                className={
                  saving ? "animate-spin" : ""
                }
              />
              تازه‌سازی جزئیات
            </button>
          </div>
        </div>
      </section>
    </div>
  )}
</main>

);
  }
