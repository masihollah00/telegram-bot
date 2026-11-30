
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Users,
  Search,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  Store,
  UserCheck,
  UserX,
  LoaderCircle,
  Eye,
  X,
  Building2,
  MapPin,
  Phone,
  FileText,
  Filter,
} from "lucide-react";

type Customer = {
  id: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  user_is_active: boolean;
  date_joined: string | null;
  last_login: string | null;
  account_type: "retail" | "wholesale";
  partner_status: string;
  business_name: string;
  province: string;
  city: string;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
};

type PartnerApplication = {
  id: string;
  customer: number | string;
  customer_username: string;
  customer_email: string;
  business_name: string;
  owner_name: string;
  phone: string;
  business_license_number: string;
  province: string;
  city: string;
  business_address: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  review_note: string;
  reviewed_by_username: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

type Tab = "customers" | "applications";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const AUTH_PATH = "/api/store/admin/auth";
const CUSTOMERS_PATH = "/api/admin/store/customers/";
const APPLICATIONS_PATH = "/api/admin/store/partner-applications/";

async function readResponse(response: Response): Promise<any> {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const detail =
      data?.detail ||
      data?.message ||
      data?.error ||
      (data && typeof data === "object"
        ? Object.values(data).flat().join(" ")
        : "");

    throw new Error(
      String(detail || `خطای سرور: ${response.status}`)
    );
  }

  return data;
}

function extractList<T>(data: any): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.results)) return data.data.results;
  return [];
}

