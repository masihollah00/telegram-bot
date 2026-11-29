"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type AssetType = "image" | "banner" | "logo" | "icon" | "document";

type Asset = {
  id: number;
  title: string;
  asset_type: AssetType;
  file: string | null;
  file_url: string | null;
  alt_text: string;
  description: string;
  metadata: Record<string, unknown>;
  is_active: boolean;
  uploaded_at: string;
};

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://jalali-backend.onrender.com"
).replace(/\/+$/, "");

const API = `${API_BASE}/api/store/admin/media/`;

const TYPES: { value: AssetType; label: string }[] = [
  { value: "image", label: "تصویر" },
  { value: "banner", label: "بنر" },
  { value: "logo", label: "لوگو" },
  { value: "icon", label: "آیکون" },
  { value: "document", label: "سند PDF" },
];

function cookie(name: string) {
  if (typeof document === "undefined") return "";
  const item = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.split("=").slice(1).join("=")) : "";
}

function errorMessage(data: any) {
  if (typeof data === "string") return data;
  if (data?.detail) return data.detail;
  if (data?.message) return data.message;

  if (data && typeof data === "object") {
    return Object.entries(data)
      .map(([key, value]) => {
        const v = Array.isArray(value) ? value.join("، ") : String(value);
        return `${key}: ${v}`;
      })
      .join(" | ");
  }

  return "خطای نامشخص";
}

async function readResponse(response: Response) {
  const raw = await response.text();
  let data: any = {};

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { detail: raw || "پاسخ نامعتبر سرور" };
  }

  if (!response.ok) {
    throw new Error(errorMessage(data) || `HTTP ${response.status}`);
  }

  return data;
}

