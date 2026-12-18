"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  ArrowUpRight,
  Bug,
  Check,
  Download,
  Heart,
  Lightbulb,
  Mail,
  ScanLine,
  Share2,
} from "lucide-react";
import { FeedbackDialogs, type FeedbackKind } from "@/components/layout/feedback-dialogs";
import { ActionButton } from "@/components/ui/action-button";
import { CurrencyTextField } from "@/components/ui/currency-text-field";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { orderSupportProviders, type SupportProvider } from "@/config/support";
import { trackSupportEvent } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import styles from "./support.module.css";

const mascotAssets = {
  love: "/mascot/ramu-love.webp",
  grateful: "/mascot/ramu-graetful.webp",
  snack: "/mascot/ramu-snack.webp",
  coffee: "/mascot/ramu-coffe.webp",
  meal: "/mascot/ramu-meal.webp",
} as const;
type MascotAssetKey = keyof typeof mascotAssets;

const suggestions = {
  snack: { amount: 5000, mascot: "snack" },
  coffee: { amount: 15000, mascot: "coffee" },
  meal: { amount: 50000, mascot: "meal" },
  custom: { amount: null, mascot: "grateful" },
} as const satisfies Record<string, { amount: number | null; mascot: MascotAssetKey }>;

type Suggestion = keyof typeof suggestions;
const maxCustomAmount = 10_000_000;
const impactIds = ["hosting", "maintenance", "newTools"] as const;
type ImpactId = (typeof impactIds)[number];

