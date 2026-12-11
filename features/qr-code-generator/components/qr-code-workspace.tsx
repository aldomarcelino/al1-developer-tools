import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
/* eslint-disable @next/next/no-img-element -- Local blob/data previews must stay in the browser without server image optimization. */
"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  QrCode,
  Globe,
  FileText,
  Wifi,
  UserRound,
  MessageCircle,
  Mail,
  Phone,
  Smartphone,
  Calendar,
  MapPin,
  Coins,
  Download,
  Copy,
  Check,
  Eye,
  EyeOff,
  LocateFixed,
  Palette,
  WandSparkles,
  ChevronDown,
  X,
} from "lucide-react";
import {
  wifiPayload,
  vCardPayload,
  emailPayload,
  phonePayload,
  smsPayload,
  whatsappPayload,
  eventPayload,
  geoPayload,
  cryptoPayload,
  dataUriToBlob,
  type VCardOptions,
  type EventOptions,
} from "@/features/qr-code-generator/lib/qr-code";
import { downloadBlob } from "@/lib/browser/download";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { DatePicker } from "@/components/ui/date-picker";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useSnackbar } from "@/hooks/use-snackbar";
import { Snackbar } from "@/components/ui/snackbar";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

type ContentType =
  | "url"
  | "text"
  | "wifi"
  | "vcard"
  | "whatsapp"
  | "email"
  | "phone"
  | "sms"
  | "event"
  | "geo"
  | "crypto";

interface QrResult {
  key: string;
  png: string;
  svg: string;
}

const TYPE_ICONS: Record<ContentType, React.ReactNode> = {
  url: <Globe size={18} />,
  text: <FileText size={18} />,
  wifi: <Wifi size={18} />,
  vcard: <UserRound size={18} />,
  whatsapp: <MessageCircle size={18} />,
  email: <Mail size={18} />,
  phone: <Phone size={18} />,
  sms: <Smartphone size={18} />,
  event: <Calendar size={18} />,
  geo: <MapPin size={18} />,
  crypto: <Coins size={18} />,
};

const FG_SWATCH_COLORS = [
  BRAND_COLORS.ink,
  BRAND_COLORS.ink,
  BRAND_COLORS.lilac,
  BRAND_COLORS.error,
  BRAND_COLORS.lilac,
] as const;

const BG_SWATCH_COLORS = [
  BRAND_COLORS.surface,
  "#00000000",
  BRAND_COLORS.orange,
  BRAND_COLORS.lilac,
] as const;

