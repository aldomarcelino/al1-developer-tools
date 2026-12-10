"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  RefreshCw,
  ShieldCheck,
  Monitor,
  MapPin,
  Network,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { useNotice } from "@/hooks/use-notice";
import { useSnackbar } from "@/hooks/use-snackbar";
import { Snackbar } from "@/components/ui/snackbar";
import { normalizeIp, isPrivateIp, type IpInfo } from "../lib/ip";
import { inspectDevice, type DeviceInfo } from "../lib/device";
import { inspectWebRtc, type RtcResult } from "../lib/webrtc";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    unavailable: "Unavailable",
    yes: "Yes",
    no: "No",
    loadIpError: "Could not load your IP information. Try refreshing.",
    loadIpFallback: "Could not load IP information.",
    invalidIpError: "Enter a valid IPv4 or IPv6 address.",
    lookupFailed: "IP lookup failed.",
    lookupRetry: "Lookup failed. Please try again.",
    copiedIp: "IP address copied to clipboard.",
    copiedJson: "Inspection JSON copied to clipboard.",
    clipboardError: "Clipboard unavailable. Select the text and copy it manually.",
    rtcFailed: "WebRTC inspection failed or was blocked by your browser.",
    eyebrow: "CONNECTION OVERVIEW",
    yourIp: "Your IP address",
    checkingConn: "Checking connection",
    localDev: "Local / development",
    publicConn: "Public connection",
    loadingIpAria: "Loading IP address",
    unavailableLocally: "Unavailable locally",
    copied: "Copied!",
    copyIp: "Copy IP",
    refreshTitle: "Refresh IP information",
    localNote:
      "You’re viewing a local connection. Public IP and location details are available when hosted on Cloudflare.",
    defaultNote:
      "Your connection at a glance, with device details inspected in this browser.",
    copyAllJson: "Copy All as JSON",
    customLookupLabel: "Custom IP lookup",
    lookingUp: "Looking up…",
    lookupBtn: "Look up IP",
    showMyConn: "Show my connection",
    lookupHint:
      "Custom IPs are sent to ipapi.co through our endpoint. Its free service has usage limits. Device and WebRTC results always describe your browser.",
    loadingNet: "Loading network information…",
    showingCustom: (ip: string) => `Showing custom IP: ${ip} · source: ipapi.co`,
    showingYours: (src: string) => `Showing your connection · source: ${src}`,
    loading: "loading",
    netInfoTitle: "Network info",
    ipLabel: "IP address",
    ispLabel: "ISP / organization",
    httpLabel: "HTTP protocol",
    tlsLabel: "TLS version",
    lookupNoHttp: "HTTP and TLS cannot be inferred for another IP address.",
    geoTitle: "Geolocation",
    country: "Country",
    city: "City",
    region: "Region",
    postal: "Postal code",
    lat: "Latitude",
    lng: "Longitude",
    tz: "Timezone",
    geoHint: "Approximate network location, not GPS or a street address.",
    deviceTitle: "Device & browser",
    browserEst: "Browser (estimated)",
    osEst: "Operating system (estimated)",
    screenRes: "Screen resolution",
    colorDepth: "Color depth",
    pixelRatio: "Pixel ratio",
    cpuCores: "CPU logical cores",
    estRam: "Estimated RAM",
    connType: "Connection type",
    effConn: "Effective connection",
    estDownlink: "Estimated downlink",
    langLabel: "Language",
    cookiesLabel: "Cookies enabled",
    dntLabel: "Do Not Track",
    fullUa: "Full User-Agent",
    loadingEllipsis: "Loading…",
    deviceHint:
      "Browser-reported values may be reduced or unavailable for privacy. No fingerprint is stored or uploaded.",
    rtcTitle: "Security & WebRTC",
    secureCtx: "Secure context",
    rtcCheck: "WebRTC check",
    checkingEllipsis: "Checking…",
    notRun: "Not run",
    rtcDesc:
      "Run a connection-only test using Google’s public STUN server. This shares your network IP with that server and does not request camera or microphone access.",
    inspecting: "Inspecting…",
    runRtcBtn: "Run WebRTC check",
    rtcUnsupported: "WebRTC is unsupported in this browser.",
    rtcNone:
      "No IP candidates exposed. Browser protections or network restrictions may hide them.",
    rtcTimeout: "The check timed out. Results may be incomplete.",
    rtcDiffPublic:
      "A different public IP was observed. This may be an alternate network route or VPN bypass; IPv4/IPv6 differences can also explain it.",
    rtcDisclaimer:
      "Local IPs and mDNS names do not prove a VPN leak. This test cannot confirm VPN safety or discover an IP your browser does not expose.",
  },
  id: {
    unavailable: "Tidak tersedia",
    yes: "Ya",
    no: "Tidak",
    loadIpError: "Gagal memuat informasi IP Anda. Coba muat ulang.",
    loadIpFallback: "Gagal memuat informasi IP.",
    invalidIpError: "Masukkan alamat IPv4 atau IPv6 yang valid.",
    lookupFailed: "Pencarian IP gagal.",
    lookupRetry: "Pencarian gagal. Silakan coba lagi.",
    copiedIp: "Alamat IP berhasil disalin.",
    copiedJson: "Data inspeksi JSON berhasil disalin.",
    clipboardError: "Clipboard tidak tersedia. Pilih teks lalu salin secara manual.",
    rtcFailed: "Pemeriksaan WebRTC gagal atau diblokir oleh browser Anda.",
    eyebrow: "RINGKASAN KONEKSI",
    yourIp: "Alamat IP Anda",
    checkingConn: "Memeriksa koneksi",
    localDev: "Lokal / pengembangan",
    publicConn: "Koneksi publik",
    loadingIpAria: "Memuat alamat IP",
    unavailableLocally: "Tidak tersedia di lokal",
    copied: "Tersalin!",
    copyIp: "Salin IP",
    refreshTitle: "Muat ulang informasi IP",
    localNote:
      "Anda sedang membuka koneksi lokal. IP publik dan lokasi hanya terbaca saat berjalan di hosting publik.",
    defaultNote:
      "Ringkasan koneksi Anda beserta detail perangkat yang diperiksa langsung di browser.",
    copyAllJson: "Salin Semua sebagai JSON",
    customLookupLabel: "Cek IP Lain",
    lookingUp: "Mencari…",
    lookupBtn: "Cek IP",
    showMyConn: "Tampilkan koneksi saya",
    lookupHint:
      "IP kustom dikirim ke ipapi.co melalui endpoint kami (layanan gratis memiliki batas kuota). Detail perangkat dan WebRTC selalu membaca browser Anda.",
    loadingNet: "Memuat informasi jaringan…",
    showingCustom: (ip: string) => `Menampilkan IP kustom: ${ip} · sumber: ipapi.co`,
    showingYours: (src: string) => `Menampilkan koneksi Anda · sumber: ${src}`,
    loading: "memuat",
    netInfoTitle: "Info jaringan",
    ipLabel: "Alamat IP",
    ispLabel: "ISP / organisasi",
    httpLabel: "Protokol HTTP",
    tlsLabel: "Versi TLS",
    lookupNoHttp: "Protokol HTTP dan TLS tidak dapat diketahui untuk alamat IP pihak lain.",
    geoTitle: "Geolokasi",
    country: "Negara",
    city: "Kota",
    region: "Wilayah / Provinsi",
    postal: "Kode pos",
    lat: "Lintang (Latitude)",
    lng: "Bujur (Longitude)",
    tz: "Zona waktu",
    geoHint: "Perkiraan lokasi jaringan, bukan koordinat GPS atau alamat persis.",
    deviceTitle: "Perangkat & browser",
    browserEst: "Browser (perkiraan)",
    osEst: "Sistem operasi (perkiraan)",
    screenRes: "Resolusi layar",
    colorDepth: "Kedalaman warna",
    pixelRatio: "Rasio piksel",
    cpuCores: "Core logis CPU",
    estRam: "Perkiraan RAM",
    connType: "Tipe koneksi",
    effConn: "Kualitas koneksi efektif",
    estDownlink: "Perkiraan kecepatan unduh",
    langLabel: "Bahasa",
    cookiesLabel: "Cookie aktif",
    dntLabel: "Do Not Track",
    fullUa: "User-Agent Lengkap",
    loadingEllipsis: "Memuat…",
    deviceHint:
      "Nilai dari browser dapat dibatasi demi privasi. Tidak ada sidik jari perangkat yang disimpan atau dikirim.",
    rtcTitle: "Keamanan & WebRTC",
    secureCtx: "Konteks aman (HTTPS)",
    rtcCheck: "Uji WebRTC",
    checkingEllipsis: "Memeriksa…",
    notRun: "Belum dijalankan",
    rtcDesc:
      "Menjalankan uji koneksi lewat server STUN publik Google. Alamat IP jaringan Anda akan terbaca oleh server tersebut tanpa meminta akses kamera atau mikrofon.",
    inspecting: "Memeriksa…",
    runRtcBtn: "Jalankan uji WebRTC",
    rtcUnsupported: "WebRTC tidak didukung di browser ini.",
    rtcNone:
      "Tidak ada kandidat IP yang terbuka. Perlindungan browser atau jaringan mungkin menyembunyikannya.",
    rtcTimeout: "Pemeriksaan melebihi batas waktu. Hasil mungkin belum lengkap.",
    rtcDiffPublic:
      "Terdeteksi IP publik yang berbeda. Ini bisa disebabkan rute jaringan alternatif, bypass VPN, atau perbedaan IPv4/IPv6.",
    rtcDisclaimer:
      "IP lokal atau nama mDNS tidak membuktikan kebocoran VPN. Pengujian ini tidak menjamin keamanan VPN maupun membaca IP yang disembunyikan browser.",
  },
} as const;

