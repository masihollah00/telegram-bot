"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Placement = "header" | "footer" | "mobile" | "social";

type NavigationLink = {
  id: number;
  label: string;
  url: string;
  placement: Placement;
  icon: string;
  open_in_new_tab: boolean;
  is_enabled: boolean;
  sort_order: number;
  updated_at?: string;
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const API = `${API_BASE}/api/store/admin/navigation/`;

const PLACEMENTS: { value: Placement; label: string }[] = [
  { value: "header", label: "منوی اصلی سایت" },
  { value: "footer", label: "پاورقی سایت" },
  { value: "mobile", label: "منوی موبایل" },
  { value: "social", label: "شبکه‌های اجتماعی" },
];

const EMPTY_FORM = {
  label: "",
  url: "",
  placement: "header" as Placement,
  icon: "",
  open_in_new_tab: false,
  is_enabled: true,
  sort_order: 0,
};

function readCookie(name: string) {
  if (typeof document === "undefined") return "";

  const item = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`));

  return item ? decodeURIComponent(item.split("=").slice(1).join("=")) : "";
}

function getError(data: any) {
  if (typeof data === "string") return data;

  if (data?.detail) return data.detail;
  if (data?.message) return data.message;

  if (data && typeof data === "object") {
    return Object.entries(data)
      .map(([key, value]) => {
        const message = Array.isArray(value)
          ? value.join("، ")
          : typeof value === "string"
            ? value
            : JSON.stringify(value);

        return `${key}: ${message}`;
      })
      .join(" | ");
  }

  return "خطای نامشخص در ارتباط با سرور";
}

async function parseResponse(response: Response) {
  const text = await response.text();

  let data: any = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { detail: text || "پاسخ نامعتبر سرور" };
  }

  if (!response.ok) {
    throw new Error(getError(data) || `HTTP ${response.status}`);
  }

  return data;
}

export default function NavigationAdminPage() {
  const [items, setItems] = useState<NavigationLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [search, setSearch] = useState("");
  const [placementFilter, setPlacementFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState<NavigationLink | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const request = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const headers = new Headers(options.headers || {});

      headers.set("Accept", "application/json");

      if (
        options.body &&
        !(options.body instanceof FormData) &&
        !headers.has("Content-Type")
      ) {
        headers.set("Content-Type", "application/json");
      }

      const method = (options.method || "GET").toUpperCase();

      if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
        const csrf = readCookie("csrftoken");
        if (csrf) headers.set("X-CSRFToken", csrf);
      }

      const response = await fetch(url, {
        ...options,
        headers,
        credentials: "include",
        cache: "no-store",
      });

      return parseResponse(response);
    },
    []
  );

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await request(API);
      const rows = Array.isArray(data)
        ? data
        : Array.isArray(data.results)
          ? data.results
          : Array.isArray(data.data)
            ? data.data
            : [];

      setItems(rows);
    } catch (e: any) {
      setError(e.message || "دریافت منوها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  const initialize = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await request(`${API_BASE}/api/store/admin/auth/csrf/`);
      const auth = await request(
        `${API_BASE}/api/store/admin/auth/me/`
      );

      if (!auth?.success || !auth?.user) {
        throw new Error("نشست مدیریت معتبر نیست. دوباره وارد پنل شوید.");
      }

      setAuthenticated(true);
      await loadItems();
    } catch (e: any) {
      setAuthenticated(false);
      setError(e.message || "احراز هویت مدیر انجام نشد.");
      setLoading(false);
    }
  }, [request, loadItems]);

  useEffect(() => {
    initialize();
  }, [initialize]);

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        const query = search.trim().toLowerCase();

        const matchesSearch =
          !query ||
          item.label?.toLowerCase().includes(query) ||
          item.url?.toLowerCase().includes(query) ||
          item.icon?.toLowerCase().includes(query);

        const matchesPlacement =
          placementFilter === "all" ||
          item.placement === placementFilter;

        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "active" && item.is_enabled) ||
          (statusFilter === "inactive" && !item.is_enabled);

        return matchesSearch && matchesPlacement && matchesStatus;
      })
      .sort((a, b) => {
        if (a.placement !== b.placement) {
          return a.placement.localeCompare(b.placement);
        }

        return a.sort_order - b.sort_order || a.id - b.id;
      });
  }, [items, search, placementFilter, statusFilter]);

  const stats = useMemo(
    () => ({
      total: items.length,
      active: items.filter((item) => item.is_enabled).length,
      inactive: items.filter((item) => !item.is_enabled).length,
      header: items.filter((item) => item.placement === "header").length,
      footer: items.filter((item) => item.placement === "footer").length,
      mobile: items.filter((item) => item.placement === "mobile").length,
      social: items.filter((item) => item.placement === "social").length,
    }),
    [items]
  );

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setShowForm(true);
    setMessage("");
    setError("");
  }

  function openEdit(item: NavigationLink) {
    setEditing(item);

    setForm({
      label: item.label || "",
      url: item.url || "",
      placement: item.placement || "header",
      icon: item.icon || "",
      open_in_new_tab: !!item.open_in_new_tab,
      is_enabled: !!item.is_enabled,
      sort_order: Number(item.sort_order || 0),
    });

    setShowForm(true);
    setMessage("");
    setError("");
  }

  async function saveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.label.trim() || !form.url.trim()) {
      setError("عنوان و آدرس لینک الزامی هستند.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        label: form.label.trim(),
        url: form.url.trim(),
        icon: form.icon.trim(),
        sort_order: Math.max(0, Number(form.sort_order) || 0),
      };

      const url = editing ? `${API}${editing.id}/` : API;

      await request(url, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });

      setShowForm(false);
      setEditing(null);
      setForm({ ...EMPTY_FORM });
      setMessage(editing ? "لینک با موفقیت ویرایش شد." : "لینک جدید ثبت شد.");

      await loadItems();
    } catch (e: any) {
      setError(e.message || "ذخیره لینک ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleItem(item: NavigationLink) {
    setError("");
    setMessage("");

    try {
      await request(`${API}${item.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_enabled: !item.is_enabled }),
      });

      setMessage(
        item.is_enabled
          ? "لینک غیرفعال شد."
          : "لینک فعال شد."
      );

      await loadItems();
    } catch (e: any) {
      setError(e.message || "تغییر وضعیت انجام نشد.");
    }
  }

  async function deleteItem(item: NavigationLink) {
    const confirmed = window.confirm(
      `لینک «${item.label}» حذف شود؟ این عملیات قابل بازگشت نیست.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      await request(`${API}${item.id}/`, {
        method: "DELETE",
      });

      setMessage("لینک حذف شد.");
      await loadItems();
    } catch (e: any) {
      setError(e.message || "حذف لینک ناموفق بود.");
    }
  }

  async function duplicateItem(item: NavigationLink) {
    setError("");
    setMessage("");

    try {
      const payload = {
        label: `${item.label} - کپی`,
        url: item.url,
        placement: item.placement,
        icon: item.icon || "",
        open_in_new_tab: item.open_in_new_tab,
        is_enabled: false,
        sort_order: item.sort_order + 1,
      };

      await request(API, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setMessage("نسخه غیرفعال لینک ساخته شد.");
      await loadItems();
    } catch (e: any) {
      setError(e.message || "کپی لینک ناموفق بود.");
    }
  }

  async function changeOrder(item: NavigationLink, direction: -1 | 1) {
    const group = items
      .filter((x) => x.placement === item.placement)
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

    const index = group.findIndex((x) => x.id === item.id);
    const target = group[index + direction];

    if (!target) return;

    setError("");
    setMessage("");

    try {
      await request(`${API}${item.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          sort_order: target.sort_order,
        }),
      });

      await request(`${API}${target.id}/`, {
        method: "PATCH",
        body: JSON.stringify({
          sort_order: item.sort_order,
        }),
      });

      setMessage("ترتیب لینک‌ها تغییر کرد.");
      await loadItems();
    } catch (e: any) {
      setError(e.message || "تغییر ترتیب انجام نشد.");
      await loadItems();
    }
  }

  function placementName(value: string) {
    return PLACEMENTS.find((p) => p.value === value)?.label || value;
  }

  const panelStyle: React.CSSProperties = {
    background: "#151419",
    border: "1px solid #30262b",
    borderRadius: 18,
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    background: "#0c0b0e",
    color: "#f5f1ee",
    border: "1px solid #393039",
    borderRadius: 11,
    padding: "12px 13px",
    outline: "none",
    fontSize: 14,
  };

  if (loading && !authenticated) {
    return (
      <main dir="rtl" style={pageStyle}>
        <div style={{ ...panelStyle, padding: 35, textAlign: "center" }}>
          در حال بررسی نشست مدیریت و دریافت اطلاعات...
        </div>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main dir="rtl" style={pageStyle}>
        <section style={{ ...panelStyle, padding: 25, maxWidth: 650, margin: "40px auto" }}>
          <h1 style={headingStyle}>مدیریت منوهای سایت</h1>
          <p style={{ color: "#c9bfc5", lineHeight: 2 }}>
            برای استفاده از این بخش باید با حساب مدیر وارد پنل شوید.
          </p>
          {error && <Notice type="error">{error}</Notice>}
          <a href="/admin/login" style={primaryButton}>
            ورود به پنل مدیریت
          </a>
        </section>
      </main>
    );
  }

  return (
    <main dir="rtl" style={pageStyle}>
      <div style={{ maxWidth: 1450, margin: "0 auto" }}>
        <header style={{ marginBottom: 25 }}>
          <div style={{ color: "#c99a86", fontSize: 12, letterSpacing: 2 }}>
            JALALI COSMETICS · GLOBAL ADMINISTRATION
          </div>

          <h1 style={headingStyle}>مدیریت منوها و لینک‌های سایت</h1>

          <p style={{ color: "#b9afb5", lineHeight: 2, margin: 0 }}>
            کنترل لینک‌های هدر، فوتر، موبایل و شبکه‌های اجتماعی از طریق پایگاه داده.
          </p>
        </header>

        {message && <Notice type="success">{message}</Notice>}
        {error && <Notice type="error">{error}</Notice>}

        <section style={statsGrid}>
          <Stat title="تمام لینک‌ها" value={stats.total} />
          <Stat title="لینک‌های فعال" value={stats.active} />
          <Stat title="لینک‌های غیرفعال" value={stats.inactive} />
          <Stat title="منوی اصلی" value={stats.header} />
          <Stat title="پاورقی" value={stats.footer} />
          <Stat title="منوی موبایل" value={stats.mobile} />
          <Stat title="شبکه‌های اجتماعی" value={stats.social} />
        </section>

        <section style={{ ...panelStyle, padding: 18, marginBottom: 20 }}>
          <div style={toolbarStyle}>
            <input
              style={{ ...inputStyle, flex: "1 1 230px" }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس عنوان، آدرس یا آیکون..."
            />

            <select
              style={{ ...inputStyle, flex: "1 1 170px" }}
              value={placementFilter}
              onChange={(e) => setPlacementFilter(e.target.value)}
            >
              <option value="all">تمام جایگاه‌ها</option>
              {PLACEMENTS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>

            <select
              style={{ ...inputStyle, flex: "1 1 150px" }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">تمام وضعیت‌ها</option>
              <option value="active">فقط فعال</option>
              <option value="inactive">فقط غیرفعال</option>
            </select>

            <button style={primaryButton} onClick={openCreate}>
              + افزودن لینک جدید
            </button>

            <button style={secondaryButton} onClick={loadItems}>
              ↻ بروزرسانی
            </button>
          </div>
        </section>

        {showForm && (
          <section style={{ ...panelStyle, padding: 22, marginBottom: 22 }}>
            <div style={rowBetween}>
              <h2 style={subHeading}>
                {editing ? "ویرایش لینک" : "ثبت لینک جدید"}
              </h2>
              <button
                style={secondaryButton}
                onClick={() => setShowForm(false)}
                type="button"
              >
                بستن
              </button>
            </div>

            <form onSubmit={saveItem}>
              <div style={formGrid}>
                <Field label="عنوان لینک">
                  <input
                    style={inputStyle}
                    value={form.label}
                    onChange={(e) => setForm({ ...form, label: e.target.value })}
                    maxLength={120}
                    required
                    placeholder="مثلاً محصولات"
                  />
                </Field>

                <Field label="آدرس یا مسیر">
                  <input
                    style={inputStyle}
                    value={form.url}
                    onChange={(e) => setForm({ ...form, url: e.target.value })}
                    maxLength={500}
                    required
                    placeholder="/products یا https://example.com"
                    dir="ltr"
                  />
                </Field>

                <Field label="محل نمایش">
                  <select
                    style={inputStyle}
                    value={form.placement}
                    onChange={(e) => setForm({
                      ...form,
                      placement: e.target.value as Placement,
                    })}
                  >
                    {PLACEMENTS.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </Field>

                <Field label="شناسه آیکون (اختیاری)">
                  <input
                    style={inputStyle}
                    value={form.icon}
                    onChange={(e) => setForm({ ...form, icon: e.target.value })}
                    maxLength={80}
                    placeholder="مثلاً shopping-bag"
                    dir="ltr"
                  />
                </Field>

                <Field label="ترتیب نمایش">
                  <input
                    style={inputStyle}
                    type="number"
                    min="0"
                    value={form.sort_order}
                    onChange={(e) => setForm({
                      ...form,
                      sort_order: Math.max(0, Number(e.target.value)),
                    })}
                  />
                </Field>
              </div>

              <div style={{ display: "flex", gap: 22, flexWrap: "wrap", margin: "18px 0" }}>
                <label style={checkLabel}>
                  <input
                    type="checkbox"
                    checked={form.is_enabled}
                    onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })}
                  />
                  لینک فعال باشد
                </label>

                <label style={checkLabel}>
                  <input
                    type="checkbox"
                    checked={form.open_in_new_tab}
                    onChange={(e) => setForm({ ...form, open_in_new_tab: e.target.checked })}
                  />
                  باز شدن در زبانه جدید
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                style={{ ...primaryButton, opacity: saving ? 0.6 : 1 }}
              >
                {saving ? "در حال ذخیره..." : editing ? "ذخیره تغییرات" : "ثبت لینک"}
              </button>
            </form>
          </section>
        )}

        <section style={{ ...panelStyle, padding: 18 }}>
          <div style={rowBetween}>
            <h2 style={subHeading}>فهرست لینک‌های ثبت‌شده</h2>
            <span style={{ color: "#bcaeb6", fontSize: 13 }}>
              {filteredItems.length} مورد
            </span>
          </div>

          {loading ? (
            <p style={{ color: "#c9bfc5", padding: 20 }}>در حال دریافت اطلاعات...</p>
          ) : filteredItems.length === 0 ? (
            <div style={{ textAlign: "center", padding: 35, color: "#b9afb5" }}>
              لینکی با این مشخصات پیدا نشد.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th>عنوان</th>
                    <th>آدرس</th>
                    <th>جایگاه</th>
                    <th>ترتیب</th>
                    <th>وضعیت</th>
                    <th>عملیات</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.label}</strong>
                        {item.icon && (
                          <div style={{ color: "#a99ba3", fontSize: 11, marginTop: 5 }}>
                            {item.icon}
                          </div>
                        )}
                      </td>

                      <td>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: "#d8aa96", direction: "ltr", display: "inline-block", maxWidth: 230, overflowWrap: "anywhere" }}
                        >
                          {item.url}
                        </a>
                      </td>

                      <td>{placementName(item.placement)}</td>
                      <td>{item.sort_order}</td>

                      <td>
                        <span style={{
                          ...statusPill,
                          color: item.is_enabled ? "#8dd9b0" : "#e4a0a0",
                          borderColor: item.is_enabled ? "#32664b" : "#754444",
                        }}>
                          {item.is_enabled ? "فعال" : "غیرفعال"}
                        </span>
                      </td>

                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button style={smallButton} onClick={() => openEdit(item)}>
                            ویرایش
                          </button>
                          <button style={smallButton} onClick={() => toggleItem(item)}>
                            {item.is_enabled ? "غیرفعال‌سازی" : "فعال‌سازی"}
                          </button>
                          <button style={smallButton} onClick={() => duplicateItem(item)}>
                            کپی
                          </button>
                          <button
                            style={smallButton}
                            onClick={() => changeOrder(item, -1)}
                            title="انتقال به بالا"
                          >
                            ↑
                          </button>
                          <button
                            style={smallButton}
                            onClick={() => changeOrder(item, 1)}
                            title="انتقال به پایین"
                          >
                            ↓
                          </button>
                          <button
                            style={{ ...smallButton, color: "#ffaaaa", borderColor: "#754444" }}
                            onClick={() => deleteItem(item)}
                          >
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer style={{ color: "#897d84", fontSize: 12, lineHeight: 2, marginTop: 20 }}>
          اطلاعات این صفحه از API مدیریت منوها دریافت و در بک‌اند ذخیره می‌شوند.
          نمایش تغییرات در سایت عمومی به اتصال منوهای قالب فروشگاه به API عمومی
          مسیر /api/store/navigation/ وابسته است.
        </footer>
      </div>
    </main>
  );
}

