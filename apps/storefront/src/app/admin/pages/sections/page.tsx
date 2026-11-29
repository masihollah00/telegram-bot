"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Layout, Plus, RefreshCw, Save, Trash2, Search,
  ChevronUp, ChevronDown, Eye, EyeOff, Copy,
  LoaderCircle, AlertTriangle, CheckCircle2, X,
  Layers, FileText, Filter
} from "lucide-react";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const BASE = `${API}/api/store/admin/pages/sections/`;
const ME = `${API}/api/store/admin/auth/me/`;
const CSRF = `${API}/api/store/admin/auth/csrf/`;

type Section = {
  id: number;
  page_key: string;
  section_key: string;
  section_type: string;
  title: string;
  content: Record<string, any>;
  settings: Record<string, any>;
  is_enabled: boolean;
  sort_order: number;
  updated_at?: string;
};

const TYPES = [
  ["hero", "بخش اصلی و معرفی"],
  ["banner", "بنر تبلیغاتی"],
  ["text", "متن و توضیحات"],
  ["image", "تصویر"],
  ["gallery", "گالری تصاویر"],
  ["product_grid", "شبکه محصولات"],
  ["category_grid", "شبکه دسته‌بندی‌ها"],
  ["brand_grid", "شبکه برندها"],
  ["features", "ویژگی‌ها"],
  ["testimonials", "نظرات مشتریان"],
  ["faq", "سؤالات متداول"],
  ["newsletter", "عضویت در خبرنامه"],
  ["promotion", "پیشنهاد ویژه"],
  ["spacer", "فاصله‌گذار"],
  ["custom_content", "محتوای سفارشی"],
];

const EMPTY = (): Section => ({
  id: 0,
  page_key: "home",
  section_key: "new-section",
  section_type: "hero",
  title: "",
  content: {},
  settings: {},
  is_enabled: true,
  sort_order: 0,
});

function cookie(name: string) {
  if (typeof document === "undefined") return "";
  const item = document.cookie
    .split("; ")
    .find((x) => x.startsWith(name + "="));
  return item ? decodeURIComponent(item.split("=").slice(1).join("=")) : "";
}

async function json(response: Response) {
  const body = await response.text();
  let data: any = {};
  try {
    data = body ? JSON.parse(body) : {};
  } catch {
    throw new Error(`پاسخ سرور معتبر نیست (${response.status})`);
  }
  if (!response.ok) {
    throw new Error(
      data.detail || data.message || `خطای HTTP ${response.status}`
    );
  }
  return data;
}

function listOf(data: any): Section[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.results)) return data.results;
  if (Array.isArray(data.data)) return data.data;
  return [];
}

function objectText(value: unknown) {
  return JSON.stringify(value ?? {}, null, 2);
}

function parseObject(value: string, label: string) {
  let result: unknown;
  try {
    result = JSON.parse(value);
  } catch {
    throw new Error(`JSON بخش ${label} معتبر نیست.`);
  }
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error(`${label} باید یک شیء JSON باشد.`);
  }
  return result as Record<string, any>;
}

function Input({
  label,
  value,
  onChange,
  placeholder = "",
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm text-white/60">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-[#C99A86]"
      />
    </label>
  );
}

function Editor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm text-white/65">{label}</span>
      <textarea
        dir="ltr"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={12}
        className="w-full rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-xs leading-6 text-[#E8D8D0] outline-none focus:border-[#C99A86]"
      />
    </label>
  );
}

