"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Palette, Plus, RefreshCw, Save, Trash2, Copy,
  CheckCircle2, AlertTriangle, LoaderCircle, Search,
  Power, Eye, Layers, Type, Move, Sparkles, Image,
  Code2, X
} from "lucide-react";

const API = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const THEMES_URL = `${API}/api/store/admin/design/themes/`;
const ME_URL = `${API}/api/store/admin/auth/me/`;
const CSRF_URL = `${API}/api/store/admin/auth/csrf/`;

type Theme = {
  id: number;
  name: string;
  is_active: boolean;
  colors: Record<string, string>;
  typography: Record<string, unknown>;
  layout: Record<string, unknown>;
  motion: Record<string, unknown>;
  assets: Record<string, number | null>;
  custom_css_variables: Record<string, string | number>;
  updated_at?: string;
};

const DEFAULT_COLORS = {
  primary: "#C99A86",
  secondary: "#19191D",
  accent: "#F5F1EE",
  background: "#0B0B0D",
  surface: "#19191D",
  surfaceElevated: "#242429",
  text: "#F5F1EE",
  muted: "#A7A1A0",
  border: "#383236",
  success: "#36B37E",
  warning: "#E8AD55",
  danger: "#E05D63",
};

const EMPTY_THEME = (): Omit<Theme, "id"> => ({
  name: "JALALI SIGNATURE",
  is_active: false,
  colors: { ...DEFAULT_COLORS },
  typography: {
    fontFamily: "Vazirmatn",
    headingWeight: 700,
    bodyWeight: 400,
    baseFontSize: "14px",
    headingScale: 1.25,
    lineHeight: 1.8,
  },
  layout: {
    containerWidth: "1280px",
    sectionGap: "48px",
    cardRadius: "18px",
    buttonRadius: "12px",
    gridColumns: 4,
    compactMode: false,
  },
  motion: {
    enabled: true,
    duration: 250,
    hoverScale: 1.02,
    reducedMotionRespect: true,
  },
  assets: {},
  custom_css_variables: {
    "--jalali-primary": "#C99A86",
    "--jalali-secondary": "#19191D",
    "--jalali-accent": "#F5F1EE",
    "--jalali-background": "#0B0B0D",
    "--jalali-surface": "#19191D",
    "--jalali-text": "#F5F1EE",
    "--jalali-muted": "#A7A1A0",
    "--jalali-border": "#383236",
    "--jalali-radius": "18px",
    "--jalali-container-width": "1280px",
    "--jalali-section-gap": "48px",
  },
});

function readCookie(name: string) {
  if (typeof document === "undefined") return "";
  const item = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.split("=").slice(1).join("=")) : "";
}

async function readJson(response: Response) {
  const text = await response.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(
      `پاسخ سرور JSON معتبر نیست. کد HTTP: ${response.status}`
    );
  }

  if (!response.ok) {
    const detail =
      data.detail ||
      data.message ||
      data.error ||
      (typeof data === "string" ? data : "");
    throw new Error(
      detail || `خطای سرور با کد ${response.status}`
    );
  }
  return data;
}

function extractList(data: any): Theme[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.results)) return data.results;
  if (Array.isArray(data.data)) return data.data;
  return [];
}

function pretty(value: unknown) {
  return JSON.stringify(value ?? {}, null, 2);
}

function parseObject(value: string, label: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(`ساختار JSON بخش «${label}» معتبر نیست.`);
  }
  if (
    parsed === null ||
    Array.isArray(parsed) ||
    typeof parsed !== "object"
  ) {
    throw new Error(`بخش «${label}» باید یک شیء JSON باشد.`);
  }
  return parsed as Record<string, any>;
}

