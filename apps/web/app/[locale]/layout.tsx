import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource-variable/manrope";
import "@fontsource-variable/vazirmatn";
import "leaflet/dist/leaflet.css";
import "../globals.css";
import { I18nProvider } from "@/lib/i18n/client";
import { isLocale, LOCALE_META, LOCALES } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { ThemeProvider } from "@/lib/theme/client";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { preferredTheme, THEME_COOKIE } from "@/lib/themes";

interface LocaleLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Pick<LocaleLayoutProps, "params">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  const dictionary = getDictionary(locale);
  const title = dictionary["meta.title"];
  const description = dictionary["meta.description"];

  return {
    title: {
      default: title,
      template: "%s · Atlas",
    },
    description,
    applicationName: "Atlas",
    keywords: dictionary["meta.keywords"]
      .split(",")
      .map((keyword) => keyword.trim())
      .filter(Boolean),
    alternates: {
      canonical: `/${locale}`,
      languages: { en: "/en", fa: "/fa" },
    },
    openGraph: {
      title,
      description,
      siteName: "Atlas",
      locale: LOCALE_META[locale].intlLocale.replace("-", "_"),
      type: "website",
    },
    appleWebApp: {
      capable: true,
      title: "Atlas",
      statusBarStyle: "default",
    },
    icons: {
      icon: [
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#f3eee4",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dictionary = getDictionary(locale);
  const cookieStore = await cookies();
  const initialTheme = preferredTheme(cookieStore.get(THEME_COOKIE)?.value);

  return (
    <html lang={locale} dir={LOCALE_META[locale].dir} data-theme={initialTheme}>
      <body>
        <ThemeProvider initialTheme={initialTheme}>
          <I18nProvider locale={locale} dictionary={dictionary}>
            {children}
          </I18nProvider>
          <ServiceWorkerRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