function Facts({
  items,
  unavailableText,
  yesText,
  noText,
}: {
  items: [string, unknown][];
  unavailableText: string;
  yesText: string;
  noText: string;
}) {
  return (
    <dl className={styles.facts}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value === null || value === undefined || value === ""
              ? unavailableText
              : typeof value === "boolean"
                ? value
                  ? yesText
                  : noText
                : String(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function IpWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [visitor, setVisitor] = useState<IpInfo | null>(null);
  const [lookup, setLookup] = useState<IpInfo | null>(null);
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [rtc, setRtc] = useState<RtcResult | null>(null);
  const [rtcLoading, setRtcLoading] = useState(false);
  const [rtcError, setRtcError] = useState("");
  const [copied, showCopied] = useNotice("", 2000);
  const lookupController = useRef<AbortController | null>(null);
  const rtcController = useRef<AbortController | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      setDevice(inspectDevice());
      try {
        const response = await fetch("/api/ip-info", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error(c.loadIpError);
        const data = (await response.json()) as IpInfo;
        if (!controller.signal.aborted) {
          setVisitor(data);
          trackToolUsed("ip-inspector");
        }
      } catch (cause) {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause.message : c.loadIpFallback
          );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [refresh, c.loadIpError, c.loadIpFallback]);
  useEffect(
    () => () => {
      lookupController.current?.abort();
      rtcController.current?.abort();
    },
    []
  );

  async function customLookup() {
    lookupController.current?.abort();
    const controller = new AbortController();
    lookupController.current = controller;
    setLookup(null);
    setLookupError("");
    setLookupLoading(false);
    const ip = normalizeIp(query);
    if (!ip) {
      setLookupError(c.invalidIpError);
      return;
    }
    setLookupLoading(true);
    try {
      const response = await fetch(`/api/ip-info?ip=${encodeURIComponent(ip)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = (await response.json()) as IpInfo & { error?: string };
      if (!response.ok) throw new Error(data.error ?? c.lookupFailed);
      if (!controller.signal.aborted) setLookup(data as IpInfo);
    } catch (cause) {
      if (!controller.signal.aborted)
        setLookupError(
          cause instanceof Error ? cause.message : c.lookupRetry
        );
    } finally {
      if (!controller.signal.aborted) setLookupLoading(false);
    }
  }
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      showCopied(label);
      showSnackbar(
        label === "IP" ? c.copiedIp : c.copiedJson
      );
    } catch {
      showSnackbar(c.clipboardError, "error");
    }
  }
  async function runRtc() {
    rtcController.current?.abort();
    const controller = new AbortController();
    rtcController.current = controller;
    setRtcLoading(true);
    setRtcError("");
    setRtc(null);
    try {
      const result = await inspectWebRtc(controller.signal);
      if (!controller.signal.aborted) setRtc(result);
    } catch {
      if (!controller.signal.aborted)
        setRtcError(c.rtcFailed);
    } finally {
      if (!controller.signal.aborted) setRtcLoading(false);
    }
  }
  const info = lookup ?? visitor;
  const localAddress = Boolean(visitor?.ip && isPrivateIp(visitor.ip));
  const differentPublic = rtc?.addresses.filter(
    (entry) =>
      entry.kind === "public" && visitor?.ip && entry.address !== normalizeIp(visitor.ip)
  );
  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <ToolHeader
        toolSlug="ip-inspector"
        title="What Is My IP & System Inspector"
        icon={<Network size={24} />}
        privacyBadge={false}
      />
      <section className={styles.hero} aria-busy={loading}>
        <div className={styles.heroHeading}>
          <div className={styles.heroTitle}>
            <span className={styles.connectionIcon}>
              <Network size={18} />
            </span>
            <div>
              <span className={styles.eyebrow}>{c.eyebrow}</span>
              <h2>{c.yourIp}</h2>
            </div>
          </div>
          <span className={styles.environment}>
            <span aria-hidden="true" />
            {loading
              ? c.checkingConn
              : localAddress
                ? c.localDev
                : visitor?.ip
                  ? c.publicConn
                  : c.unavailable}
          </span>
        </div>
        <div className={styles.addressRow}>
          {loading ? (
            <div className={styles.skeleton} aria-label={c.loadingIpAria} />
          ) : (
            <p className={styles.ip}>{visitor?.ip ?? c.unavailableLocally}</p>
          )}
          <div className={styles.actions}>
            <ActionButton
              variant="primary"
              success={copied === "IP"}
              disabled={!visitor?.ip || loading}
              onClick={() => visitor?.ip && void copy(visitor.ip, "IP")}
            >
              {copied === "IP" ? <Check size={15} /> : <Copy size={15} />}
              {copied === "IP" ? c.copied : c.copyIp}
            </ActionButton>
            <ActionButton
              variant="ghost"
              iconOnly
              title={c.refreshTitle}
              disabled={loading}
              onClick={() => setRefresh((value) => value + 1)}
            >
              <RefreshCw size={15} />
            </ActionButton>
          </div>
        </div>
        <div className={styles.heroFooter}>
          <p className={styles.connectionNote}>
            <Monitor size={15} aria-hidden="true" />
            <span>
              {localAddress && visitor?.source !== "cloudflare"
                ? c.localNote
                : (visitor?.notice ?? c.defaultNote)}
            </span>
          </p>
          <ActionButton
            variant="ghost"
            size="sm"
            success={copied === "JSON"}
            disabled={loading || !device}
            onClick={() =>
              void copy(
                JSON.stringify(
                  {
                    visitor,
                    customLookup: lookup,
                    device,
                    webRtc: rtc,
                    webRtcError: rtcError || null,
                  },
                  null,
                  2
                ),
                "JSON"
              )
            }
          >
            {copied === "JSON" ? <Check size={15} /> : <Copy size={15} />}
            {c.copyAllJson}
          </ActionButton>
        </div>
      </section>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <form
        className={styles.lookup}
        onSubmit={(event) => {
          event.preventDefault();
          void customLookup();
        }}
      >
        <label htmlFor="ip-query">{c.customLookupLabel}</label>
        <input
          id="ip-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="8.8.8.8 or 2606:4700:4700::1111"
          autoComplete="off"
          spellCheck={false}
        />
        <ActionButton variant="primary" type="submit" disabled={lookupLoading}>
          {lookupLoading ? c.lookingUp : c.lookupBtn}
        </ActionButton>
        {lookup && (
          <ActionButton
            variant="ghost"
            onClick={() => {
              setLookup(null);
              setLookupError("");
            }}
          >
            {c.showMyConn}
          </ActionButton>
        )}
        <p className={styles.muted}>{c.lookupHint}</p>
      </form>
      {lookupError && (
        <p className={styles.error} role="alert">
          {lookupError}
        </p>
      )}
      {(loading || lookupLoading) && (
        <div className={styles.loading} role="status">
          {c.loadingNet}
          <div className={styles.skeleton} />
        </div>
      )}
      <p className={styles.muted}>
        {lookup
          ? c.showingCustom(lookup.ip ?? "")
          : c.showingYours(visitor?.source ?? c.loading)}
      </p>
      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>
            <Network size={18} /> {c.netInfoTitle}
          </h2>
          <Facts
            unavailableText={c.unavailable}
            yesText={c.yes}
            noText={c.no}
            items={[
              [c.ipLabel, info?.ip],
              ["ASN", info?.asn],
              [c.ispLabel, info?.asOrganization],
              [c.httpLabel, info?.httpProtocol],
              [c.tlsLabel, info?.tlsVersion],
            ]}
          />
          {lookup && (
            <p className={styles.muted}>{c.lookupNoHttp}</p>
          )}
        </section>
        <section className={styles.card}>
          <h2>
            <MapPin size={18} /> {c.geoTitle}
          </h2>
          <Facts
            unavailableText={c.unavailable}
            yesText={c.yes}
            noText={c.no}
            items={[
              [c.country, info?.country],
              [c.city, info?.city],
              [c.region, info?.region],
              [c.postal, info?.postalCode],
              [c.lat, info?.latitude],
              [c.lng, info?.longitude],
              [c.tz, info?.timezone],
            ]}
          />
          <p className={styles.muted}>{c.geoHint}</p>
        </section>
        <section className={styles.card}>
          <h2>
            <Monitor size={18} /> {c.deviceTitle}
          </h2>
          <Facts
            unavailableText={c.unavailable}
            yesText={c.yes}
            noText={c.no}
            items={[
              [c.browserEst, device?.browser],
              [c.osEst, device?.operatingSystem],
              [c.screenRes, device?.screenResolution],
              [c.colorDepth, device && `${device.colorDepth} bit`],
              [c.pixelRatio, device?.pixelRatio],
              [c.cpuCores, device?.cpuCores],
              [
                c.estRam,
                device?.estimatedRamGB ? `${device.estimatedRamGB} GB` : null,
              ],
              [c.connType, device?.connectionType],
              [c.effConn, device?.effectiveConnection],
              [
                c.estDownlink,
                device?.downlinkMbps != null ? `${device.downlinkMbps} Mbps` : null,
              ],
              [c.langLabel, device?.language],
              [c.cookiesLabel, device?.cookiesEnabled],
              [c.dntLabel, device?.doNotTrack],
            ]}
          />
          <details className={styles.details}>
            <summary>{c.fullUa}</summary>
            <p>{device?.userAgent ?? c.loadingEllipsis}</p>
          </details>
          <p className={styles.muted}>{c.deviceHint}</p>
        </section>
        <section className={styles.card}>
          <h2>
            <ShieldCheck size={18} /> {c.rtcTitle}
          </h2>
          <Facts
            unavailableText={c.unavailable}
            yesText={c.yes}
            noText={c.no}
            items={[
              [c.secureCtx, device?.secureContext],
              [c.rtcCheck, rtcLoading ? c.checkingEllipsis : (rtc?.status ?? c.notRun)],
            ]}
          />
          <p className={styles.muted}>{c.rtcDesc}</p>
          <ActionButton
            variant="secondary"
            disabled={rtcLoading}
            onClick={() => void runRtc()}
          >
            {rtcLoading ? c.inspecting : c.runRtcBtn}
          </ActionButton>
          {rtcError && (
            <p className={styles.error} role="alert">
              {rtcError}
            </p>
          )}
          {rtc && (
            <div role="status">
              {rtc.addresses.length > 0 ? (
                <ul className={styles.candidates}>
                  {rtc.addresses.map((entry) => (
                    <li key={entry.address}>
                      <code>{entry.address}</code>
                      <span>
                        {entry.kind} · {entry.candidateType}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.muted}>
                  {rtc.status === "unsupported" ? c.rtcUnsupported : c.rtcNone}
                </p>
              )}
              {rtc.status === "timed-out" && (
                <p className={styles.muted}>{c.rtcTimeout}</p>
              )}
              {Boolean(differentPublic?.length) && (
                <p className={styles.warning}>{c.rtcDiffPublic}</p>
              )}
            </div>
          )}
          <p className={styles.muted}>{c.rtcDisclaimer}</p>
        </section>
      </div>
    </div>
  );
}