function faNumber(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function dateText(value: string | null | undefined) {
  if (!value) return "ثبت نشده";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "نامشخص";

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function statusText(status: string) {
  const values: Record<string, string> = {
    none: "بدون درخواست",
    pending: "در انتظار بررسی",
    approved: "تأیید شده",
    rejected: "رد شده",
    suspended: "تعلیق شده",
  };

  return values[status] || status || "نامشخص";
}

function applicationStatusText(status: string) {
  const values: Record<string, string> = {
    pending: "در انتظار بررسی",
    approved: "تأیید شده",
    rejected: "رد شده",
  };

  return values[status] || status || "نامشخص";
}

function StatusBadge({
  children,
  color = "neutral",
}: {
  children: ReactNode;
  color?: "green" | "red" | "amber" | "neutral";
}) {
  const styles = {
    green: "border-emerald-500/20 bg-emerald-500/10 text-emerald-300",
    red: "border-red-500/20 bg-red-500/10 text-red-300",
    amber: "border-amber-500/20 bg-amber-500/10 text-amber-300",
    neutral: "border-white/10 bg-white/5 text-white/60",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-xs ${styles[color]}`}
    >
      {children}
    </span>
  );
}

export default function AdminCustomersPage() {
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);

  const [tab, setTab] = useState<Tab>("customers");

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [applications, setApplications] = useState<PartnerApplication[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [applicationFilter, setApplicationFilter] = useState("all");

  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);

  const [selectedApplication, setSelectedApplication] =
    useState<PartnerApplication | null>(null);

  const [reviewNote, setReviewNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [changingId, setChangingId] = useState<string | null>(null);

  const getCsrf = useCallback(async () => {
    if (!API_BASE) {
      throw new Error("آدرس API تنظیم نشده است.");
    }

    const response = await fetch(
      `${API_BASE}${AUTH_PATH}/csrf/`,
      {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }
    );

    const data = await readResponse(response);
    const token = data?.csrfToken || data?.csrf_token;

    if (!token) {
      throw new Error("دریافت توکن امنیتی ناموفق بود.");
    }

    return token as string;
  }, []);

  const checkAdmin = useCallback(async () => {
    if (!API_BASE) {
      throw new Error("آدرس API بک‌اند تنظیم نشده است.");
    }

    const response = await fetch(
      `${API_BASE}${AUTH_PATH}/me/`,
      {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }
    );

    const data = await readResponse(response);

    if (!data?.success || !data?.user) {
      throw new Error("نشست مدیریتی معتبر نیست.");
    }

    return true;
  }, []);

  const loadCustomers = useCallback(async () => {
    const response = await fetch(
      `${API_BASE}${CUSTOMERS_PATH}`,
      {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }
    );

    const data = await readResponse(response);
    setCustomers(extractList<Customer>(data));
  }, []);

  const loadApplications = useCallback(async () => {
    const response = await fetch(
      `${API_BASE}${APPLICATIONS_PATH}`,
      {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }
    );

    const data = await readResponse(response);
    setApplications(extractList<PartnerApplication>(data));
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await Promise.all([
        loadCustomers(),
        loadApplications(),
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "دریافت اطلاعات ناموفق بود."
      );
    } finally {
      setLoading(false);
    }
  }, [loadCustomers, loadApplications]);

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        await checkAdmin();

        if (mounted) {
          setAuthorized(true);
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "دسترسی مدیریتی تأیید نشد."
          );
        }
      } finally {
        if (mounted) setChecking(false);
      }
    }

    initialize();

    return () => {
      mounted = false;
    };
  }, [checkAdmin]);

  useEffect(() => {
    if (authorized) loadAll();
  }, [authorized, loadAll]);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return customers.filter((customer) => {
      const matchesSearch =
        !query ||
        (customer.username || "").toLowerCase().includes(query) ||
        (customer.email || "").toLowerCase().includes(query) ||
        (customer.business_name || "").toLowerCase().includes(query) ||
        (customer.city || "").toLowerCase().includes(query) ||
        (customer.province || "").toLowerCase().includes(query);

      const matchesAccount =
        accountFilter === "all" ||
        customer.account_type === accountFilter;

      const matchesActive =
        activeFilter === "all" ||
        (activeFilter === "active" && customer.user_is_active) ||
        (activeFilter === "inactive" && !customer.user_is_active);

      return matchesSearch && matchesAccount && matchesActive;
    });
  }, [customers, search, accountFilter, activeFilter]);

  const filteredApplications = useMemo(() => {
    const query = search.trim().toLowerCase();

    return applications.filter((application) => {
      const matchesSearch =
        !query ||
        (application.business_name || "").toLowerCase().includes(query) ||
        (application.owner_name || "").toLowerCase().includes(query) ||
        (application.phone || "").includes(query) ||
        (application.customer_username || "").toLowerCase().includes(query) ||
        (application.city || "").toLowerCase().includes(query);

      const matchesStatus =
        applicationFilter === "all" ||
        application.status === applicationFilter;

      return matchesSearch && matchesStatus;
    });
  }, [applications, search, applicationFilter]);

  const stats = useMemo(
    () => ({
      total: customers.length,
      active: customers.filter((customer) => customer.user_is_active).length,
      wholesale: customers.filter(
        (customer) => customer.account_type === "wholesale"
      ).length,
      pending: applications.filter(
        (application) => application.status === "pending"
      ).length,
    }),
    [customers, applications]
  );

  async function setCustomerActive(
    customer: Customer,
    active: boolean
  ) {
    const message = active
      ? "حساب این مشتری فعال شود؟"
      : "حساب این مشتری غیرفعال شود؟";

    if (!window.confirm(message)) return;

    setChangingId(customer.id);
    setError("");
    setSuccess("");

    try {
      const csrf = await getCsrf();

      const response = await fetch(
        `${API_BASE}${CUSTOMERS_PATH}${customer.id}/set_active/`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-CSRFToken": csrf,
          },
          body: JSON.stringify({
            is_active: active,
          }),
        }
      );

      await readResponse(response);

      setSuccess(
        active
          ? "حساب مشتری فعال شد."
          : "حساب مشتری غیرفعال شد."
      );

      await loadCustomers();

      setSelectedCustomer((previous) =>
        previous?.id === customer.id
          ? { ...previous, user_is_active: active }
          : previous
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "تغییر وضعیت حساب انجام نشد."
      );
    } finally {
      setChangingId(null);
    }
  }

  async function reviewApplication(
    status: "approved" | "rejected" | "pending"
  ) {
    if (!selectedApplication) return;

    if (status === "rejected" && !reviewNote.trim()) {
      setError("برای رد درخواست، دلیل بررسی را بنویس.");
      return;
    }

    setReviewing(true);
    setError("");
    setSuccess("");

    try {
      const csrf = await getCsrf();

      const response = await fetch(
        `${API_BASE}${APPLICATIONS_PATH}${selectedApplication.id}/review/`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-CSRFToken": csrf,
          },
          body: JSON.stringify({
            status,
            review_note: reviewNote.trim(),
          }),
        }
      );

      await readResponse(response);

      const labels = {
        approved: "تأیید شد",
        rejected: "رد شد",
        pending: "به حالت انتظار بازگشت",
      };

      setSuccess(
        `درخواست همکاری با موفقیت ${labels[status]}.`
      );

      setSelectedApplication(null);
      setReviewNote("");

      await Promise.all([
        loadApplications(),
        loadCustomers(),
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ثبت نتیجه بررسی ناموفق بود."
      );
    } finally {
      setReviewing(false);
    }
  }

  if (checking) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#090909] text-white"
      >
        <div className="text-center">
          <LoaderCircle
            className="mx-auto animate-spin text-[#c99a86]"
            size={38}
          />
          <p className="mt-4 text-sm text-white/50">
            در حال بررسی دسترسی مدیر...
          </p>
        </div>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#090909] px-5 text-white"
      >
        <div className="max-w-md rounded-3xl border border-red-500/20 bg-[#151515] p-8 text-center">
          <ShieldAlert
            className="mx-auto mb-4 text-red-300"
            size={42}
          />
          <h1 className="text-xl font-bold">
            دسترسی مدیریتی مجاز نیست
          </h1>
          <p className="mt-3 text-sm leading-7 text-white/50">
            ابتدا وارد پنل مدیریت شوید و سپس این صفحه را باز کنید.
          </p>
          <a
            href="/admin"
            className="mt-6 inline-block rounded-xl bg-[#c99a86] px-6 py-3 font-bold text-black"
          >
            بازگشت به پنل
          </a>
        </div>
      </main>
    );
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#090909] px-4 py-6 text-white md:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-7">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs tracking-widest text-[#c99a86]">
              <ShieldCheck size={15} />
              JALALI COSMETICS / ADMINISTRATION
            </div>

            <h1 className="text-2xl font-black md:text-3xl">
              مدیریت مشتریان
            </h1>

            <p className="mt-2 text-sm text-white/45">
              مدیریت حساب‌ها و بررسی درخواست‌های همکاری عمده
            </p>
          </div>

          <button
            onClick={loadAll}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
            بروزرسانی اطلاعات
          </button>
        </header>

        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
            <ShieldAlert size={19} className="shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={() => setError("")}>
              <X size={17} />
            </button>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 size={19} />
            <span className="flex-1">{success}</span>
            <button onClick={() => setSuccess("")}>
              <X size={17} />
            </button>
          </div>
        )}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { title: "کل مشتریان", value: stats.total, icon: Users },
            { title: "حساب‌های فعال", value: stats.active, icon: UserCheck },
            { title: "مشتریان عمده", value: stats.wholesale, icon: Store },
            { title: "درخواست‌های منتظر", value: stats.pending, icon: Clock },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-2xl border border-white/10 bg-[#141414] p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/45">
                    {item.title}
                  </span>
                  <Icon size={19} className="text-[#c99a86]" />
                </div>
                <div className="mt-4 text-2xl font-black">
                  {faNumber(item.value)}
                </div>
              </div>
            );
          })}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#121212] p-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                setTab("customers");
                setSearch("");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold ${
                tab === "customers"
                  ? "bg-[#c99a86] text-black"
                  : "text-white/55 hover:bg-white/5"
              }`}
            >
              <Users size={17} />
              مشتریان
            </button>

            <button
              onClick={() => {
                setTab("applications");
                setSearch("");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold ${
                tab === "applications"
                  ? "bg-[#c99a86] text-black"
                  : "text-white/55 hover:bg-white/5"
              }`}
            >
              <Building2 size={17} />
              درخواست‌های همکاری
              {stats.pending > 0 && (
                <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">
                  {faNumber(stats.pending)}
                </span>
              )}
            </button>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={
                  tab === "customers"
                    ? "جست‌وجوی نام کاربری، ایمیل، شهر یا کسب‌وکار..."
                    : "جست‌وجوی نام کسب‌وکار، مالک، تلفن یا شهر..."
                }
                className="w-full rounded-xl border border-white/10 bg-[#141414] py-3.5 pr-11 pl-4 text-sm outline-none focus:border-[#c99a86]/60"
              />
            </div>

            {tab === "customers" ? (
              <>
                <select
                  value={accountFilter}
                  onChange={(event) => setAccountFilter(event.target.value)}
                  className="rounded-xl border border-white/10 bg-[#141414] px-4 py-3 text-sm outline-none"
                >
                  <option value="all">همه نوع حساب‌ها</option>
                  <option value="retail">مشتری عادی</option>
                  <option value="wholesale">مشتری عمده</option>
                </select>

                <select
                  value={activeFilter}
                  onChange={(event) => setActiveFilter(event.target.value)}
                  className="rounded-xl border border-white/10 bg-[#141414] px-4 py-3 text-sm outline-none"
                >
                  <option value="all">همه وضعیت‌ها</option>
                  <option value="active">فعال</option>
                  <option value="inactive">غیرفعال</option>
                </select>
              </>
            ) : (
              <select
                value={applicationFilter}
                onChange={(event) => setApplicationFilter(event.target.value)}
                className="rounded-xl border border-white/10 bg-[#141414] px-4 py-3 text-sm outline-none"
              >
                <option value="all">همه درخواست‌ها</option>
                <option value="pending">در انتظار بررسی</option>
                <option value="approved">تأیید شده</option>
                <option value="rejected">رد شده</option>
              </select>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-white/40">
            <span>
              <Filter className="ml-1 inline" size={13} />
              {tab === "customers"
                ? `${faNumber(filteredCustomers.length)} مشتری`
                : `${faNumber(filteredApplications.length)} درخواست`}
            </span>

            {loading && (
              <span className="flex items-center gap-2">
                <LoaderCircle size={14} className="animate-spin" />
                در حال دریافت...
              </span>
            )}
          </div>

          {tab === "customers" ? (
            <div className="grid gap-3">
              {filteredCustomers.map((customer) => (
                <article
                  key={customer.id}
                  className="rounded-2xl border border-white/10 bg-[#141414] p-4 transition hover:border-[#c99a86]/30 md:p-5"
                >
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#c99a86]/10 text-[#c99a86]">
                        <Users size={22} />
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate font-bold">
                          {customer.username || "بدون نام کاربری"}
                        </h3>
                        <p className="mt-1 truncate text-xs text-white/40">
                          {customer.email || "ایمیل ثبت نشده"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        color={
                          customer.account_type === "wholesale"
                            ? "amber"
                            : "neutral"
                        }
                      >
                        {customer.account_type === "wholesale" ? "عمده" : "عادی"}
                      </StatusBadge>

                      <StatusBadge
                        color={customer.user_is_active ? "green" : "red"}
                      >
                        {customer.user_is_active ? "فعال" : "غیرفعال"}
                      </StatusBadge>

                      <StatusBadge
                        color={customer.is_verified ? "green" : "neutral"}
                      >
                        {customer.is_verified ? "تأیید هویت" : "تأیید نشده"}
                      </StatusBadge>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/5 pt-4 text-xs text-white/45 md:grid-cols-4">
                    <div>
                      <span className="block text-white/25">کسب‌وکار</span>
                      <span className="mt-1 block text-white/70">
                        {customer.business_name || "ثبت نشده"}
                      </span>
                    </div>

                    <div>
                      <span className="block text-white/25">شهر</span>
                      <span className="mt-1 block text-white/70">
                        {[customer.city, customer.province]
                          .filter(Boolean)
                          .join("، ") || "ثبت نشده"}
                      </span>
                    </div>

                    <div>
                      <span className="block text-white/25">وضعیت همکاری</span>
                      <span className="mt-1 block text-white/70">
                        {statusText(customer.partner_status)}
                      </span>
                    </div>

                    <div>
                      <span className="block text-white/25">تاریخ عضویت</span>
                      <span className="mt-1 block text-white/70">
                        {dateText(customer.date_joined)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() => setSelectedCustomer(customer)}
                      className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs hover:bg-white/5"
                    >
                      <Eye size={15} />
                      جزئیات
                    </button>

                    <button
                      disabled={changingId === customer.id}
                      onClick={() =>
                        setCustomerActive(customer, !customer.user_is_active)
                      }
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs disabled:opacity-50 ${
                        customer.user_is_active
                          ? "border border-red-500/20 text-red-300 hover:bg-red-500/10"
                          : "border border-emerald-500/20 text-emerald-300 hover:bg-emerald-500/10"
                      }`}
                    >
                      {changingId === customer.id ? (
                        <LoaderCircle size={15} className="animate-spin" />
                      ) : customer.user_is_active ? (
                        <UserX size={15} />
                      ) : (
                        <UserCheck size={15} />
                      )}

                      {customer.user_is_active ? "غیرفعال‌کردن" : "فعال‌کردن"}
                    </button>
                  </div>
                </article>
              ))}

              {!loading && filteredCustomers.length === 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#141414] py-14 text-center">
                  <Users size={35} className="mx-auto text-white/20" />
                  <p className="mt-4 text-sm text-white/45">
                    مشتری‌ای با این مشخصات پیدا نشد.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              {filteredApplications.map((application) => (
                <article
                  key={application.id}
                  className="rounded-2xl border border-white/10 bg-[#141414] p-4 md:p-5"
                >
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <Building2 size={19} className="text-[#c99a86]" />
                        <h3 className="font-bold">
                          {application.business_name}
                        </h3>
                      </div>

                      <p className="mt-2 text-xs text-white/45">
                        مالک: {application.owner_name}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-3 text-xs text-white/40">
                        <span>
                          <Phone size={13} className="ml-1 inline" />
                          {application.phone}
                        </span>

                        <span>
                          <MapPin size={13} className="ml-1 inline" />
                          {[application.city, application.province]
                            .filter(Boolean)
                            .join("، ") || "ثبت نشده"}
                        </span>
                      </div>
                    </div>

                    <StatusBadge
                      color={
                        application.status === "approved"
                          ? "green"
                          : application.status === "rejected"
                            ? "red"
                            : "amber"
                      }
                    >
                      {applicationStatusText(application.status)}
                    </StatusBadge>
                  </div>

                  <div className="mt-4 border-t border-white/5 pt-4 text-xs text-white/45">
                    <p>
                      حساب کاربری: {application.customer_username || "نامشخص"}
                    </p>
                    <p className="mt-2">
                      تاریخ ثبت: {dateText(application.created_at)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setSelectedApplication(application);
                        setReviewNote(application.review_note || "");
                        setError("");
                      }}
                      className="flex items-center gap-2 rounded-lg border border-[#c99a86]/30 px-4 py-2 text-xs text-[#c99a86] hover:bg-[#c99a86]/10"
                    >
                      <Eye size={15} />
                      مشاهده و بررسی درخواست
                    </button>
                  </div>
                </article>
              ))}

              {!loading && filteredApplications.length === 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#141414] py-14 text-center">
                  <FileText size={35} className="mx-auto text-white/20" />
                  <p className="mt-4 text-sm text-white/45">
                    درخواستی پیدا نشد.
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        {selectedCustomer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4">
            <div className="my-auto w-full max-w-xl rounded-3xl border border-white/10 bg-[#151515] p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">جزئیات مشتری</h2>
                <button
                  onClick={() => setSelectedCustomer(null)}
                  className="rounded-lg p-2 hover:bg-white/10"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="mt-5 space-y-4 text-sm">
                <div className="rounded-xl bg-white/5 p-4">
                  <p className="font-bold">{selectedCustomer.username}</p>
                  <p className="mt-2 text-xs text-white/45">
                    {selectedCustomer.email || "ایمیل ثبت نشده"}
                  </p>
                </div>

                {[
                  ["نام", selectedCustomer.first_name],
                  ["نام خانوادگی", selectedCustomer.last_name],
                  ["نام کسب‌وکار", selectedCustomer.business_name],
                  ["استان", selectedCustomer.province],
                  ["شهر", selectedCustomer.city],
                  [
                    "نوع حساب",
                    selectedCustomer.account_type === "wholesale"
                      ? "عمده"
                      : "عادی",
                  ],
                  ["وضعیت همکاری", statusText(selectedCustomer.partner_status)],
                  [
                    "وضعیت حساب",
                    selectedCustomer.user_is_active ? "فعال" : "غیرفعال",
                  ],
                  [
                    "تأیید هویت",
                    selectedCustomer.is_verified ? "تأیید شده" : "تأیید نشده",
                  ],
                  ["عضویت", dateText(selectedCustomer.date_joined)],
                  ["آخرین ورود", dateText(selectedCustomer.last_login)],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-4 border-b border-white/5 pb-3"
                  >
                    <span className="text-white/40">{label}</span>
                    <span className="text-left">{value || "ثبت نشده"}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => setSelectedCustomer(null)}
                className="mt-6 w-full rounded-xl bg-[#c99a86] py-3 font-bold text-black"
              >
                بستن
              </button>
            </div>
          </div>
        )}

        {selectedApplication && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4">
            <div className="my-auto w-full max-w-2xl rounded-3xl border border-white/10 bg-[#151515] p-5 shadow-2xl md:p-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">
                    بررسی درخواست همکاری
                  </h2>
                  <p className="mt-1 text-xs text-white/40">
                    {selectedApplication.business_name}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedApplication(null)}
                  className="rounded-lg p-2 hover:bg-white/10"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ["نام مالک", selectedApplication.owner_name],
                  ["نام کسب‌وکار", selectedApplication.business_name],
                  ["شماره تماس", selectedApplication.phone],
                  ["ایمیل حساب", selectedApplication.customer_email],
                  ["نام کاربری", selectedApplication.customer_username],
                  [
                    "شماره مجوز",
                    selectedApplication.business_license_number,
                  ],
                  ["استان", selectedApplication.province],
                  ["شهر", selectedApplication.city],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-white/5 p-3">
                    <p className="text-xs text-white/35">{label}</p>
                    <p className="mt-2 break-words text-sm">
                      {value || "ثبت نشده"}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-3 rounded-xl bg-white/5 p-4">
                <p className="text-xs text-white/35">
                  نشانی محل کسب‌وکار
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7">
                  {selectedApplication.business_address || "ثبت نشده"}
                </p>
              </div>

              {selectedApplication.description && (
                <div className="mt-3 rounded-xl bg-white/5 p-4">
                  <p className="text-xs text-white/35">
                    توضیحات متقاضی
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7">
                    {selectedApplication.description}
                  </p>
                </div>
              )}

              <div className="mt-5">
                <label className="mb-2 block text-sm text-white/70">
                  یادداشت مدیر
                </label>
                <textarea
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  rows={3}
                  placeholder="دلیل تصمیم یا توضیحات بررسی را بنویس..."
                  className="w-full resize-y rounded-xl border border-white/10 bg-black/30 p-3 text-sm outline-none focus:border-[#c99a86]/60"
                />
              </div>

              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  disabled={reviewing}
                  onClick={() => reviewApplication("approved")}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600/15 py-3 text-sm text-emerald-300 hover:bg-emerald-600/25 disabled:opacity-50"
                >
                  {reviewing ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                  تأیید همکاری
                </button>

                <button
                  disabled={reviewing}
                  onClick={() => reviewApplication("rejected")}
                  className="flex items-center justify-center gap-2 rounded-xl bg-red-600/15 py-3 text-sm text-red-300 hover:bg-red-600/25 disabled:opacity-50"
                >
                  <XCircle size={16} />
                  رد درخواست
                </button>

                <button
                  disabled={reviewing}
                  onClick={() => reviewApplication("pending")}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/10 py-3 text-sm text-white/60 hover:bg-white/5 disabled:opacity-50"
                >
                  <Clock size={16} />
                  در انتظار بررسی
                </button>
              </div>
            </div>
          </div>
        )}

        <footer className="border-t border-white/5 pt-5 text-center text-xs text-white/25">
          JALALI COSMETICS · CUSTOMER MANAGEMENT
        </footer>
      </div>
    </main>
  );
}
