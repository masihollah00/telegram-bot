import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE_URL = "https://jalali-cosmetics.onrender.com";
const SITE_NAME = "پخش جلالی";
const SITE_DESCRIPTION =
  "فروشگاه تخصصی محصولات آرایشی، بهداشتی و مراقبت پوست و مو؛ مشاهده محصولات، برندها، دسته‌بندی‌ها و شرایط همکاری عمده.";

const DEFAULT_TITLE =
  "پخش جلالی | فروشگاه تخصصی لوازم آرایشی و بهداشتی";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: DEFAULT_TITLE,
    template: "%s | پخش جلالی",
  },

  description: SITE_DESCRIPTION,

  applicationName: SITE_NAME,

  keywords: [
    "پخش جلالی",
    "JALALI COSMETICS",
    "فروشگاه لوازم آرایشی",
    "خرید لوازم آرایشی",
    "محصولات بهداشتی",
    "مراقبت پوست",
    "مراقبت مو",
    "خرید عمده لوازم آرایشی",
    "پخش محصولات آرایشی",
    "برندهای آرایشی",
    "محصولات مراقبت زیبایی",
  ],

  authors: [
    {
      name: SITE_NAME,
      url: SITE_URL,
    },
  ],

  creator: "JALALI COSMETICS",
  publisher: "JALALI COSMETICS",

  category: "فروشگاه اینترنتی لوازم آرایشی و بهداشتی",

  alternates: {
    canonical: "/",
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "پخش جلالی | زیبایی، انتخاب و اعتماد",
    description: SITE_DESCRIPTION,
  },

  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
  },

  formatDetection: {
    telephone: true,
    email: true,
    address: false,
  },

  referrer: "strict-origin-when-cross-origin",

  // در صورت وجود فایل‌های آیکون، مسیرهای زیر را نگه دارید.
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.png", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F4F1" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0D" },
  ],
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