export function QrCodeWorkspace() {
  const { t } = useI18n();
  const c = t.qrCodeGenerator;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  // Active Type & Modal
  const [mode, setMode] = useState<ContentType>("url");
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);

  // URL state
  const [url, setUrl] = useState("https://ramupod.com");

  // Plain Text state
  const [text, setText] = useState("");

  // Wi-Fi state
  const [ssid, setSsid] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [security, setSecurity] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [hidden, setHidden] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // vCard state
  const [vcard, setVcard] = useState<VCardOptions>({
    firstName: "",
    lastName: "",
    organization: "",
    title: "",
    phoneCell: "",
    phoneWork: "",
    email: "",
    url: "",
    street: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
    note: "",
  });

  // WhatsApp state
  const [waPhone, setWaPhone] = useState("");
  const [waMessage, setWaMessage] = useState("");

  // Email state
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  // Phone state
  const [phoneNumber, setPhoneNumber] = useState("");

  // SMS state
  const [smsPhone, setSmsPhone] = useState("");
  const [smsBody, setSmsBody] = useState("");

  // Event state
  const [eventData, setEventData] = useState<EventOptions>({
    title: "",
    location: "",
    description: "",
    start: "",
    end: "",
    allDay: false,
  });

  // Geo state
  const [geoLat, setGeoLat] = useState("");
  const [geoLng, setGeoLng] = useState("");
  const [geoLocating, setGeoLocating] = useState(false);

  // Crypto state
  const [cryptoCoin, setCryptoCoin] = useState<"BTC" | "ETH" | "SOL">("BTC");
  const [cryptoAddress, setCryptoAddress] = useState("");
  const [cryptoAmount, setCryptoAmount] = useState("");

  // Customization styling
  const [fgColor, setFgColor] = useState(BRAND_COLORS.ink);
  const [bgColor, setBgColor] = useState(BRAND_COLORS.surface);
  const [margin, setMargin] = useState(4);
  const [size, setSize] = useState(512);
  const [level, setLevel] = useState<"L" | "M" | "Q" | "H">("M");

  // Output states
  const [result, setResult] = useState<QrResult | null>(null);
  const [error, setError] = useState("");
  const [copiedImage, setCopiedImage] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Close modal on Escape key and prevent background scroll
  useEffect(() => {
    if (!isTypeModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsTypeModalOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isTypeModalOpen]);

  // Compute Raw Payload
  const payload = useMemo(() => {
    switch (mode) {
      case "url": {
        const trimmed = url.trim();
        if (!trimmed) return "";
        return trimmed.match(/^[a-zA-Z]+:\/\//) ? trimmed : `https://${trimmed}`;
      }
      case "text":
        return text;
      case "wifi":
        return ssid ? wifiPayload(ssid, wifiPassword, security, hidden) : "";
      case "vcard": {
        const hasAny =
          vcard.firstName ||
          vcard.lastName ||
          vcard.organization ||
          vcard.phoneCell ||
          vcard.email;
        return hasAny ? vCardPayload(vcard) : "";
      }
      case "whatsapp":
        return waPhone ? whatsappPayload(waPhone, waMessage) : "";
      case "email":
        return emailTo ? emailPayload(emailTo, emailSubject, emailBody) : "";
      case "phone":
        return phoneNumber ? phonePayload(phoneNumber) : "";
      case "sms":
        return smsPhone ? smsPayload(smsPhone, smsBody) : "";
      case "event":
        return eventData.title ? eventPayload(eventData) : "";
      case "geo":
        return geoLat && geoLng ? geoPayload(geoLat, geoLng) : "";
      case "crypto":
        return cryptoAddress ? cryptoPayload(cryptoCoin, cryptoAddress, cryptoAmount) : "";
      default:
        return "";
    }
  }, [
    mode,
    url,
    text,
    ssid,
    wifiPassword,
    security,
    hidden,
    vcard,
    waPhone,
    waMessage,
    emailTo,
    emailSubject,
    emailBody,
    phoneNumber,
    smsPhone,
    smsBody,
    eventData,
    geoLat,
    geoLng,
    cryptoCoin,
    cryptoAddress,
    cryptoAmount,
  ]);

  const cacheKey = JSON.stringify([payload, size, level, fgColor, bgColor, margin]);
  const initialKey = useRef(cacheKey);
  const current = result?.key === cacheKey ? result : null;

  // Generate QR Code with debounce
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!payload) {
        setResult(null);
        setError("");
        return;
      }
      try {
        const qr = await import("qrcode");
        const options = {
          width: size,
          margin,
          errorCorrectionLevel: level,
          color: {
            dark: fgColor,
            light: bgColor,
          },
        };
        const [png, svg] = await Promise.all([
          qr.toDataURL(payload, options),
          qr.toString(payload, { ...options, type: "svg" }),
        ]);
        if (active) {
          setResult({ key: cacheKey, png, svg });
          setError("");
          if (cacheKey !== initialKey.current) trackToolUsed("qr-code-generator");
        }
      } catch {
        if (active) {
          setResult(null);
          setError(c.qrError);
        }
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [payload, size, level, fgColor, bgColor, margin, cacheKey, c.qrError]);

  // Actions
  const handleDownloadPng = () => {
    if (!current) return;
    const a = document.createElement("a");
    a.href = current.png;
    a.download = `qrcode-${mode}.png`;
    a.click();
    trackToolUsed("qr-code-generator");
    showSnackbar(c.snack.downloadedPng);
  };

  const handleDownloadSvg = () => {
    if (!current) return;
    downloadBlob(
      new Blob([current.svg], { type: "image/svg+xml" }),
      `qrcode-${mode}.svg`
    );
    trackToolUsed("qr-code-generator");
    showSnackbar(c.snack.downloadedSvg);
  };

  const handleCopyImage = async () => {
    if (!current) return;

    if (
      typeof window === "undefined" ||
      !navigator.clipboard ||
      typeof ClipboardItem === "undefined"
    ) {
      showSnackbar(c.snack.clipboardUnsupported, "error");
      return;
    }

    try {
      const blob = dataUriToBlob(current.png);
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": blob,
        }),
      ]);
      trackToolUsed("qr-code-generator");
      setCopiedImage(true);
      showSnackbar(c.snack.copiedImage);
      setTimeout(() => setCopiedImage(false), 2200);
    } catch (err) {
      console.error("Clipboard copy failed:", err);
      if (err instanceof Error && err.name === "NotAllowedError") {
        showSnackbar(c.snack.clipboardDenied, "error");
      } else {
        showSnackbar(c.snack.copyImageFailed, "error");
      }
    }
  };

  const handleCopyPayload = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      trackToolUsed("qr-code-generator");
      setCopiedPayload(true);
      showSnackbar(c.snack.copiedPayload);
      setTimeout(() => setCopiedPayload(false), 2200);
    } catch {
      showSnackbar(c.snack.copyTextFailed, "error");
    }
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      showSnackbar(c.snack.geoUnsupported, "error");
      return;
    }
    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLat(pos.coords.latitude.toFixed(6));
        setGeoLng(pos.coords.longitude.toFixed(6));
        setGeoLocating(false);
        showSnackbar(c.snack.geoSuccess);
      },
      () => {
        setGeoLocating(false);
        showSnackbar(c.snack.geoDenied, "error");
      },
      { timeout: 8000 }
    );
  };

  // Generate sample data for the currently active type via WandSparkles
  const handleGenerateSample = () => {
    switch (mode) {
      case "url":
        setUrl(
          url === "https://ramupod.com"
            ? "https://github.com/developer"
            : "https://ramupod.com"
        );
        showSnackbar(c.snack.sampleUrl);
        break;
      case "text":
        setText(c.sampleValues.text);
        showSnackbar(c.snack.sampleText);
        break;
      case "wifi":
        setSsid("Guest_Network_5G");
        setWifiPassword("WelcomeToRamupod2026!");
        setSecurity("WPA");
        setHidden(false);
        showSnackbar(c.snack.sampleWifi);
        break;
      case "vcard":
        setVcard({
          firstName: "John",
          lastName: "Doe",
          organization: "Ramupod Tech",
          title: "Senior Software Engineer",
          phoneCell: "+1 555 123 4567",
          phoneWork: "+1 555 987 6543",
          email: "john.doe@example.com",
          url: "ramupod.com",
          street: "123 Market Street",
          city: "San Francisco",
          state: "CA",
          postalCode: "94105",
          country: "United States",
          note: c.sampleValues.vcardNote,
        });
        showSnackbar(c.snack.sampleVcard);
        break;
      case "whatsapp":
        setWaPhone("15551234567");
        setWaMessage(c.sampleValues.waMessage);
        showSnackbar(c.snack.sampleWhatsapp);
        break;
      case "email":
        setEmailTo("hello@ramupod.com");
        setEmailSubject(c.sampleValues.emailSubject);
        setEmailBody(c.sampleValues.emailBody);
        showSnackbar(c.snack.sampleEmail);
        break;
      case "phone":
        setPhoneNumber("+1 555 123 4567");
        showSnackbar(c.snack.samplePhone);
        break;
      case "sms":
        setSmsPhone("+1 555 123 4567");
        setSmsBody("JOIN RAMUPOD 2026");
        showSnackbar(c.snack.sampleSms);
        break;
      case "event": {
        const today = new Date();
        const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
        const startStr = nextWeek.toISOString().slice(0, 10);
        const nextTwoWeeks = new Date(today.getTime() + 8 * 24 * 60 * 60 * 1000);
        const endStr = nextTwoWeeks.toISOString().slice(0, 10);
        setEventData({
          title: c.sampleValues.eventTitle,
          location: c.sampleValues.eventLocation,
          description: c.sampleValues.eventDescription,
          start: startStr,
          end: endStr,
          allDay: true,
        });
        showSnackbar(c.snack.sampleEvent);
        break;
      }
      case "geo":
        setGeoLat("37.774929");
        setGeoLng("-122.419416");
        showSnackbar(c.snack.sampleGeo);
        break;
      case "crypto":
        setCryptoCoin("BTC");
        setCryptoAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
        setCryptoAmount("0.05");
        showSnackbar(c.snack.sampleCrypto);
        break;
    }
  };

  const activeTypeItem =
    c.types.find((t) => t.id === mode) || c.types[0];

  return (
    <div className={`workspace-page page-width utility-tool ${styles.workspace}`}>
      <ToolHeader toolSlug="qr-code-generator" title={c.toolTitle} icon={<QrCode size={24} />} />

      <div className={styles.layoutGrid}>
        {/* Left Column: Form & Settings */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Form Content per Type */}
          <section className={styles.formCard} aria-label={c.formAria}>
            {/* Form Header with title on left, and actions (WandSparkles + Type Trigger) on right */}
            <div className={styles.formHeader}>
              <div className={styles.formHeaderTitle}>
                {TYPE_ICONS[activeTypeItem.id as ContentType]}
                <h3>{activeTypeItem.label}</h3>
              </div>

              <div className={styles.formHeaderActions}>
                {/* Generate Sample button (WandSparkles) */}
                <button
                  type="button"
                  className={styles.sampleBtn}
                  onClick={handleGenerateSample}
                  title={c.generateSampleTitle}
                  aria-label={c.generateSampleTitle}
                >
                  <WandSparkles size={16} />
                </button>

                {/* Content Type Trigger Button */}
                <button
                  type="button"
                  className={styles.typeTriggerBtn}
                  onClick={() => setIsTypeModalOpen(true)}
                  aria-haspopup="dialog"
                  title={c.chooseTypeTitle}
                >
                  <span className={styles.typeTriggerBadge}>
                    {TYPE_ICONS[activeTypeItem.id as ContentType]}
                    <span>{activeTypeItem.label}</span>
                  </span>
                  <ChevronDown size={14} className={styles.typeTriggerChevron} />
                </button>
              </div>
            </div>

            {/* 1. URL */}
            {mode === "url" && (
              <label className="utility-field">
                {c.urlLabel}
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={c.urlPlaceholder}
                  spellCheck={false}
                  maxLength={2048}
                />
                <span className="utility-hint">{c.urlHint}</span>
              </label>
            )}

            {/* 2. Text */}
            {mode === "text" && (
              <label className="utility-field">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>{c.textLabel}</span>
                  <span className={styles.badgeMuted}>
                    {c.textCount.replace("{len}", String(text.length))}
                  </span>
                </div>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={c.textPlaceholder}
                  maxLength={3000}
                  rows={5}
                />
                <span className="utility-hint">{c.textHint}</span>
              </label>
            )}

            {/* 3. Wi-Fi */}
            {mode === "wifi" && (
              <>
                <label className="utility-field">
                  {c.wifiSsidLabel}
                  <input
                    type="text"
                    value={ssid}
                    onChange={(e) => setSsid(e.target.value)}
                    placeholder={c.wifiSsidPlaceholder}
                    maxLength={100}
                    autoComplete="off"
                  />
                </label>
                <div className="utility-columns">
                  <CustomSelect
                    layout="stacked"
                    label={c.wifiSecurityLabel}
                    value={security}
                    onChange={(val) => setSecurity(val as typeof security)}
                    options={[...c.wifiSecurityOptions]}
                  />
                  {security !== "nopass" && (
                    <label className="utility-field">
                      {c.wifiPasswordLabel}
                      <div className={styles.inputGroup}>
                        <input
                          type={showPassword ? "text" : "password"}
                          value={wifiPassword}
                          onChange={(e) => setWifiPassword(e.target.value)}
                          placeholder={c.wifiPasswordPlaceholder}
                          maxLength={128}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          className={styles.inputAction}
                          onClick={() => setShowPassword(!showPassword)}
                          title={showPassword ? c.hidePassword : c.showPassword}
                        >
                          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </label>
                  )}
                </div>
                <label className="utility-check">
                  <Checkbox
                    checked={hidden}
                    onChange={(e) => setHidden(e.target.checked)}
                  />
                  {c.wifiHiddenLabel}
                </label>
                <p className="utility-hint">{c.wifiHint}</p>
              </>
            )}

            {/* 4. vCard (Contacts) */}
            {mode === "vcard" && (
              <>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.firstName}
                    <input
                      type="text"
                      value={vcard.firstName || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, firstName: e.target.value })
                      }
                      placeholder="John"
                    />
                  </label>
                  <label className="utility-field">
                    {c.lastName}
                    <input
                      type="text"
                      value={vcard.lastName || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, lastName: e.target.value })
                      }
                      placeholder="Doe"
                    />
                  </label>
                </div>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.organization}
                    <input
                      type="text"
                      value={vcard.organization || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, organization: e.target.value })
                      }
                      placeholder="Ramupod Tech"
                    />
                  </label>
                  <label className="utility-field">
                    {c.jobTitle}
                    <input
                      type="text"
                      value={vcard.title || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, title: e.target.value })
                      }
                      placeholder="Senior Software Engineer"
                    />
                  </label>
                </div>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.mobilePhone}
                    <input
                      type="tel"
                      value={vcard.phoneCell || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, phoneCell: e.target.value })
                      }
                      placeholder="+1 555 123 4567"
                    />
                  </label>
                  <label className="utility-field">
                    {c.workEmail}
                    <input
                      type="email"
                      value={vcard.email || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, email: e.target.value })
                      }
                      placeholder="john.doe@example.com"
                    />
                  </label>
                </div>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.websitePortfolio}
                    <input
                      type="text"
                      value={vcard.url || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, url: e.target.value })
                      }
                      placeholder="https://ramupod.com"
                    />
                  </label>
                  <label className="utility-field">
                    {c.cityState}
                    <input
                      type="text"
                      value={vcard.city || ""}
                      onChange={(e) =>
                        setVcard({ ...vcard, city: e.target.value })
                      }
                      placeholder="San Francisco, CA"
                    />
                  </label>
                </div>
                <label className="utility-field">
                  {c.shortNote}
                  <input
                    type="text"
                    value={vcard.note || ""}
                    onChange={(e) =>
                      setVcard({ ...vcard, note: e.target.value })
                    }
                    placeholder={c.shortNotePlaceholder}
                  />
                  <span className="utility-hint">{c.vcardHint}</span>
                </label>
              </>
            )}

            {/* 5. WhatsApp */}
            {mode === "whatsapp" && (
              <>
                <label className="utility-field">
                  {c.waNumberLabel}
                  <input
                    type="tel"
                    value={waPhone}
                    onChange={(e) => setWaPhone(e.target.value)}
                    placeholder={c.waNumberPlaceholder}
                  />
                  <span className="utility-hint">{c.waNumberHint}</span>
                </label>
                <label className="utility-field">
                  {c.waMessageLabel}
                  <textarea
                    value={waMessage}
                    onChange={(e) => setWaMessage(e.target.value)}
                    placeholder={c.waMessagePlaceholder}
                    rows={3}
                  />
                </label>
              </>
            )}

            {/* 6. Email */}
            {mode === "email" && (
              <>
                <label className="utility-field">
                  {c.emailToLabel}
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="support@ramupod.com"
                  />
                </label>
                <label className="utility-field">
                  {c.emailSubjectLabel}
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder={c.emailSubjectPlaceholder}
                  />
                </label>
                <label className="utility-field">
                  {c.emailBodyLabel}
                  <textarea
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    placeholder={c.emailBodyPlaceholder}
                    rows={3}
                  />
                </label>
              </>
            )}

            {/* 7. Phone */}
            {mode === "phone" && (
              <label className="utility-field">
                {c.phoneLabel}
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder={c.phonePlaceholder}
                />
                <span className="utility-hint">{c.phoneHint}</span>
              </label>
            )}

            {/* 8. SMS */}
            {mode === "sms" && (
              <>
                <label className="utility-field">
                  {c.smsPhoneLabel}
                  <input
                    type="tel"
                    value={smsPhone}
                    onChange={(e) => setSmsPhone(e.target.value)}
                    placeholder="+15551234567"
                  />
                </label>
                <label className="utility-field">
                  {c.smsBodyLabel}
                  <textarea
                    value={smsBody}
                    onChange={(e) => setSmsBody(e.target.value)}
                    placeholder="JOIN PROMO 2026"
                    rows={3}
                  />
                  <span className="utility-hint">{c.smsHint}</span>
                </label>
              </>
            )}

            {/* 9. Event / Calendar */}
            {mode === "event" && (
              <>
                <label className="utility-field">
                  {c.eventTitleLabel}
                  <input
                    type="text"
                    value={eventData.title}
                    onChange={(e) =>
                      setEventData({ ...eventData, title: e.target.value })
                    }
                    placeholder={c.eventTitlePlaceholder}
                  />
                </label>
                <label className="utility-field">
                  {c.eventLocationLabel}
                  <input
                    type="text"
                    value={eventData.location || ""}
                    onChange={(e) =>
                      setEventData({ ...eventData, location: e.target.value })
                    }
                    placeholder={c.eventLocationPlaceholder}
                  />
                </label>
                <div className="utility-columns">
                  <DatePicker
                    label={c.startDate}
                    value={eventData.start || ""}
                    onChange={(val) =>
                      setEventData({ ...eventData, start: val })
                    }
                  />
                  <DatePicker
                    label={c.endDate}
                    value={eventData.end || ""}
                    onChange={(val) =>
                      setEventData({ ...eventData, end: val })
                    }
                  />
                </div>
                <label className="utility-check">
                  <Checkbox
                    checked={eventData.allDay || false}
                    onChange={(e) =>
                      setEventData({ ...eventData, allDay: e.target.checked })
                    }
                  />
                  {c.allDayEvent}
                </label>
                <label className="utility-field">
                  {c.eventDescriptionLabel}
                  <textarea
                    value={eventData.description || ""}
                    onChange={(e) =>
                      setEventData({ ...eventData, description: e.target.value })
                    }
                    placeholder={c.eventDescriptionPlaceholder}
                    rows={2}
                  />
                  <span className="utility-hint">{c.eventHint}</span>
                </label>
              </>
            )}

            {/* 10. Geo (Location) */}
            {mode === "geo" && (
              <>
                <div className="utility-columns">
                  <label className="utility-field">
                    {c.latitude}
                    <input
                      type="text"
                      value={geoLat}
                      onChange={(e) => setGeoLat(e.target.value)}
                      placeholder="37.7749"
                    />
                  </label>
                  <label className="utility-field">
                    {c.longitude}
                    <input
                      type="text"
                      value={geoLng}
                      onChange={(e) => setGeoLng(e.target.value)}
                      placeholder="-122.4194"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className={styles.geoDetectBtn}
                  onClick={handleGetLocation}
                  disabled={geoLocating}
                >
                  <LocateFixed size={13} />
                  {geoLocating ? c.detecting : c.useCurrentLocation}
                </button>
                <p className="utility-hint">{c.geoHint}</p>
              </>
            )}

            {/* 11. Crypto */}
            {mode === "crypto" && (
              <>
                <div className="utility-columns">
                  <CustomSelect
                    layout="stacked"
                    label={c.coinType}
                    value={cryptoCoin}
                    onChange={(val) => setCryptoCoin(val as typeof cryptoCoin)}
                    options={[
                      { value: "BTC", label: "Bitcoin (BTC)" },
                      { value: "ETH", label: "Ethereum (ETH)" },
                      { value: "SOL", label: "Solana (SOL)" },
                    ]}
                  />
                  <label className="utility-field">
                    {c.amountOptional}
                    <NumberInput
                      value={cryptoAmount}
                      onChange={(e) => setCryptoAmount(e.target.value)}
                      placeholder="0.05"
                      step="any"
                    />
                  </label>
                </div>
                <label className="utility-field">
                  {c.walletAddress}
                  <input
                    type="text"
                    value={cryptoAddress}
                    onChange={(e) => setCryptoAddress(e.target.value)}
                    placeholder={c.walletPlaceholder}
                    spellCheck={false}
                  />
                  <span className="utility-hint">{c.cryptoHint}</span>
                </label>
              </>
            )}
          </section>

          {/* QR Code Styling & Export Customization */}
          <section className={styles.stylingCard} aria-label={c.appearanceAria}>
            <div className={styles.stylingHeader}>
              <h4>
                <Palette size={16} />
                {c.appearanceHeading}
              </h4>
            </div>

            <div className="utility-columns">
              {/* Foreground Color */}
              <div className="utility-field">
                <span>{c.fgLabel}</span>
                <div className={styles.swatchRow}>
                  {FG_SWATCH_COLORS.map((color, idx) => (
                    <button
                      key={color}
                      type="button"
                      title={c.fgLabels[idx]}
                      className={`${styles.swatchBtn} ${
                        fgColor.toLowerCase() === color.toLowerCase()
                          ? styles.swatchActive
                          : ""
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setFgColor(color)}
                    />
                  ))}
                  <div className={styles.colorPickerWrap}>
                    <input
                      type="color"
                      aria-label={c.fgCustomAria}
                      className={styles.colorInput}
                      value={fgColor.length === 7 ? fgColor : BRAND_COLORS.ink}
                      onChange={(e) => setFgColor(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Background Color */}
              <div className="utility-field">
                <span>{c.bgLabel}</span>
                <div className={styles.swatchRow}>
                  {BG_SWATCH_COLORS.map((color, idx) => {
                    const isTransparent = color === "#00000000";
                    return (
                      <button
                        key={color}
                        type="button"
                        title={c.bgLabels[idx]}
                        className={`${styles.swatchBtn} ${
                          bgColor === color ? styles.swatchActive : ""
                        }`}
                        style={{
                          backgroundColor: isTransparent ? BRAND_COLORS.surface : color,
                          backgroundImage: isTransparent
                            ? "linear-gradient(45deg, #bcbcbc 25%, transparent 25%), linear-gradient(-45deg, #bcbcbc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #bcbcbc 75%), linear-gradient(-45deg, transparent 75%, #bcbcbc 75%)"
                            : "none",
                          backgroundSize: "8px 8px",
                        }}
                        onClick={() => setBgColor(color)}
                      />
                    );
                  })}
                  <div className={styles.colorPickerWrap}>
                    <input
                      type="color"
                      aria-label={c.bgCustomAria}
                      className={styles.colorInput}
                      value={bgColor.length === 7 ? bgColor : BRAND_COLORS.surface}
                      onChange={(e) => setBgColor(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="utility-columns">
              <CustomSelect
                layout="stacked"
                label={c.resolutionLabel}
                value={String(size)}
                onChange={(val) => setSize(Number(val))}
                options={[...c.resolutionOptions]}
              />

              <CustomSelect
                layout="stacked"
                label={c.errorCorrectionLabel}
                value={level}
                onChange={(val) => setLevel(val as typeof level)}
                options={[...c.errorCorrectionOptions]}
              />
            </div>

            <CustomSelect
              layout="stacked"
              label={c.marginLabel}
              value={String(margin)}
              onChange={(val) => setMargin(Number(val))}
              options={[...c.marginOptions]}
            />
          </section>
        </div>

        {/* Right Column: Sticky Preview & Actions */}
        <div className={styles.previewCol}>
          <section className={styles.previewCard} aria-label={c.previewAria}>
            <div
              className={`${styles.qrContainer} ${
                bgColor === "#00000000" ? styles.transparentBg : ""
              }`}
            >
              {current ? (
                <img
                  src={current.png}
                  alt={c.previewAria}
                  className={styles.qrImage}
                />
              ) : (
                <div className={styles.emptyState}>
                  <QrCode size={48} strokeWidth={1.2} />
                  <p>
                    {payload
                      ? error || c.preparingPreview
                      : c.emptyPreview}
                  </p>
                </div>
              )}
            </div>

            {/* Main Action Buttons */}
            <div className={styles.previewActions}>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnPrimary}`}
                disabled={!current}
                onClick={handleDownloadPng}
              >
                <Download size={14} />
                {c.downloadPng}
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
                disabled={!current}
                onClick={handleDownloadSvg}
              >
                <Download size={14} />
                {c.downloadSvg}
              </button>
            </div>

            {/* Sub Action Buttons */}
            <div className={styles.previewSubActions}>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
                disabled={!current}
                onClick={handleCopyImage}
              >
                {copiedImage ? <Check size={14} /> : <Copy size={14} />}
                {copiedImage ? c.copied : c.copyImage}
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
                disabled={!payload}
                onClick={handleCopyPayload}
              >
                {copiedPayload ? <Check size={14} /> : <Copy size={14} />}
                {copiedPayload ? c.textCopied : c.copyText}
              </button>
            </div>

            <p className="utility-hint">{c.localNote}</p>
          </section>
        </div>
      </div>

      {/* Content Type Modal Dialog */}
      {isTypeModalOpen && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsTypeModalOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="type-modal-title"
        >
          <div className={styles.modalContainer}>
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderTitle}>
                <h3 id="type-modal-title">{c.modalTitle}</h3>
                <p>{c.modalSubtitle}</p>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setIsTypeModalOpen(false)}
                title={c.closeModalTitle}
                aria-label={c.closeModalAria}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              {c.types.map((item) => {
                const itemId = item.id as ContentType;
                const isSelected = mode === itemId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.modalTypeCard} ${
                      isSelected ? styles.modalTypeCardActive : ""
                    }`}
                    onClick={() => {
                      setMode(itemId);
                      setIsTypeModalOpen(false);
                      showSnackbar(c.snack.switchedTo.replace("{label}", item.label));
                    }}
                  >
                    <div className={styles.modalTypeIcon}>{TYPE_ICONS[itemId]}</div>
                    <div className={styles.modalTypeInfo}>
                      <h4 className={styles.modalTypeLabel}>{item.label}</h4>
                      <p className={styles.modalTypeDesc}>{item.description}</p>
                    </div>
                    {isSelected && (
                      <Check size={18} className={styles.modalTypeCheck} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