function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#151316] p-5">
      <div className="mb-4 flex items-center gap-2 text-[#C99A86]">
        {icon}
        <h2 className="font-bold text-white">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Field({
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
      <span className="text-sm text-white/65">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white outline-none focus:border-[#C99A86]"
      />
    </label>
  );
}

function JsonEditor({
  label,
  value,
  onChange,
  rows = 9,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm text-white/70">{label}</span>
      <textarea
        dir="ltr"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="w-full rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-xs leading-6 text-[#E8D8D0] outline-none focus:border-[#C99A86]"
      />
    </label>
  );
}

export default function AdminThemesPage() {
  const [themes, setThemes] = useState<Theme[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Theme | null>(null);
  const [jsonFields, setJsonFields] = useState({
    colors: pretty(DEFAULT_COLORS),
    typography: pretty(EMPTY_THEME().typography),
    layout: pretty(EMPTY_THEME().layout),
    motion: pretty(EMPTY_THEME().motion),
    assets: "{}",
    custom_css_variables: pretty(EMPTY_THEME().custom_css_variables),
  });
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  const selected = useMemo(
    () => themes.find((item) => item.id === selectedId) || null,
    [themes, selectedId]
  );

  const filteredThemes = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return themes;
    return themes.filter((theme) =>
      theme.name.toLowerCase().includes(term)
    );
  }, [themes, query]);

  const syncDraft = useCallback((theme: Theme | null) => {
    setDraft(theme ? { ...theme } : null);
    if (!theme) return;

    setJsonFields({
      colors: pretty(theme.colors),
      typography: pretty(theme.typography),
      layout: pretty(theme.layout),
      motion: pretty(theme.motion),
      assets: pretty(theme.assets),
      custom_css_variables: pretty(theme.custom_css_variables),
    });
  }, []);

  const ensureCsrf = useCallback(async () => {
    let token =
      readCookie("csrftoken") ||
      readCookie("csrf");

    if (token) return token;

    await fetch(CSRF_URL, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });

    token =
      readCookie("csrftoken") ||
      readCookie("csrf");

    return token;
  }, []);

  const request = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const method = (options.method || "GET").toUpperCase();
      const headers = new Headers(options.headers || {});
      headers.set("Accept", "application/json");

      if (
        method !== "GET" &&
        method !== "HEAD" &&
        method !== "OPTIONS"
      ) {
        const csrf = await ensureCsrf();
        if (csrf) headers.set("X-CSRFToken", csrf);
        if (options.body && !(options.body instanceof FormData)) {
          headers.set("Content-Type", "application/json");
        }
      }

      const response = await fetch(url, {
        ...options,
        method,
        headers,
        credentials: "include",
        cache: "no-store",
      });

      return readJson(response);
    },
    [ensureCsrf]
  );

  const loadThemes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await request(THEMES_URL);
      const list = extractList(data);
      setThemes(list);

      if (selectedId !== null) {
        const refreshed = list.find((item) => item.id === selectedId);
        if (refreshed) syncDraft(refreshed);
        else {
          setSelectedId(null);
          syncDraft(null);
        }
      } else if (list.length) {
        setSelectedId(list[0].id);
        syncDraft(list[0]);
      }
    } catch (e: any) {
      setError(e.message || "دریافت قالب‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [request, selectedId, syncDraft]);

  useEffect(() => {
    let alive = true;

    async function boot() {
      try {
        const data = await request(ME_URL);
        if (!alive) return;
        if (!data.success || !data.user?.isStaff) {
          throw new Error("دسترسی مدیریت برای این حساب تأیید نشد.");
        }
        setAuthenticated(true);
        await loadThemes();
      } catch (e: any) {
        if (!alive) return;
        setAuthenticated(false);
        setLoading(false);
        setError(e.message || "ابتدا وارد حساب مدیریت شوید.");
      }
    }

    boot();
    return () => {
      alive = false;
    };
  }, [request, loadThemes]);

  function selectTheme(theme: Theme) {
    setSelectedId(theme.id);
    setCreating(false);
    syncDraft(theme);
    setMessage("");
    setError("");
  }

  function startNewTheme() {
    const fresh = EMPTY_THEME();
    setDraft({
      id: 0,
      ...fresh,
    });
    setSelectedId(null);
    setCreating(true);
    setJsonFields({
      colors: pretty(fresh.colors),
      typography: pretty(fresh.typography),
      layout: pretty(fresh.layout),
      motion: pretty(fresh.motion),
      assets: pretty(fresh.assets),
      custom_css_variables: pretty(fresh.custom_css_variables),
    });
    setMessage("");
    setError("");
  }

  function updateJson(
    key: keyof typeof jsonFields,
    value: string
  ) {
    setJsonFields((current) => ({ ...current, [key]: value }));
  }

  async function saveTheme() {
    if (!draft) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        name: draft.name.trim(),
        is_active: draft.is_active,
        colors: parseObject(jsonFields.colors, "رنگ‌ها"),
        typography: parseObject(jsonFields.typography, "تایپوگرافی"),
        layout: parseObject(jsonFields.layout, "چیدمان"),
        motion: parseObject(jsonFields.motion, "حرکت"),
        assets: parseObject(jsonFields.assets, "تصاویر"),
        custom_css_variables: parseObject(
          jsonFields.custom_css_variables,
          "متغیرهای CSS"
        ),
      };

      if (!payload.name) {
        throw new Error("نام قالب را وارد کنید.");
      }

      const isNew = creating || !draft.id;
      const url = isNew
        ? THEMES_URL
        : `${THEMES_URL}${draft.id}/`;

      const result = await request(url, {
        method: isNew ? "POST" : "PATCH",
        body: JSON.stringify(payload),
      });

      const saved = result.data || result;
      if (!saved.id) {
        throw new Error("سرور پاسخ ذخیره‌سازی معتبر برنگرداند.");
      }

      setMessage("قالب با موفقیت در پایگاه داده ذخیره شد.");
      setCreating(false);
      setSelectedId(saved.id);
      await loadThemes();
      syncDraft(saved);
    } catch (e: any) {
      setError(e.message || "ذخیره قالب انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function activateTheme(theme: Theme) {
    if (theme.is_active) return;
    setError("");
    setMessage("");
    try {
      await request(`${THEMES_URL}${theme.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: true }),
      });
      setMessage("قالب انتخاب‌شده فعال شد.");
      await loadThemes();
    } catch (e: any) {
      setError(e.message || "فعال‌سازی قالب ناموفق بود.");
    }
  }

  async function deleteTheme(theme: Theme) {
    if (
      !window.confirm(
        `قالب «${theme.name}» حذف شود؟ این عملیات قابل بازگشت نیست.`
      )
    ) return;

    setError("");
    setMessage("");
    try {
      await request(`${THEMES_URL}${theme.id}/`, {
        method: "DELETE",
      });
      setMessage("قالب حذف شد.");
      if (selectedId === theme.id) {
        setSelectedId(null);
        syncDraft(null);
      }
      await loadThemes();
    } catch (e: any) {
      setError(e.message || "حذف قالب ناموفق بود.");
    }
  }

  function duplicateTheme(theme: Theme) {
    const copy = {
      ...theme,
      id: 0,
      name: `${theme.name} - نسخه جدید`,
      is_active: false,
    };
    setDraft(copy);
    setSelectedId(null);
    setCreating(true);
    setJsonFields({
      colors: pretty(copy.colors),
      typography: pretty(copy.typography),
      layout: pretty(copy.layout),
      motion: pretty(copy.motion),
      assets: pretty(copy.assets),
      custom_css_variables: pretty(copy.custom_css_variables),
    });
    setMessage("نسخه کپی‌شده را بررسی و ذخیره کنید.");
    setError("");
  }

  function applyPalette() {
    if (!draft) return;
    const colors = { ...draft.colors, ...DEFAULT_COLORS };
    const css = {
      ...draft.custom_css_variables,
      "--jalali-primary": colors.primary,
      "--jalali-secondary": colors.secondary,
      "--jalali-accent": colors.accent,
      "--jalali-background": colors.background,
      "--jalali-surface": colors.surface,
      "--jalali-text": colors.text,
      "--jalali-muted": colors.muted,
      "--jalali-border": colors.border,
    };
    setDraft({ ...draft, colors, custom_css_variables: css });
    updateJson("colors", pretty(colors));
    updateJson("custom_css_variables", pretty(css));
  }

  if (!authenticated && loading) {
    return (
      <main dir="rtl" className="min-h-screen bg-[#0B0B0D] p-8 text-white">
        <LoaderCircle className="animate-spin text-[#C99A86]" />
        در حال بررسی دسترسی مدیریت...
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#0B0B0D] p-4 text-white md:p-8">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[#C99A86]">
              <Palette size={22} />
              <span className="text-xs tracking-[0.25em]">JALALI CONTROL CENTER</span>
            </div>
            <h1 className="text-2xl font-black md:text-3xl">
              مدیریت قالب و هویت بصری
            </h1>
            <p className="mt-2 text-sm text-white/50">
              کنترل قالب‌های ذخیره‌شده در پایگاه داده فروشگاه
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadThemes}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              بروزرسانی
            </button>
            <button
              onClick={startNewTheme}
              className="flex items-center gap-2 rounded-xl bg-[#C99A86] px-4 py-3 text-sm font-bold text-black hover:brightness-110"
            >
              <Plus size={17} />
              قالب جدید
            </button>
          </div>
        </header>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm text-red-200">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 size={18} />
            {message}
          </div>
        )}

        {!authenticated ? (
          <section className="rounded-2xl border border-white/10 bg-[#151316] p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 text-amber-300" size={32} />
            <h2 className="font-bold">دسترسی مدیریت تأیید نشد</h2>
            <p className="mt-2 text-sm text-white/50">
              ابتدا از پنل مدیریت وارد شوید و سپس این صفحه را دوباره باز کنید.
            </p>
          </section>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[330px_minmax(0,1fr)]">
            <aside className="h-fit rounded-2xl border border-white/10 bg-[#151316] p-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold">قالب‌های ثبت‌شده</h2>
                <span className="rounded-lg bg-white/5 px-2 py-1 text-xs text-white/60">
                  {themes.length} قالب
                </span>
              </div>

              <div className="relative mb-4">
                <Search
                  size={16}
                  className="absolute right-3 top-3 text-white/30"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="جستجوی قالب..."
                  className="w-full rounded-xl border border-white/10 bg-black/30 py-2.5 pr-9 pl-3 text-sm outline-none focus:border-[#C99A86]"
                />
              </div>

              <div className="space-y-2">
                {filteredThemes.map((theme) => (
                  <div
                    key={theme.id}
                    className={`rounded-xl border p-3 transition ${
                      selectedId === theme.id
                        ? "border-[#C99A86]/60 bg-[#C99A86]/10"
                        : "border-white/10 bg-black/20"
                    }`}
                  >
                    <button
                      onClick={() => selectTheme(theme)}
                      className="w-full text-right"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold">
                          {theme.name}
                        </span>
                        {theme.is_active && (
                          <span className="shrink-0 rounded-md bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-300">
                            فعال
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex gap-1.5">
                        {Object.values(theme.colors || {})
                          .slice(0, 6)
                          .map((color, index) => (
                            <span
                              key={index}
                              className="h-5 w-5 rounded-full border border-white/20"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                      </div>
                    </button>

                    <div className="mt-3 flex gap-2 border-t border-white/5 pt-2">
                      {!theme.is_active && (
                        <button
                          onClick={() => activateTheme(theme)}
                          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/10"
                        >
                          <Power size={13} />
                          فعال‌سازی
                        </button>
                      )}
                      <button
                        onClick={() => duplicateTheme(theme)}
                        className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-white/60 hover:bg-white/5"
                      >
                        <Copy size={13} />
                        کپی
                      </button>
                      <button
                        onClick={() => deleteTheme(theme)}
                        className="mr-auto flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-red-300 hover:bg-red-500/10"
                      >
                        <Trash2 size={13} />
                        حذف
                      </button>
                    </div>
                  </div>
                ))}

                {!loading && filteredThemes.length === 0 && (
                  <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-white/40">
                    قالبی پیدا نشد.
                  </div>
                )}
              </div>
            </aside>

            <div className="min-w-0 space-y-5">
              {!draft ? (
                <section className="rounded-2xl border border-white/10 bg-[#151316] p-10 text-center">
                  <Layers size={36} className="mx-auto mb-3 text-[#C99A86]" />
                  <h2 className="font-bold">یک قالب انتخاب کنید</h2>
                  <p className="mt-2 text-sm text-white/45">
                    یا برای شروع، قالب جدید بسازید.
                  </p>
                </section>
              ) : (
                <>
                  <section className="rounded-2xl border border-white/10 bg-[#151316] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex-1">
                        <Field
                          label="نام قالب"
                          value={draft.name}
                          onChange={(name) =>
                            setDraft({ ...draft, name })
                          }
                          placeholder="نام قالب"
                        />
                      </div>
                      <label className="mt-6 flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={draft.is_active}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              is_active: e.target.checked,
                            })
                          }
                          className="accent-[#C99A86]"
                        />
                        فعال بودن پس از ذخیره
                      </label>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        onClick={saveTheme}
                        disabled={saving}
                        className="flex items-center gap-2 rounded-xl bg-[#C99A86] px-5 py-3 text-sm font-bold text-black disabled:opacity-50"
                      >
                        {saving ? (
                          <LoaderCircle size={17} className="animate-spin" />
                        ) : (
                          <Save size={17} />
                        )}
                        {saving ? "در حال ذخیره..." : "ذخیره در پایگاه داده"}
                      </button>

                      {selected && (
                        <button
                          onClick={() => window.open("/", "_blank")}
                          className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-white/70 hover:bg-white/5"
                        >
                          <Eye size={16} />
                          مشاهده سایت
                        </button>
                      )}

                      <button
                        onClick={() => {
                          syncDraft(null);
                          setSelectedId(null);
                          setCreating(false);
                        }}
                        className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-white/60 hover:bg-white/5"
                      >
                        <X size={16} />
                        بستن ویرایشگر
                      </button>
                    </div>
                  </section>

                  <Panel title="پالت رنگ" icon={<Palette size={19} />}>
                    <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                      {Object.entries(draft.colors || {}).map(([key, color]) => (
                        <label key={key} className="rounded-xl border border-white/10 bg-black/20 p-3">
                          <span className="mb-2 block text-xs text-white/60">
                            {key}
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={
                                /^#[0-9a-fA-F]{6}$/.test(String(color))
                                  ? String(color)
                                  : "#C99A86"
                              }
                              onChange={(e) => {
                                const colors = {
                                  ...draft.colors,
                                  [key]: e.target.value,
                                };
                                setDraft({ ...draft, colors });
                                updateJson("colors", pretty(colors));
                              }}
                              className="h-9 w-10 cursor-pointer rounded border-0 bg-transparent"
                            />
                            <span dir="ltr" className="text-xs text-white/70">
                              {String(color)}
                            </span>
                          </div>
                        </label>
                      ))}
                    </div>
                    <button
                      onClick={applyPalette}
                      className="rounded-lg border border-[#C99A86]/30 px-3 py-2 text-xs text-[#C99A86] hover:bg-[#C99A86]/10"
                    >
                      همگام‌سازی رنگ‌ها با متغیرهای CSS
                    </button>
                    <div className="mt-4">
                      <JsonEditor
                        label="ویرایش کامل پالت رنگ (JSON)"
                        value={jsonFields.colors}
                        onChange={(v) => updateJson("colors", v)}
                        rows={10}
                      />
                    </div>
                  </Panel>

                  <Panel title="تایپوگرافی" icon={<Type size={19} />}>
                    <JsonEditor
                      label="تنظیمات فونت، وزن نوشته و اندازه‌ها"
                      value={jsonFields.typography}
                      onChange={(v) => updateJson("typography", v)}
                    />
                  </Panel>

                  <Panel title="چیدمان و فاصله‌ها" icon={<Move size={19} />}>
                    <JsonEditor
                      label="عرض محتوا، فاصله بخش‌ها، شعاع کارت‌ها و شبکه محصولات"
                      value={jsonFields.layout}
                      onChange={(v) => updateJson("layout", v)}
                    />
                  </Panel>

                  <Panel title="حرکت و انیمیشن" icon={<Sparkles size={19} />}>
                    <JsonEditor
                      label="فعال‌سازی حرکت‌ها و تنظیمات انیمیشن"
                      value={jsonFields.motion}
                      onChange={(v) => updateJson("motion", v)}
                    />
                  </Panel>

                  <Panel title="اتصال تصاویر قالب" icon={<Image size={19} />}>
                    <p className="mb-3 text-xs leading-6 text-white/45">
                      شناسه دارایی‌های رسانه‌ای ثبت‌شده را در این بخش وارد کنید.
                      سرور فقط شناسه‌های معتبر و فعال را می‌پذیرد.
                    </p>
                    <JsonEditor
                      label="شناسه تصاویر و جایگاه‌ها"
                      value={jsonFields.assets}
                      onChange={(v) => updateJson("assets", v)}
                    />
                  </Panel>

                  <Panel title="متغیرهای CSS مجاز" icon={<Code2 size={19} />}>
                    <p className="mb-3 text-xs leading-6 text-white/45">
                      فقط متغیرهای تعریف‌شده و مجاز سمت سرور پذیرفته می‌شوند.
                      کد CSS یا JavaScript دلخواه در این قسمت اجرا نمی‌شود.
                    </p>
                    <JsonEditor
                      label="CSS Variables"
                      value={jsonFields.custom_css_variables}
                      onChange={(v) =>
                        updateJson("custom_css_variables", v)
                      }
                    />
                  </Panel>

                  <div className="rounded-2xl border border-[#C99A86]/20 bg-[#C99A86]/5 p-4 text-xs leading-6 text-white/55">
                    <div className="mb-1 flex items-center gap-2 font-bold text-[#C99A86]">
                      <AlertTriangle size={15} />
                      نکته مهم انتشار قالب
                    </div>
                    ذخیره و فعال‌سازی قالب در پایگاه داده انجام می‌شود؛
                    برای نمایش واقعی تمام تغییرات در صفحات سایت، بخش رابط
                    کاربری فروشگاه نیز باید مقادیر قالب فعال را از API
                    دریافت و در طراحی خود اعمال کند.
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
