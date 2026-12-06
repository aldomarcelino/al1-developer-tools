import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import "@fontsource/manrope/latin.css";
import "@fontsource/jetbrains-mono/latin.css";
import "./globals.css";
import { siteUrl, isIndexable } from "@/config/site";
import { SiteStructuredData } from "@/components/cummon/structured-data";
import { creator } from "@/config/creator";
import { brand } from "@/config/brand";
import { homeTitle, homeDescription } from "@/lib/seo/metadata";
import { AppShell } from "@/components/layout/app-shell";
import { GoogleAnalytics } from "@/components/layout/google-analytics";
import { analyticsMeasurementId } from "@/config/analytics";
import { I18nProvider } from "@/lib/i18n/context";
import { LOCALE_COOKIE_NAME } from "@/lib/i18n/config";
import { detectLocaleFromHeaders } from "@/lib/i18n/detect";
export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: siteUrl } : {}),
  robots: { index: isIndexable, follow: true },
  title: {
    default: `${homeTitle} · ${brand.name}`,
    template: `%s · ${brand.name}`,
  },
  description: homeDescription,
  applicationName: brand.name,
  creator: creator.fullName,
  authors: [{ name: creator.fullName }],
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
  icons: {
    icon: [
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/apple-icon.png",
  },
};
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const headerList = await headers();
  const cookieStore = await cookies();
  const nonce = headerList.get("x-nonce") ?? undefined;
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const initialLocale = detectLocaleFromHeaders(headerList, cookieLocale);
  const hasServerGeo = Boolean(
    headerList.get("cf-ipcountry") ??
      headerList.get("x-vercel-ip-country") ??
      headerList.get("x-country-code")
  );
  return (
    <html
      lang={initialLocale}
      data-theme="light"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light" suppressHydrationWarning />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('al1-theme');var dark=t==='dark'||(t==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(!dark)return;document.documentElement.dataset.theme='dark';var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content='dark';}catch(e){}})()`,
          }}
        />
      </head>
      <body>
        <SiteStructuredData />
        <I18nProvider initialLocale={initialLocale} hasServerGeo={hasServerGeo}>
          <AppShell>{children}</AppShell>
        </I18nProvider>
        {analyticsMeasurementId && nonce && (
          <GoogleAnalytics measurementId={analyticsMeasurementId} nonce={nonce} />
        )}
      </body>
    </html>
  );
}