export default function AdminPageSections() {
  const [items, setItems] = useState<Section[]>([]);
  const [draft, setDraft] = useState<Section | null>(null);
  const [contentText, setContentText] = useState("{}");
  const [settingsText, setSettingsText] = useState("{}");
  const [pageFilter, setPageFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [auth, setAuth] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const pages = useMemo(
    () => [...new Set(items.map((x) => x.page_key))].sort(),
    [items]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => !pageFilter || item.page_key === pageFilter)
      .filter((item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.section_key.toLowerCase().includes(q) ||
        item.section_type.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  }, [items, pageFilter, search]);

  const call = useCallback(async (
    url: string,
    options: RequestInit = {}
  ) => {
    const method = (options.method || "GET").toUpperCase();
    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");

    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      let token = cookie("csrftoken") || cookie("csrf");
      if (!token) {
        await fetch(CSRF, {
          credentials: "include",
          cache: "no-store",
        });
        token = cookie("csrftoken") || cookie("csrf");
      }
      if (token) headers.set("X-CSRFToken", token);
      if (options.body && !(options.body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
      }
    }

    return json(await fetch(url, {
      ...options,
      method,
      headers,
      credentials: "include",
      cache: "no-store",
    }));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = pageFilter
        ? `?page=${encodeURIComponent(pageFilter)}`
        : "";
      const result = await call(BASE + query);
      const rows = listOf(result);
      setItems(rows);

      if (draft && !creating) {
        const fresh = rows.find((x) => x.id === draft.id);
        if (fresh) {
          setDraft(fresh);
          setContentText(objectText(fresh.content));
          setSettingsText(objectText(fresh.settings));
        } else {
          setDraft(null);
        }
      }
    } catch (e: any) {
      setError(e.message || "دریافت بخش‌های صفحات ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [call, pageFilter, draft, creating]);

  useEffect(() => {
    let alive = true;
    async function start() {
      try {
        const result = await call(ME);
        if (!alive) return;
        if (!result.success || !result.user?.isStaff) {
          throw new Error("دسترسی حساب مدیریت تأیید نشد.");
        }
        setAuth(true);
        await load();
      } catch (e: any) {
        if (!alive) return;
        setError(e.message || "ابتدا وارد پنل مدیریت شوید.");
        setLoading(false);
      }
    }
    start();
    return () => {
      alive = false;
    };
  }, [call, load]);

  function choose(item: Section) {
    setDraft({ ...item });
    setContentText(objectText(item.content));
    setSettingsText(objectText(item.settings));
    setCreating(false);
    setError("");
    setNotice("");
  }

  function newSection() {
    const item = EMPTY();
    setDraft(item);
    setContentText("{}");
    setSettingsText("{}");
    setCreating(true);
    setError("");
    setNotice("");
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (!/^[a-zA-Z0-9_-]+$/.test(draft.page_key.trim())) {
        throw new Error("شناسه صفحه فقط می‌تواند شامل حروف انگلیسی، عدد، خط تیره و زیرخط باشد.");
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(draft.section_key.trim())) {
        throw new Error("شناسه بخش معتبر نیست.");
      }

      const payload = {
        page_key: draft.page_key.trim(),
        section_key: draft.section_key.trim(),
        section_type: draft.section_type,
        title: draft.title.trim(),
        content: parseObject(contentText, "محتوا"),
        settings: parseObject(settingsText, "تنظیمات"),
        is_enabled: draft.is_enabled,
        sort_order: Number(draft.sort_order),
      };

      if (!Number.isInteger(payload.sort_order) || payload.sort_order < 0) {
        throw new Error("ترتیب نمایش باید عدد صحیح صفر یا بیشتر باشد.");
      }

      const isNew = creating || !draft.id;
      const result = await call(
        isNew ? BASE : `${BASE}${draft.id}/`,
        {
          method: isNew ? "POST" : "PATCH",
          body: JSON.stringify(payload),
        }
      );

      const saved = result.data || result;
      if (!saved.id) {
        throw new Error("شناسه بخش ذخیره‌شده از سرور دریافت نشد.");
      }

      setDraft(saved);
      setCreating(false);
      setContentText(objectText(saved.content));
      setSettingsText(objectText(saved.settings));
      setNotice("بخش صفحه با موفقیت ذخیره شد.");
      await load();
    } catch (e: any) {
      setError(e.message || "ذخیره اطلاعات انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: Section) {
    if (!window.confirm(`بخش «${item.title || item.section_key}» حذف شود؟`)) {
      return;
    }
    setError("");
    setNotice("");
    try {
      await call(`${BASE}${item.id}/`, { method: "DELETE" });
      if (draft?.id === item.id) setDraft(null);
      setNotice("بخش حذف شد.");
      await load();
    } catch (e: any) {
      setError(e.message || "حذف بخش ناموفق بود.");
    }
  }

  async function toggle(item: Section) {
    setError("");
    try {
      await call(`${BASE}${item.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_enabled: !item.is_enabled }),
      });
      setNotice(
        item.is_enabled
          ? "بخش غیرفعال شد."
          : "بخش فعال شد."
      );
      await load();
    } catch (e: any) {
      setError(e.message || "تغییر وضعیت انجام نشد.");
    }
  }

  async function changeOrder(item: Section, direction: -1 | 1) {
    const group = visible.filter((x) => x.page_key === item.page_key);
    const index = group.findIndex((x) => x.id === item.id);
    const other = group[index + direction];
    if (!other) return;

    setError("");
    try {
      await Promise.all([
        call(`${BASE}${item.id}/`, {
          method: "PATCH",
          body: JSON.stringify({ sort_order: other.sort_order }),
        }),
        call(`${BASE}${other.id}/`, {
          method: "PATCH",
          body: JSON.stringify({ sort_order: item.sort_order }),
        }),
      ]);
      setNotice("ترتیب نمایش به‌روزرسانی شد.");
      await load();
    } catch (e: any) {
      setError(e.message || "تغییر ترتیب ناموفق بود.");
      await load();
    }
  }

  function duplicate(item: Section) {
    const copy = {
      ...item,
      id: 0,
      section_key: `${item.section_key}-copy`,
      title: `${item.title} - کپی`,
      is_enabled: false,
      sort_order: item.sort_order + 1,
    };
    setDraft(copy);
    setContentText(objectText(copy.content));
    setSettingsText(objectText(copy.settings));
    setCreating(true);
    setNotice("نسخه کپی‌شده را بررسی و ذخیره کنید.");
    setError("");
  }

  if (loading && !auth) {
    return (
      <main dir="rtl" className="min-h-screen bg-[#0B0B0D] p-8 text-white">
        <LoaderCircle className="animate-spin text-[#C99A86]" />
        در حال بررسی دسترسی...
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#0B0B0D] p-4 text-white md:p-8">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[#C99A86]">
              <Layout size={21} />
              <span className="text-xs tracking-widest">JALALI PAGE BUILDER</span>
            </div>
            <h1 className="text-2xl font-black md:text-3xl">
              مدیریت صفحات و محتوای سایت
            </h1>
            <p className="mt-2 text-sm text-white/45">
              ساخت و مدیریت بخش‌های قابل ویرایش صفحات فروشگاه
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={load}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              بروزرسانی
            </button>
            <button
              onClick={newSection}
              className="flex items-center gap-2 rounded-xl bg-[#C99A86] px-4 py-3 text-sm font-bold text-black"
            >
              <Plus size={17} />
              بخش جدید
            </button>
          </div>
        </header>

        {error && (
          <div className="flex gap-2 rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm text-red-200">
            <AlertTriangle size={18} />
            {error}
          </div>
        )}

        {notice && (
          <div className="flex gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 size={18} />
            {notice}
          </div>
        )}

        {!auth ? (
          <div className="rounded-2xl border border-white/10 bg-[#151316] p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 text-amber-300" />
            <h2 className="font-bold">دسترسی مدیریت تأیید نشد</h2>
            <p className="mt-2 text-sm text-white/45">
              ابتدا وارد پنل مدیریت شوید.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[390px_minmax(0,1fr)]">
            <aside className="rounded-2xl border border-white/10 bg-[#151316] p-4">
              <div className="mb-4 flex items-center gap-2">
                <Filter size={17} className="text-[#C99A86]" />
                <h2 className="font-bold">فهرست بخش‌ها</h2>
                <span className="mr-auto rounded-lg bg-white/5 px-2 py-1 text-xs">
                  {visible.length}
                </span>
              </div>

              <div className="mb-3 space-y-3">
                <Input
                  label="فیلتر شناسه صفحه"
                  value={pageFilter}
                  onChange={setPageFilter}
                  placeholder="مثلاً home"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setPageFilter("")}
                    className={`rounded-lg px-3 py-2 text-xs ${
                      !pageFilter ? "bg-[#C99A86] text-black" : "bg-white/5 text-white/60"
                    }`}
                  >
                    همه صفحات
                  </button>
                  {pages.map((page) => (
                    <button
                      key={page}
                      onClick={() => setPageFilter(page)}
                      className={`rounded-lg px-3 py-2 text-xs ${
                        pageFilter === page
                          ? "bg-[#C99A86] text-black"
                          : "bg-white/5 text-white/60"
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search size={16} className="absolute right-3 top-3 text-white/30" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="جستجوی بخش..."
                    className="w-full rounded-xl border border-white/10 bg-black/30 py-2.5 pr-9 pl-3 text-sm outline-none focus:border-[#C99A86]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {visible.map((item, index) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 ${
                      draft?.id === item.id
                        ? "border-[#C99A86]/60 bg-[#C99A86]/10"
                        : "border-white/10 bg-black/20"
                    }`}
                  >
                    <button
                      onClick={() => choose(item)}
                      className="w-full text-right"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold">
                          {item.title || item.section_key}
                        </span>
                        {item.is_enabled ? (
                          <Eye size={15} className="shrink-0 text-emerald-300" />
                        ) : (
                          <EyeOff size={15} className="shrink-0 text-white/30" />
                        )}
                      </div>
                      <div className="mt-2 text-[11px] text-white/40">
                        {item.page_key} / {item.section_key}
                      </div>
                      <div className="mt-1 text-[11px] text-[#C99A86]">
                        {TYPES.find((x) => x[0] === item.section_type)?.[1] || item.section_type}
                      </div>
                    </button>

                    <div className="mt-3 flex items-center gap-1 border-t border-white/5 pt-2">
                      <button
                        onClick={() => changeOrder(item, -1)}
                        disabled={index === 0}
                        title="انتقال به بالا"
                        className="rounded-lg p-2 text-white/60 hover:bg-white/5 disabled:opacity-20"
                      >
                        <ChevronUp size={15} />
                      </button>
                      <button
                        onClick={() => changeOrder(item, 1)}
                        disabled={index === visible.length - 1}
                        title="انتقال به پایین"
                        className="rounded-lg p-2 text-white/60 hover:bg-white/5 disabled:opacity-20"
                      >
                        <ChevronDown size={15} />
                      </button>
                      <button
                        onClick={() => toggle(item)}
                        className="rounded-lg p-2 text-white/60 hover:bg-white/5"
                        title="تغییر وضعیت نمایش"
                      >
                        {item.is_enabled ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                      <button
                        onClick={() => duplicate(item)}
                        className="rounded-lg p-2 text-white/60 hover:bg-white/5"
                        title="کپی بخش"
                      >
                        <Copy size={15} />
                      </button>
                      <button
                        onClick={() => remove(item)}
                        className="mr-auto rounded-lg p-2 text-red-300 hover:bg-red-500/10"
                        title="حذف بخش"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}

                {!loading && visible.length === 0 && (
                  <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-white/40">
                    بخشی برای نمایش وجود ندارد.
                  </div>
                )}
              </div>
            </aside>

            <section className="min-w-0 space-y-5">
              {!draft ? (
                <div className="rounded-2xl border border-white/10 bg-[#151316] p-12 text-center">
                  <Layers size={38} className="mx-auto mb-3 text-[#C99A86]" />
                  <h2 className="font-bold">یک بخش انتخاب کنید</h2>
                  <p className="mt-2 text-sm text-white/45">
                    یا یک بخش تازه برای یکی از صفحات بسازید.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl border border-white/10 bg-[#151316] p-5">
                    <div className="mb-4 flex items-center gap-2 text-[#C99A86]">
                      <FileText size={19} />
                      <h2 className="font-bold">
                        {creating ? "ساخت بخش جدید" : "ویرایش بخش صفحه"}
                      </h2>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <Input
                        label="شناسه صفحه"
                        value={draft.page_key}
                        onChange={(v) => setDraft({ ...draft, page_key: v })}
                        placeholder="home"
                      />
                      <Input
                        label="شناسه یکتای بخش"
                        value={draft.section_key}
                        onChange={(v) => setDraft({ ...draft, section_key: v })}
                        placeholder="main-hero"
                      />
                      <Input
                        label="عنوان مدیریتی"
                        value={draft.title}
                        onChange={(v) => setDraft({ ...draft, title: v })}
                        placeholder="عنوان این بخش"
                      />
                      <label className="block space-y-2">
                        <span className="text-sm text-white/60">نوع بخش</span>
                        <select
                          value={draft.section_type}
                          onChange={(e) =>
                            setDraft({ ...draft, section_type: e.target.value })
                          }
                          className="w-full rounded-xl border border-white/10 bg-[#201D20] px-3 py-3 text-sm text-white outline-none focus:border-[#C99A86]"
                        >
                          {TYPES.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      </label>
                      <Input
                        label="ترتیب نمایش"
                        value={draft.sort_order}
                        onChange={(v) =>
                          setDraft({ ...draft, sort_order: Number(v) || 0 })
                        }
                      />
                      <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
                        <input
                          type="checkbox"
                          checked={draft.is_enabled}
                          onChange={(e) =>
                            setDraft({ ...draft, is_enabled: e.target.checked })
                          }
                          className="accent-[#C99A86]"
                        />
                        <span className="text-sm">نمایش این بخش در سایت فعال باشد</span>
                      </label>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        onClick={save}
                        disabled={saving}
                        className="flex items-center gap-2 rounded-xl bg-[#C99A86] px-5 py-3 text-sm font-bold text-black disabled:opacity-50"
                      >
                        {saving ? (
                          <LoaderCircle size={17} className="animate-spin" />
                        ) : (
                          <Save size={17} />
                        )}
                        {saving ? "در حال ذخیره..." : "ذخیره بخش"}
                      </button>
                      <button
                        onClick={() => {
                          setDraft(null);
                          setCreating(false);
                        }}
                        className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-white/60"
                      >
                        <X size={16} />
                        بستن ویرایشگر
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#151316] p-5">
                    <h3 className="mb-4 font-bold text-[#C99A86]">
                      محتوای اصلی بخش
                    </h3>
                    <p className="mb-3 text-xs leading-6 text-white/40">
                      ساختار داده متناسب با نوع بخش را به‌صورت JSON وارد کنید.
                      سرور حجم، عمق و ساختار داده را اعتبارسنجی می‌کند.
                    </p>
                    <Editor
                      label="Content JSON"
                      value={contentText}
                      onChange={setContentText}
                    />
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#151316] p-5">
                    <h3 className="mb-4 font-bold text-[#C99A86]">
                      تنظیمات نمایش
                    </h3>
                    <Editor
                      label="Settings JSON"
                      value={settingsText}
                      onChange={setSettingsText}
                    />
                  </div>

                  <div className="rounded-xl border border-amber-400/20 bg-amber-500/5 p-4 text-xs leading-6 text-white/55">
                    ذخیره این اطلاعات در بک‌اند انجام می‌شود. نمایش خودکار
                    تغییرات در سایت عمومی وابسته به این است که کامپوننت‌های
                    صفحات فروشگاه داده‌های این API را دریافت و رندر کنند.
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