export default function MediaAdminPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [title, setTitle] = useState("");
  const [assetType, setAssetType] = useState<AssetType>("image");
  const [altText, setAltText] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Asset | null>(null);

  const fileInput = useRef<HTMLInputElement>(null);

  const request = useCallback(async (url: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");

    const method = (options.method || "GET").toUpperCase();

    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      const csrf = cookie("csrftoken");
      if (csrf) headers.set("X-CSRFToken", csrf);
    }

    if (
      options.body &&
      !(options.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store",
    });

    return readResponse(response);
  }, []);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (typeFilter !== "all") params.set("type", typeFilter);

      if (statusFilter === "active") params.set("active", "true");
      if (statusFilter === "inactive") params.set("active", "false");

      const url = params.toString()
        ? `${API}?${params.toString()}`
        : API;

      const data = await request(url);

      const rows = Array.isArray(data)
        ? data
        : Array.isArray(data.results)
          ? data.results
          : Array.isArray(data.data)
            ? data.data
            : [];

      setAssets(rows);
    } catch (e: any) {
      setError(e.message || "دریافت فایل‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [request, typeFilter, statusFilter]);

  const initialize = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      await request(`${API_BASE}/api/store/admin/auth/csrf/`);
      const auth = await request(`${API_BASE}/api/store/admin/auth/me/`);

      if (!auth?.success || !auth?.user) {
        throw new Error("نشست مدیریت معتبر نیست. ابتدا وارد پنل شوید.");
      }

      setAuthenticated(true);
      await loadAssets();
    } catch (e: any) {
      setAuthenticated(false);
      setError(e.message || "احراز هویت مدیر انجام نشد.");
      setLoading(false);
    }
  }, [request, loadAssets]);

  useEffect(() => {
    initialize();
  }, [initialize]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();

    return assets.filter((asset) => {
      if (!q) return true;

      return (
        asset.title?.toLowerCase().includes(q) ||
        asset.alt_text?.toLowerCase().includes(q) ||
        asset.description?.toLowerCase().includes(q) ||
        String(asset.id).includes(q)
      );
    });
  }, [assets, search]);

  const stats = useMemo(() => ({
    total: assets.length,
    active: assets.filter((x) => x.is_active).length,
    inactive: assets.filter((x) => !x.is_active).length,
    images: assets.filter((x) => x.asset_type === "image").length,
    banners: assets.filter((x) => x.asset_type === "banner").length,
    documents: assets.filter((x) => x.asset_type === "document").length,
  }), [assets]);

  function resetForm() {
    setTitle("");
    setAssetType("image");
    setAltText("");
    setDescription("");
    setSelectedFile(null);

    if (fileInput.current) fileInput.current.value = "";
  }

  async function uploadAsset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile) {
      setError("ابتدا یک فایل انتخاب کنید.");
      return;
    }

    if (!title.trim()) {
      setError("عنوان فایل الزامی است.");
      return;
    }

    if (selectedFile.size > 12 * 1024 * 1024) {
      setError("حجم فایل نباید بیشتر از ۱۲ مگابایت باشد.");
      return;
    }

    const formData = new FormData();
    formData.append("title", title.trim());
    formData.append("asset_type", assetType);
    formData.append("file", selectedFile);
    formData.append("alt_text", altText.trim());
    formData.append("description", description.trim());
    formData.append("metadata", JSON.stringify({
      original_name: selectedFile.name,
      original_size: selectedFile.size,
      mime_type: selectedFile.type,
    }));

    setUploading(true);
    setError("");
    setMessage("");

    try {
      await request(API, {
        method: "POST",
        body: formData,
      });

      setMessage("فایل با موفقیت در گالری رسانه ثبت شد.");
      resetForm();
      await loadAssets();
    } catch (e: any) {
      setError(e.message || "بارگذاری فایل ناموفق بود.");
    } finally {
      setUploading(false);
    }
  }

  async function updateAsset(asset: Asset, changes: Partial<Asset>) {
    setSavingId(asset.id);
    setError("");
    setMessage("");

    try {
      await request(`${API}${asset.id}/`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });

      setMessage("اطلاعات فایل ذخیره شد.");
      await loadAssets();

      if (preview?.id === asset.id) {
        setPreview({ ...asset, ...changes });
      }
    } catch (e: any) {
      setError(e.message || "ذخیره تغییرات ناموفق بود.");
    } finally {
      setSavingId(null);
    }
  }

  async function deleteAsset(asset: Asset) {
    const confirmed = window.confirm(
      `فایل «${asset.title}» حذف شود؟ این عملیات قابل بازگشت نیست.`
    );

    if (!confirmed) return;

    setDeletingId(asset.id);
    setError("");
    setMessage("");

    try {
      await request(`${API}${asset.id}/`, {
        method: "DELETE",
      });

      setAssets((current) => current.filter((x) => x.id !== asset.id));
      setPreview(null);
      setMessage("فایل حذف شد.");
    } catch (e: any) {
      setError(e.message || "حذف فایل ناموفق بود.");
    } finally {
      setDeletingId(null);
    }
  }

  function typeName(value: string) {
    return TYPES.find((x) => x.value === value)?.label || value;
  }

  const panel: React.CSSProperties = {
    background: "#151419",
    border: "1px solid #30262b",
    borderRadius: 17,
    padding: 19,
  };

  const input: React.CSSProperties = {
    width: "100%",
    background: "#0c0b0e",
    color: "#f5f1ee",
    border: "1px solid #393039",
    borderRadius: 10,
    padding: "12px 13px",
    outline: "none",
    fontSize: 14,
  };

  if (loading && !authenticated) {
    return (
      <main dir="rtl" style={pageStyle}>
        <div style={{ ...panel, maxWidth: 700, margin: "35px auto", textAlign: "center" }}>
          در حال بررسی دسترسی مدیر...
        </div>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main dir="rtl" style={pageStyle}>
        <section style={{ ...panel, maxWidth: 650, margin: "35px auto" }}>
          <h1 style={heading}>مدیریت رسانه</h1>
          <p style={{ color: "#c5b8bf", lineHeight: 2 }}>
            برای مشاهده و مدیریت فایل‌ها باید وارد حساب مدیریت شوید.
          </p>
          {error && <Notice type="error">{error}</Notice>}
          <a href="/admin/login" style={primaryButton}>ورود به پنل مدیریت</a>
        </section>
      </main>
    );
  }

  return (
    <main dir="rtl" style={pageStyle}>
      <div style={{ maxWidth: 1450, margin: "0 auto" }}>
        <header style={{ marginBottom: 25 }}>
          <div style={{ color: "#c99a86", fontSize: 12, letterSpacing: 2 }}>
            JALALI COSMETICS · DIGITAL ASSET MANAGEMENT
          </div>
          <h1 style={heading}>مدیریت مرکزی رسانه و فایل‌ها</h1>
          <p style={{ color: "#b9afb5", lineHeight: 2 }}>
            بارگذاری و مدیریت تصاویر، بنرها، لوگوها، آیکون‌ها و اسناد فروشگاه.
          </p>
        </header>

        {message && <Notice type="success">{message}</Notice>}
        {error && <Notice type="error">{error}</Notice>}

        <section style={statsGrid}>
          <Stat label="کل فایل‌ها" value={stats.total} />
          <Stat label="فعال" value={stats.active} />
          <Stat label="غیرفعال" value={stats.inactive} />
          <Stat label="تصاویر" value={stats.images} />
          <Stat label="بنرها" value={stats.banners} />
          <Stat label="اسناد" value={stats.documents} />
        </section>

        <section style={{ ...panel, marginBottom: 20 }}>
          <h2 style={subHeading}>بارگذاری فایل جدید</h2>

          <form onSubmit={uploadAsset}>
            <div style={formGrid}>
              <Field label="عنوان فایل">
                <input
                  style={input}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={180}
                  required
                  placeholder="مثلاً بنر صفحه اصلی"
                />
              </Field>

              <Field label="نوع فایل">
                <select
                  style={input}
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value as AssetType)}
                >
                  {TYPES.map((x) => (
                    <option key={x.value} value={x.value}>{x.label}</option>
                  ))}
                </select>
              </Field>

              <Field label="متن جایگزین تصویر">
                <input
                  style={input}
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  maxLength={250}
                  placeholder="توضیح کوتاه برای تصویر"
                />
              </Field>

              <Field label="فایل موردنظر">
                <input
                  ref={fileInput}
                  style={input}
                  type="file"
                  accept={assetType === "document" ? ".pdf,application/pdf" : "image/jpeg,image/png,image/webp,image/gif"}
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  required
                />
              </Field>

              <Field label="توضیحات">
                <textarea
                  style={{ ...input, minHeight: 90, resize: "vertical" }}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="توضیحات تکمیلی فایل..."
                />
              </Field>
            </div>

            {selectedFile && (
              <div style={fileInfo}>
                <strong>{selectedFile.name}</strong>
                <span>{(selectedFile.size / 1024 / 1024).toFixed(2)} مگابایت</span>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading}
              style={{ ...primaryButton, marginTop: 17, opacity: uploading ? 0.6 : 1 }}
            >
              {uploading ? "در حال بارگذاری..." : "بارگذاری و ثبت فایل"}
            </button>
          </form>
        </section>

        <section style={{ ...panel, marginBottom: 20 }}>
          <div style={toolbar}>
            <input
              style={{ ...input, flex: "1 1 220px" }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس نام، توضیحات یا شناسه..."
            />

            <select
              style={{ ...input, flex: "1 1 160px" }}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">تمام انواع فایل</option>
              {TYPES.map((x) => (
                <option key={x.value} value={x.value}>{x.label}</option>
              ))}
            </select>

            <select
              style={{ ...input, flex: "1 1 150px" }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">تمام وضعیت‌ها</option>
              <option value="active">فقط فعال</option>
              <option value="inactive">فقط غیرفعال</option>
            </select>

            <button style={secondaryButton} onClick={loadAssets}>
              ↻ بروزرسانی
            </button>
          </div>
        </section>

        <section style={panel}>
          <div style={between}>
            <h2 style={subHeading}>کتابخانه رسانه</h2>
            <span style={{ color: "#bcaeb6", fontSize: 12 }}>
              {filteredAssets.length} فایل
            </span>
          </div>

          {loading ? (
            <p style={{ color: "#c9bfc5" }}>در حال دریافت فایل‌ها...</p>
          ) : filteredAssets.length === 0 ? (
            <div style={{ padding: 35, textAlign: "center", color: "#b9afb5" }}>
              فایلی برای نمایش وجود ندارد.
            </div>
          ) : (
            <div style={assetGrid}>
              {filteredAssets.map((asset) => (
                <article key={asset.id} style={assetCard}>
                  <button
                    type="button"
                    onClick={() => setPreview(asset)}
                    style={previewButton}
                    title="مشاهده جزئیات فایل"
                  >
                    {asset.asset_type === "document" ? (
                      <div style={documentPreview}>
                        <span style={{ fontSize: 38 }}>PDF</span>
                        <span style={{ fontSize: 11 }}>سند</span>
                      </div>
                    ) : asset.file_url ? (
                      <img
                        src={asset.file_url}
                        alt={asset.alt_text || asset.title}
                        style={assetImage}
                        loading="lazy"
                      />
                    ) : (
                      <div style={documentPreview}>بدون پیش‌نمایش</div>
                    )}
                  </button>

                  <div style={{ padding: 13 }}>
                    <div style={between}>
                      <strong style={{ overflowWrap: "anywhere", fontSize: 13 }}>
                        {asset.title}
                      </strong>
                      <span style={{
                        ...status,
                        color: asset.is_active ? "#8dd9b0" : "#e5a1a1",
                      }}>
                        {asset.is_active ? "فعال" : "غیرفعال"}
                      </span>
                    </div>

                    <div style={{ color: "#a99ba3", fontSize: 11, marginTop: 8 }}>
                      {typeName(asset.asset_type)} · شناسه {asset.id}
                    </div>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
                      <button style={smallButton} onClick={() => setPreview(asset)}>
                        جزئیات
                      </button>

                      <button
                        style={smallButton}
                        disabled={savingId === asset.id}
                        onClick={() => updateAsset(asset, { is_active: !asset.is_active })}
                      >
                        {asset.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                      </button>

                      {asset.file_url && (
                        <button
                          style={smallButton}
                          onClick={() => navigator.clipboard.writeText(asset.file_url || "")}
                        >
                          کپی آدرس
                        </button>
                      )}

                      <button
                        style={{ ...smallButton, color: "#ffaaaa", borderColor: "#754444" }}
                        disabled={deletingId === asset.id}
                        onClick={() => deleteAsset(asset)}
                      >
                        {deletingId === asset.id ? "..." : "حذف"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {preview && (
          <div style={modalBackdrop} onClick={() => setPreview(null)}>
            <section
              style={modal}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
            >
              <div style={between}>
                <h2 style={subHeading}>جزئیات فایل #{preview.id}</h2>
                <button style={secondaryButton} onClick={() => setPreview(null)}>بستن</button>
              </div>

              {preview.asset_type !== "document" && preview.file_url && (
                <img
                  src={preview.file_url}
                  alt={preview.alt_text || preview.title}
                  style={{ width: "100%", maxHeight: 320, objectFit: "contain", background: "#09090b", borderRadius: 12 }}
                />
              )}

              {preview.asset_type === "document" && preview.file_url && (
                <a href={preview.file_url} target="_blank" rel="noreferrer" style={primaryButton}>
                  مشاهده سند PDF
                </a>
              )}

              <div style={{ display: "grid", gap: 13, marginTop: 18 }}>
                <Field label="عنوان">
                  <input
                    style={input}
                    value={preview.title}
                    onChange={(e) => setPreview({ ...preview, title: e.target.value })}
                  />
                </Field>

                <Field label="متن جایگزین">
                  <input
                    style={input}
                    value={preview.alt_text || ""}
                    onChange={(e) => setPreview({ ...preview, alt_text: e.target.value })}
                  />
                </Field>

                <Field label="توضیحات">
                  <textarea
                    style={{ ...input, minHeight: 85 }}
                    value={preview.description || ""}
                    onChange={(e) => setPreview({ ...preview, description: e.target.value })}
                  />
                </Field>

                <Field label="آدرس فایل">
                  <input
                    style={input}
                    readOnly
                    value={preview.file_url || ""}
                    dir="ltr"
                  />
                </Field>

                <div style={{ color: "#a99ba3", fontSize: 12, lineHeight: 2 }}>
                  نوع: {typeName(preview.asset_type)}
                  <br />
                  تاریخ بارگذاری: {new Date(preview.uploaded_at).toLocaleString("fa-IR")}
                  <br />
                  وضعیت: {preview.is_active ? "فعال" : "غیرفعال"}
                </div>

                <button
                  style={primaryButton}
                  disabled={savingId === preview.id}
                  onClick={() => updateAsset(preview, {
                    title: preview.title,
                    alt_text: preview.alt_text,
                    description: preview.description,
                  })}
                >
                  {savingId === preview.id ? "در حال ذخیره..." : "ذخیره اطلاعات"}
                </button>
              </div>
            </section>
          </div>
        )}

        <footer style={{ color: "#897d84", fontSize: 12, lineHeight: 2, marginTop: 18 }}>
          فایل‌ها از API واقعی مدیریت رسانه دریافت و در سرور ذخیره می‌شوند.
          آدرس عمومی فایل به تنظیمات ذخیره‌سازی و سرو فایل در بک‌اند وابسته است.
        </footer>
      </div>
    </main>
  );
}

function Notice({ type, children }: { type: "success" | "error"; children: React.ReactNode }) {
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

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div style={statCard}>
      <div style={{ color: "#b7aab1", fontSize: 12 }}>{label}</div>
      <div style={{ color: "#d9ad99", fontSize: 26, fontWeight: 800, marginTop: 7 }}>{value}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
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

const heading: React.CSSProperties = {
  color: "#f5e8e1",
  fontSize: 27,
  fontWeight: 850,
  margin: "12px 0",
};

const subHeading: React.CSSProperties = {
  color: "#f1ded5",
  fontSize: 18,
  margin: "0 0 17px",
};

const statsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(135px,1fr))",
  gap: 12,
  marginBottom: 20,
};

const statCard: React.CSSProperties = {
  background: "#151419",
  border: "1px solid #30262b",
  borderRadius: 15,
  padding: 17,
};

const formGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
  gap: 15,
  marginTop: 18,
};

const toolbar: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  flexWrap: "wrap",
};

const between: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  marginBottom: 15,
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
  padding: "10px 13px",
  cursor: "pointer",
  fontSize: 12,
};

const smallButton: React.CSSProperties = {
  background: "#211d23",
  color: "#e5c8ba",
  border: "1px solid #493943",
  borderRadius: 8,
  padding: "7px 9px",
  cursor: "pointer",
  fontSize: 11,
};

const assetGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))",
  gap: 14,
};

const assetCard: React.CSSProperties = {
  background: "#100f13",
  border: "1px solid #332a31",
  borderRadius: 13,
  overflow: "hidden",
  minWidth: 0,
};

const previewButton: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: 0,
  border: 0,
  background: "#09090b",
  cursor: "pointer",
};

const assetImage: React.CSSProperties = {
  display: "block",
  width: "100%",
  height: 165,
  objectFit: "cover",
};

const documentPreview: React.CSSProperties = {
  height: 165,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexDirection: "column",
  gap: 8,
  color: "#d9ad99",
  background: "#211d23",
};

const status: React.CSSProperties = {
  fontSize: 10,
  whiteSpace: "nowrap",
};

const fileInfo: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  flexWrap: "wrap",
  color: "#d9ad99",
  background: "#211d23",
  borderRadius: 9,
  padding: 11,
  marginTop: 13,
  fontSize: 12,
};

const modalBackdrop: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 100,
  background: "rgba(0,0,0,.78)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  padding: 16,
};

const modal: React.CSSProperties = {
  width: "min(650px,100%)",
  maxHeight: "90vh",
  overflowY: "auto",
  background: "#151419",
  border: "1px solid #493943",
  borderRadius: 18,
  padding: 20,
};