function Notice({
  type,
  children,
}: {
  type: "success" | "error";
  children: React.ReactNode;
}) {
  return (
    <div style={{
      padding: "12px 15px",
      borderRadius: 11,
      marginBottom: 15,
      background: type === "success" ? "#14251c" : "#2b1719",
      color: type === "success" ? "#a7e4bd" : "#ffb5b5",
      border: `1px solid ${type === "success" ? "#315c42" : "#754044"}`,
      lineHeight: 1.8,
    }}>
      {children}
    </div>
  );
}

function Stat({ title, value }: { title: string; value: number }) {
  return (
    <div style={{
      background: "#151419",
      border: "1px solid #30262b",
      borderRadius: 15,
      padding: 17,
    }}>
      <div style={{ color: "#b7aab1", fontSize: 12 }}>{title}</div>
      <div style={{ color: "#d9ad99", fontSize: 27, fontWeight: 800, marginTop: 7 }}>
        {value}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label style={{ display: "grid", gap: 8, color: "#d8cbd1", fontSize: 13 }}>
      {label}
      {children}
    </label>
  );
}

const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  background: "#0b0b0d",
  color: "#f5f1ee",
  padding: "28px 18px 60px",
  fontFamily: "inherit",
};

const headingStyle: React.CSSProperties = {
  color: "#f5e8e1",
  fontSize: 27,
  fontWeight: 850,
  margin: "12px 0",
};