function TreatIllustration({ id }: { id: Suggestion }) {
  switch (id) {
    case "snack":
      return (
        <svg
          className={styles.choiceIllustration}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M16 4.5C9.65 4.5 4.5 9.65 4.5 16S9.65 27.5 16 27.5 27.5 22.35 27.5 16c0-1.15-.17-2.26-.48-3.3-.97.3-2.06.05-2.82-.7-.75-.76-1-1.85-.7-2.82A11.45 11.45 0 0 0 16 4.5Z"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="1.7" fill="var(--ink)" />
          <circle cx="19.5" cy="17.5" r="1.9" fill="var(--ink)" />
          <circle cx="12.5" cy="20.5" r="1.6" fill="var(--ink)" />
          <path
            d="m10 15 1.4.6M17.5 10.5l-.9 1.2"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle
            cx="25.5"
            cy="6.5"
            r="1.5"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.2"
          />
          <circle cx="29" cy="10" r="0.9" fill="currentColor" />
        </svg>
      );
    case "coffee":
      return (
        <svg
          className={styles.choiceIllustration}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M11.5 8c-1.5-1.8 1.9-2.6.7-4.6M17.5 7.5c-1.3-1.7 1.9-2.6.8-4.4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M5 26.5h20"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M7 11.5h15v8.5a6.5 6.5 0 0 1-6.5 6.5h-2A6.5 6.5 0 0 1 7 20v-8.5Z"
            fill="var(--white)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M22 13h2.2a2.8 2.8 0 0 1 0 5.6H22"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M14.5 21s-3.2-1.9-3.2-3.7a1.8 1.8 0 0 1 3.2-.9 1.8 1.8 0 0 1 3.2.9c0 1.8-3.2 3.7-3.2 3.7Z"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.4"
          />
        </svg>
      );
    case "meal":
      return (
        <svg
          className={styles.choiceIllustration}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 15.5h24c0 6.1-5.4 11-12 11s-12-4.9-12-11Z"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M8 15.5a7 7 0 0 1 14 0"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <circle
            cx="21"
            cy="12.4"
            r="3.1"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.4"
          />
          <path
            d="M11 26.5h10M8.7 19.4a7.5 7.5 0 0 0 2.3 2.5"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M10 6l-1-1.5M15 5V3.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case "custom":
      return (
        <svg
          className={styles.choiceIllustration}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M16 27s-10-5.8-10-12.2a5.8 5.8 0 0 1 10-4 5.8 5.8 0 0 1 10 4C26 21.2 16 27 16 27Z"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M10 15a2.1 2.1 0 0 1 2.1-2.1"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M25.5 3v5M23 5.5h5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle
            cx="6.5"
            cy="5.5"
            r="1.6"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.4"
          />
        </svg>
      );
  }
}

function ImpactIllustration({ id }: { id: ImpactId }) {
  switch (id) {
    case "hosting":
      return (
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M14 5.5a6 6 0 0 0-3.6 10.8c.7.55 1.1 1.35 1.1 2.2v1h5v-1c0-.85.4-1.65 1.1-2.2A6 6 0 0 0 14 5.5Z"
            fill="var(--white)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M11.8 22.5h4.4M12.5 2.5V3.5M6.2 6.2l.8.8M21.8 6.2l-.8.8"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="14" cy="11.5" r="2" fill="var(--palette-orange)" />
        </svg>
      );
    case "maintenance":
      return (
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M18.8 5.2a4.6 4.6 0 0 0-5.7 5.8L6.4 17.7a2.1 2.1 0 1 0 3 3l6.7-6.7a4.6 4.6 0 0 0 5.8-5.7l-2.6 2.6-2.8-2.8 2.3-2.9Z"
            fill="var(--white)"
            stroke="var(--ink)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle
            cx="20.5"
            cy="20.5"
            r="2.2"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.4"
          />
        </svg>
      );
    case "newTools":
      return (
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <rect
            x="5"
            y="14"
            width="8"
            height="8"
            rx="2"
            fill="var(--white)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="15"
            y="14"
            width="8"
            height="8"
            rx="2"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
          <rect
            x="10"
            y="5.5"
            width="8"
            height="8"
            rx="2"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="1.8"
          />
        </svg>
      );
  }
}

function CommunityIllustration() {
  return (
    <div className={styles.otherArt} aria-hidden="true">
      <svg viewBox="0 0 220 124" fill="none">
        <path
          d="M52 64 110 34 166 66 110 94Z"
          stroke="var(--outline)"
          strokeWidth="1.7"
          strokeDasharray="4 4"
        />
        <rect
          x="26"
          y="40"
          width="46"
          height="46"
          rx="14"
          fill="var(--palette-lime)"
          stroke="var(--ink)"
          strokeWidth="1.8"
        />
        <circle
          cx="49"
          cy="63"
          r="9"
          fill="var(--white)"
          stroke="var(--ink)"
          strokeWidth="1.7"
        />
        <rect
          x="87"
          y="14"
          width="46"
          height="42"
          rx="13"
          fill="var(--palette-lilac)"
          stroke="var(--ink)"
          strokeWidth="1.8"
        />
        <path
          d="M110 43.5s-7.5-4.7-7.5-10.1a4.3 4.3 0 0 1 7.5-2.9 4.3 4.3 0 0 1 7.5 2.9c0 5.4-7.5 10.1-7.5 10.1Z"
          fill="var(--white)"
          stroke="var(--ink)"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <rect
          x="146"
          y="43"
          width="46"
          height="44"
          rx="14"
          fill="var(--palette-green)"
          stroke="var(--ink)"
          strokeWidth="1.8"
        />
        <path
          d="M161 65h16M169 57v16"
          stroke="var(--ink)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect
          x="89"
          y="74"
          width="42"
          height="36"
          rx="12"
          fill="var(--palette-orange)"
          stroke="var(--ink)"
          strokeWidth="1.8"
        />
        <path
          d="M104 92l4 4 8-8"
          stroke="var(--ink)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function PaymentMethod({
  provider,
  isPrimary,
  selectedAmount,
  react,
  qrisOpen,
  onQrisOpen,
  onQrisClose,
}: {
  provider: SupportProvider;
  isPrimary: boolean;
  selectedAmount: string;
  react: () => void;
  qrisOpen: boolean;
  onQrisOpen: () => void;
  onQrisClose: () => void;
}) {
  const { t } = useI18n();
  const copy = t.support;
  const [imageStatus, setImageStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const qr = provider.kind === "static-qr";
  const { id, destination } = provider;

  return (
    <li
      className={`${styles.method} ${isPrimary ? styles.methodPrimary : styles.methodSecondary}`}
    >
      <div className={styles.methodRow}>
        <div className={styles.providerMark} data-provider={id}>
          <Image src={provider.logo} alt="" width={64} height={40} unoptimized />
        </div>
        <div className={styles.methodCopy}>
          <h3>{provider.name}</h3>
          <p>{copy.methods[id].description}</p>
        </div>
        {qr ? (
          <ActionButton
            size="sm"
            variant={isPrimary ? "primary" : "secondary"}
            className={`${styles.methodAction} ${isPrimary ? styles.primaryAction : styles.secondaryAction}`}
            aria-haspopup="dialog"
            onClick={onQrisOpen}
          >
            {destination ? copy.methods.qris.action : copy.previewQris}
          </ActionButton>
        ) : destination ? (
          <a
            className={`${styles.methodAction} ${isPrimary ? styles.primaryLinkAction : styles.secondaryLinkAction}`}
            href={destination}
            target="_blank"
            rel="noopener noreferrer"
            aria-describedby="support-external-note"
            onClick={() => {
              react();
              trackSupportEvent("support_method_selected", { support_provider: id });
              trackSupportEvent("support_external_link_clicked", {
                support_provider: id,
              });
            }}
          >
            <span>{copy.methods[id].action}</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        ) : (
          <span className={styles.previewLabel}>{copy.previewLabel}</span>
        )}
      </div>
      {qr && (
        <ModalDialog
          open={qrisOpen}
          onClose={() => {
            setImageStatus("loading");
            onQrisClose();
          }}
          title="QRIS"
          maxWidth={720}
          footer={
            destination && imageStatus === "ready" ? (
              <a
                className={styles.linkAction}
                href={destination}
                download
                onClick={() => trackSupportEvent("support_qris_downloaded")}
              >
                <Download size={16} aria-hidden="true" /> {copy.saveQris}
              </a>
            ) : undefined
          }
        >
          <div className={styles.qrisPanel} data-image-error={imageStatus === "error"}>
            {destination && imageStatus !== "error" && (
              // Retain the original payment image, its aspect ratio, and quiet zone.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className={styles.qrImage}
                src={destination}
                alt={copy.qrisAlt}
                onLoad={() => {
                  setImageStatus("ready");
                  trackSupportEvent("support_qris_viewed");
                }}
                onError={() => setImageStatus("error")}
              />
            )}
            {!destination && (
              <div className={styles.qrisPlaceholder}>
                <ScanLine size={22} aria-hidden="true" /> {copy.qrisPreviewLabel}
              </div>
            )}
            <div>
              {provider.merchantName && (
                <p>
                  <strong>{copy.merchant} </strong>
                  {provider.merchantName}
                </p>
              )}
              {selectedAmount && (
                <p className={styles.qrisAmount} aria-live="polite">
                  <strong>{copy.suggested} </strong>
                  {selectedAmount}
                </p>
              )}
              <ol>
                {copy.qrisSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {!destination && <p>{copy.qrisPlaceholder}</p>}
              {destination && imageStatus === "error" && (
                <p role="status">{copy.qrisError}</p>
              )}
            </div>
          </div>
        </ModalDialog>
      )}
    </li>
  );
}

export function SupportExperience({
  providers,
  homeUrl,
  email,
}: {
  providers: SupportProvider[];
  homeUrl?: string;
  email: string;
}) {
  const { t, locale } = useI18n();
  const copy = t.support;
  const [suggestion, setSuggestion] = useState<Suggestion>();
  const [feedbackKind, setFeedbackKind] = useState<FeedbackKind | null>(null);
  const choices = useRef<HTMLDivElement>(null);
  const customInput = useRef<HTMLInputElement>(null);
  const mascotStage = useRef<HTMLDivElement>(null);
  const shareTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [custom, setCustom] = useState(0);
  const [invalidEntry, setInvalidEntry] = useState(false);
  const [qrisOpen, setQrisOpen] = useState(false);
  const [justShared, setJustShared] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const [manualLink, setManualLink] = useState("");

  const orderedProviders = useMemo(
    () => orderSupportProviders(providers, locale),
    [providers, locale]
  );

  const currency = useMemo(
    () =>
      new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-ID", {
        style: "currency",
        currency: "IDR",
        currencyDisplay: "narrowSymbol",
        maximumFractionDigits: 0,
      }),
    [locale]
  );

  const invalidCustom =
    suggestion === "custom" && (invalidEntry || custom > maxCustomAmount);
  const amount =
    suggestion === "custom"
      ? invalidCustom
        ? null
        : custom
      : suggestion && suggestions[suggestion].amount;

  const qrisProvider = orderedProviders.find(({ id }) => id === "qris");
  const hasQr = Boolean(qrisProvider);
  const hasExternal = orderedProviders.some(
    ({ kind, destination }) => kind === "external" && destination
  );

  const activeMascot: MascotAssetKey = suggestion
    ? suggestions[suggestion].mascot
    : "love";
  const mascotAlt = suggestion ? copy.mascotTreatAlt[suggestion] : copy.mascotAlt;
  const bubbleKey = suggestion ?? "default";
  const bubbleText = copy.speechBubbles[bubbleKey];

  function react() {
    const stage = mascotStage.current;
    if (!stage || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    stage.getAnimations().forEach((animation) => animation.cancel());
    stage.animate(
      [
        { transform: "translateY(0) scale(1)" },
        { transform: "translateY(-7px) scale(1.025)", offset: 0.42 },
        { transform: "translateY(0) scale(1)" },
      ],
      { duration: 360, easing: "cubic-bezier(0.22, 1.25, 0.36, 1)" }
    );
  }

  useEffect(() => {
    const timer = shareTimer;
    return () => clearTimeout(timer.current);
  }, []);

  function openQris() {
    if (!qrisProvider || qrisOpen) return;
    setQrisOpen(true);
    react();
    if (qrisProvider.destination) {
      trackSupportEvent("support_method_selected", { support_provider: qrisProvider.id });
    }
  }

  function clearSuggestion() {
    if (!suggestion) return;
    setSuggestion(undefined);
    setCustom(0);
    setInvalidEntry(false);
  }

  function toggleSuggestion(id: Suggestion) {
    if (suggestion === id) {
      clearSuggestion();
      return;
    }
    if (id === "custom") {
      flushSync(() => {
        setSuggestion("custom");
        setInvalidEntry(false);
      });
      customInput.current?.focus();
    } else {
      setSuggestion(id);
      setInvalidEntry(false);
    }
    trackSupportEvent("support_amount_selected", { suggestion: id });
  }

  function markShared(message: string) {
    clearTimeout(shareTimer.current);
    setJustShared(true);
    setShareStatus(message);
    react();
    shareTimer.current = setTimeout(() => setJustShared(false), 2400);
  }

  async function share() {
    const url = homeUrl ?? new URL("/", window.location.origin).href;
    setShareStatus("");
    setManualLink("");
    setJustShared(false);
    trackSupportEvent("support_share_clicked");
    if (navigator.share) {
      try {
        await navigator.share({ title: "Ramupod", url });
        markShared(copy.copied);
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      markShared(copy.copied);
    } catch {
      setManualLink(url);
      setShareStatus(copy.copyManually);
    }
  }

  const subject = (value: string) =>
    `mailto:${email}?subject=${encodeURIComponent(value)}`;

  return (
    <div className={`page-width ${styles.page}`}>
      <div className={styles.top} data-payments={orderedProviders.length > 0}>
        <section className={styles.hero} aria-labelledby="support-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>
              <Heart size={14} aria-hidden="true" />
              {copy.title}
            </p>
            <h1 id="support-title">{copy.headline}</h1>
            <p className={styles.lead}>
              {orderedProviders.length ? copy.lead : copy.leadWithoutPayments}
            </p>
            <p className={styles.trust}>
              <span className={styles.trustBadge} aria-hidden="true">
                <Heart size={13} />
              </span>
              <span>{copy.trust}</span>
            </p>
          </div>
          <div className={styles.art} data-state={bubbleKey}>
            <span
              className={`${styles.artAccent} ${styles.artAccentPink}`}
              aria-hidden="true"
            />
            <span
              className={`${styles.artAccent} ${styles.artAccentGreen}`}
              aria-hidden="true"
            />
            <div className={styles.mascotStage} ref={mascotStage}>
              <div className={styles.mascotMotion}>
                {(Object.keys(mascotAssets) as MascotAssetKey[]).map((key) => {
                  const isActive = activeMascot === key;
                  return (
                    <div
                      key={key}
                      className={styles.mascotLayer}
                      data-active={isActive}
                      aria-hidden={!isActive}
                    >
                      <Image
                        src={mascotAssets[key]}
                        alt={isActive ? mascotAlt : ""}
                        width={1728}
                        height={2304}
                        loading="eager"
                        unoptimized
                      />
                    </div>
                  );
                })}
              </div>
            </div>
            <div className={styles.bubbleSlot} aria-live="polite" aria-atomic="true">
              <div key={bubbleKey} className={styles.speechBubble}>
                <p>{bubbleText}</p>
              </div>
            </div>
          </div>
        </section>

        {orderedProviders.length > 0 && (
          <div className={styles.payment}>
            <fieldset className={styles.amounts} aria-describedby="support-amount-note">
              <legend>{copy.amountTitle}</legend>
              <div className={styles.choices} ref={choices}>
                {(Object.keys(suggestions) as Suggestion[]).map((id) => {
                  const { amount: presetAmount } = suggestions[id];
                  const isSelected = suggestion === id;
                  const primaryText = presetAmount
                    ? currency.format(presetAmount)
                    : copy.amounts.custom;
                  const secondaryText = presetAmount ? copy.amounts[id] : copy.customHint;

                  return (
                    <button
                      key={id}
                      type="button"
                      className={styles.choice}
                      data-treat={id}
                      aria-pressed={isSelected}
                      onClick={() => toggleSuggestion(id)}
                    >
                      <TreatIllustration id={id} />
                      <Check
                        className={styles.choiceCheck}
                        size={18}
                        aria-hidden="true"
                      />
                      <strong className={styles.choicePrimary}>{primaryText}</strong>
                      <span className={styles.choiceSecondary}>{secondaryText}</span>
                    </button>
                  );
                })}
              </div>

              {suggestion === "custom" && (
                <div className={styles.customPanel}>
                  <label htmlFor="support-custom-amount" className={styles.customLabel}>
                    {copy.customLabel}
                  </label>
                  <CurrencyTextField
                    id="support-custom-amount"
                    ref={customInput}
                    aria-invalid={invalidCustom}
                    aria-describedby={invalidCustom ? "support-amount-error" : undefined}
                    className={styles.customAmount}
                    currency="IDR"
                    locale={currency.resolvedOptions().locale}
                    decimals={0}
                    prefixSymbol
                    variant="inline"
                    mono={false}
                    groupWholeDigitsOnChange
                    enterKeyHint={hasQr ? "go" : undefined}
                    value={custom}
                    onValueChange={(value) => {
                      setCustom(value);
                      setInvalidEntry(false);
                    }}
                    onInvalidWholeInput={() => setInvalidEntry(true)}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" || event.nativeEvent.isComposing) {
                        return;
                      }
                      event.preventDefault();
                      if (!custom || invalidCustom) {
                        setInvalidEntry(true);
                        return;
                      }
                      openQris();
                    }}
                  />
                </div>
              )}

              {invalidCustom && (
                <p className={styles.amountError} id="support-amount-error" role="status">
                  {copy.invalidAmount.replace("{max}", currency.format(maxCustomAmount))}
                </p>
              )}

              <div className={styles.choiceDetails}>
                <p id="support-amount-note">{copy.amountHint}</p>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  className={styles.clearSelection}
                  disabled={!suggestion}
                  onClick={() => {
                    choices.current
                      ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
                      ?.focus();
                    clearSuggestion();
                  }}
                >
                  {copy.clearAmount}
                </ActionButton>
              </div>
            </fieldset>

            <section className={styles.paymentSection} aria-labelledby="support-payment">
              <h2 id="support-payment">{copy.paymentTitle}</h2>
              <ul className={styles.methods}>
                {orderedProviders.map((provider, index) => (
                  <PaymentMethod
                    key={provider.id}
                    provider={provider}
                    isPrimary={index === 0}
                    react={react}
                    qrisOpen={qrisOpen}
                    onQrisOpen={openQris}
                    onQrisClose={() => setQrisOpen(false)}
                    selectedAmount={amount ? currency.format(amount) : ""}
                  />
                ))}
              </ul>
              {hasExternal && (
                <p className={styles.paymentNote} id="support-external-note">
                  {copy.externalAmountNote}
                </p>
              )}
            </section>
          </div>
        )}
      </div>

      {orderedProviders.length > 0 && (
        <section className={styles.impact} aria-labelledby="support-impact">
          <h2 id="support-impact">{copy.impactTitle}</h2>
          <ul>
            {impactIds.map((id) => {
              const item = copy.impact[id];
              return (
                <li key={id} data-impact={id}>
                  <span className={styles.impactIcon} aria-hidden="true">
                    <ImpactIllustration id={id} />
                  </span>
                  <div className={styles.impactBody}>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className={styles.other} aria-labelledby="support-other">
        <div className={styles.otherContent}>
          <h2 id="support-other">{copy.otherTitle}</h2>
          <p>{copy.otherDescription}</p>
          <div className={styles.otherLinks}>
            <ActionButton
              success={justShared}
              className={styles.shareButton}
              onClick={() => void share()}
            >
              {justShared ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Share2 size={16} aria-hidden="true" />
              )}
              {copy.share}
            </ActionButton>
            <button
              type="button"
              className={styles.linkAction}
              aria-haspopup="dialog"
              onClick={() => setFeedbackKind("suggestion")}
            >
              <Lightbulb size={16} aria-hidden="true" /> {copy.suggest}
            </button>
            <button
              type="button"
              className={styles.linkAction}
              aria-haspopup="dialog"
              onClick={() => setFeedbackKind("issue")}
            >
              <Bug size={16} aria-hidden="true" /> {copy.issue}
            </button>
            <a className={styles.linkAction} href={subject(copy.feedback)}>
              <Mail size={16} aria-hidden="true" /> {copy.feedback}
            </a>
          </div>
          <p role="status" className={styles.shareStatus} data-shared={justShared}>
            {shareStatus}
          </p>
          {manualLink && (
            <input
              className={styles.manualLink}
              type="url"
              readOnly
              aria-label={copy.manualLink}
              value={manualLink}
              onFocus={(event) => event.currentTarget.select()}
            />
          )}
        </div>
        <CommunityIllustration />
      </section>
      <FeedbackDialogs
        activeKind={feedbackKind}
        onDismiss={(kind) =>
          setFeedbackKind((current) => (current === kind ? null : current))
        }
      />
    </div>
  );
}
