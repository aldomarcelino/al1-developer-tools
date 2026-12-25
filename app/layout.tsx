import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource/manrope/latin.css";
import "@fontsource/jetbrains-mono/latin.css";
import "./globals.css";
import { siteUrl, isIndexable } from "@/config/site";
import { SiteStructuredData } from "@/components/cummon/structured-data";
import { creator } from "@/config/creator";
import { brand } from "@/config/brand";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { getLocalizedMetadata } from "@/lib/i18n/metadata";
import { getRequestMessages } from "@/lib/i18n/request";
import { AppShell } from "@/components/layout/app-shell";
import { GoogleAnalytics } from "@/components/layout/google-analytics";
import { analyticsMeasurementId } from "@/config/analytics";
import { I18nProvider } from "@/lib/i18n/context";
import { TimeToolsProvider } from "@/features/time-tools/context/time-tools-context";
import { GlobalTimerIndicator } from "@/features/time-tools/components/global-timer-indicator";
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BRAND_COLORS.surface },
    { media: "(prefers-color-scheme: dark)", color: BRAND_COLORS.ink },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = await getLocalizedMetadata("home");
  return {
    ...(siteUrl ? { metadataBase: siteUrl } : {}),
    robots: { index: isIndexable, follow: true },
    title: {
      default: `${title} · ${brand.name}`,
      template: `%s · ${brand.name}`,
    },
    description,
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
}
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [headerList, { locale, automaticLocale, preferredLocale, messages }] =
    await Promise.all([headers(), getRequestMessages()]);
  const nonce = headerList.get("x-nonce") ?? undefined;
  if (headerList.get("x-ramupod-latex-runtime") === "1") {
    return (
      <html lang={locale}>
        <body>{children}</body>
      </html>
    );
  }
  return (
    <html
      lang={locale}
      data-theme="light"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light" suppressHydrationWarning />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('al1-theme');var dark=t==='dark'||(t==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var c=dark?'${BRAND_COLORS.ink}':'${BRAND_COLORS.surface}';var tm=document.querySelectorAll('meta[name="theme-color"]');if(tm.length){tm.forEach(function(n){n.removeAttribute('media');n.content=c;});}else{var el=document.createElement('meta');el.name='theme-color';el.content=c;document.head.appendChild(el);}if(!dark)return;document.documentElement.dataset.theme='dark';var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content='dark';}catch(e){}})()`,
          }}
        />
      </head>
      <body>
        <SiteStructuredData />
        <I18nProvider
          automaticLocale={automaticLocale}
          preferredLocale={preferredLocale}
          messages={messages}
        >
          <TimeToolsProvider>
            <AppShell>{children}</AppShell>
            <GlobalTimerIndicator />
          </TimeToolsProvider>
          {analyticsMeasurementId && nonce && (
            <GoogleAnalytics measurementId={analyticsMeasurementId} nonce={nonce} />
          )}
        </I18nProvider>
      </body>
    </html>
  );
}
