"use client";

import { TextField } from "@/components/ui/text-field";
import { trackToolUsed } from "@/lib/browser/analytics";

import { useEffect, useRef, useState } from "react";
import {
  Binary,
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
import { inspectIpAnatomy, normalizeIp, isPrivateIp, type IpInfo } from "../lib/ip";
import { inspectDevice, type DeviceInfo } from "../lib/device";
import { inspectWebRtc, type RtcResult } from "../lib/webrtc";
import styles from "../styles.module.css";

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
  const { t } = useI18n();
  const c = t.ipInspector;
  const [visitor, setVisitor] = useState<IpInfo | null>(null);
  const [lookup, setLookup] = useState<IpInfo | null>(null);
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [query, setQuery] = useState("");
  const [recentLookups, setRecentLookups] = useState<string[]>([]);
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

  async function customLookup(explicitIp?: string) {
    lookupController.current?.abort();
    const controller = new AbortController();
    lookupController.current = controller;
    setLookup(null);
    setLookupError("");
    setLookupLoading(false);
    const raw = explicitIp ?? query;
    const ip = normalizeIp(raw);
    if (!ip) {
      setLookupError(c.invalidIpError);
      return;
    }
    if (explicitIp) setQuery(ip);
    setLookupLoading(true);
    try {
      const response = await fetch(`/api/ip-info?ip=${encodeURIComponent(ip)}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = (await response.json()) as IpInfo & { error?: string };
      if (!response.ok) throw new Error(data.error ?? c.lookupFailed);
      if (!controller.signal.aborted) {
        setLookup(data as IpInfo);
        setRecentLookups((prev) => [ip, ...prev.filter((item) => item !== ip)].slice(0, 5));
      }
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
  const anatomy = info?.ip ? inspectIpAnatomy(info.ip) : null;
  const visitorAnatomy = visitor?.ip ? inspectIpAnatomy(visitor.ip) : null;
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
          <span
            className={`${styles.environment} ${
              loading || !visitor?.ip
                ? styles.environmentMuted
                : localAddress
                  ? styles.environmentLocal
                  : ""
            }`}
          >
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
            <div style={{ minWidth: 0 }}>
              <p className={styles.ip}>{visitor?.ip ?? c.unavailableLocally}</p>
              {visitorAnatomy && (
                <div className={styles.ipPills}>
                  <span className={`${styles.ipTag} ${styles.ipTagAccent}`}>
                    {visitorAnatomy.version}
                  </span>
                  <span className={styles.ipTag}>{visitorAnatomy.scope}</span>
                  {visitor?.source && (
                    <span className={styles.ipTag}>{visitor.source}</span>
                  )}
                </div>
              )}
            </div>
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
        <TextField
          fieldClassName={styles.lookupField}
          id="ip-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="8.8.8.8 or 2606:4700:4700::1111"
          autoComplete="off"
          spellCheck={false}
          label={c.customLookupLabel}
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
        <div className={styles.sampleBar}>
          <span className={styles.sampleLabel}>{c.quickSamples}</span>
          {["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"].map((sampleIp) => (
            <button
              key={sampleIp}
              type="button"
              className={styles.sampleChip}
              onClick={() => void customLookup(sampleIp)}
            >
              {sampleIp}
            </button>
          ))}
          {recentLookups.length > 0 && (
            <>
              <span className={styles.sampleLabel} style={{ marginLeft: "6px" }}>
                {c.recentLookups}
              </span>
              {recentLookups.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={styles.sampleChip}
                  onClick={() => void customLookup(item)}
                >
                  {item}
                </button>
              ))}
            </>
          )}
        </div>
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
          ? c.showingCustom.replace("{ip}", lookup.ip ?? "")
          : c.showingYours.replace("{src}", visitor?.source ?? c.loading)}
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
        {anatomy && (
          <section className={styles.card}>
            <h2>
              <Binary size={18} /> {c.anatomyTitle}
            </h2>
            <Facts
              unavailableText={c.unavailable}
              yesText={c.yes}
              noText={c.no}
              items={[
                [c.ipVersion, anatomy.version],
                [c.ipScope, anatomy.scope],
                [c.binaryRepr, anatomy.binary],
                [c.hexRepr, anatomy.hex],
                [c.intOrExpanded, anatomy.integerOrExpanded],
                [c.mappedOrCompressed, anatomy.mappedIpv6OrCompressed],
              ]}
            />
          </section>
        )}
      </div>
    </div>
  );
}