const subHeading: React.CSSProperties = {
  color: "#f1ded5",
  fontSize: 18,
  margin: 0,
};

const statsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(135px,1fr))",
  gap: 12,
  marginBottom: 20,
};

const toolbarStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  flexWrap: "wrap",
};

const formGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
  gap: 15,
  marginTop: 18,
};

const rowBetween: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  marginBottom: 18,
};

const primaryButton: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#c99a86",
  color: "#171114",
  border: 0,
  borderRadius: 10,
  padding: "12px 17px",
  fontWeight: 800,
  cursor: "pointer",
  textDecoration: "none",
  fontSize: 13,
};

const secondaryButton: React.CSSProperties = {
  background: "#242027",
  color: "#eadbd4",
  border: "1px solid #453640",
  borderRadius: 10,
  padding: "11px 14px",
  cursor: "pointer",
  fontSize: 13,
};

const smallButton: React.CSSProperties = {
  background: "#211d23",
  color: "#e5c8ba",
  border: "1px solid #493943",
  borderRadius: 8,
  padding: "7px 9px",
  cursor: "pointer",
  fontSize: 11,
  whiteSpace: "nowrap",
};

const checkLabel: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  color: "#d6c9cf",
  fontSize: 13,
};

const statusPill: React.CSSProperties = {
  display: "inline-block",
  border: "1px solid",
  borderRadius: 30,
  padding: "5px 10px",
  fontSize: 11,
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 850,
  borderCollapse: "collapse",
  textAlign: "right",
  fontSize: 13,
};
