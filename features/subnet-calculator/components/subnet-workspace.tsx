"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Network } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { analyzeIpv4Cidr, compressIpv6, expandIpv6, splitCidr } from "../lib/subnet";
import s from "../styles.module.css";

const CIDR_PRESETS = ["192.168.1.0/24", "10.0.0.0/8", "172.16.0.0/16", "100.64.0.0/10"];

const IPV6_PRESETS = [
  "2001:0db8:0000:0000:0000:ff00:0042:8329",
  "2606:4700:4700::1111",
  "fe80::1",
  "::1",
];

export function SubnetWorkspace() {
  const { t } = useI18n();
  const copy = t.subnetCalculator;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [cidrInput, setCidrInput] = useState("192.168.1.0/24");
  const [splitPrefix, setSplitPrefix] = useState(26);
  const [ipv6Input, setIpv6Input] = useState("2001:0db8:0000:0000:0000:ff00:0042:8329");
  const [copiedVal, setCopiedVal] = useState("");

  const ipv4Result = useMemo(() => {
    try {
      return { data: analyzeIpv4Cidr(cidrInput), error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : copy.invalidCidr };
    }
  }, [cidrInput, copy.invalidCidr]);

  const splitResults = useMemo(() => {
    if (!ipv4Result.data) return { list: [], error: null };
    try {
      return { list: splitCidr(cidrInput, splitPrefix), error: null };
    } catch (err) {
      return { list: [], error: err instanceof Error ? err.message : copy.cannotSplit };
    }
  }, [cidrInput, splitPrefix, ipv4Result.data, copy.cannotSplit]);

  const ipv6Result = useMemo(() => {
    try {
      return {
        expanded: expandIpv6(ipv6Input),
        compressed: compressIpv6(ipv6Input),
        error: null,
      };
    } catch (err) {
      return {
        expanded: "",
        compressed: "",
        error: err instanceof Error ? err.message : copy.invalidIpv6,
      };
    }
  }, [ipv6Input, copy.invalidIpv6]);

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedVal(value);
      showSnackbar(value);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="subnet-calculator"
        icon={<Network size={22} />}
      />

      <section className={s.card}>
        <div className={s.cardHeader}>
          <span className={s.sectionPill}>IPv4 CIDR</span>
          <div className={s.presetRow}>
            {CIDR_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`${s.presetChip} ${cidrInput === preset ? s.presetChipActive : ""}`}
                onClick={() => {
                  setCidrInput(preset);
                  trackToolUsed("subnet-calculator");
                }}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className={s.row}>
          <TextField
            variant="basic"
            id="cidr-input"
            mono
            label={copy.ipv4Cidr}
            fieldClassName={s.cidrField}
            value={cidrInput}
            error={ipv4Result.error}
            onChange={(e) => {
              setCidrInput(e.target.value);
              trackToolUsed("subnet-calculator");
            }}
          />

          <TextField
            variant="basic"
            id="split-prefix"
            mono
            type="number"
            min={ipv4Result.data?.prefix ?? 0}
            max={32}
            label={copy.splitToPrefix.replace("{p}", String(splitPrefix))}
            fieldClassName={s.prefixField}
            value={splitPrefix}
            error={splitResults.error}
            onChange={(e) => setSplitPrefix(Number(e.target.value) || 24)}
          />
        </div>

        {ipv4Result.data && (
          <>
            {/* 32-bit Network vs Host Bit-Allocation Bar */}
            <div className={s.bitBarWrap}>
              <div className={s.bitLegend}>
                <div className={s.bitLegendGroup}>
                  <span className={s.bitLegendItem}>
                    <span className={s.bitDotNet} />
                    Network: /{ipv4Result.data.prefix} ({ipv4Result.data.prefix}b)
                  </span>
                  <span className={s.bitLegendItem}>
                    <span className={s.bitDotHost} />
                    Host: {32 - ipv4Result.data.prefix}b (
                    {ipv4Result.data.usableHosts.toLocaleString()} usable)
                  </span>
                </div>
                <span style={{ fontFamily: "var(--font-code)" }}>
                  {ipv4Result.data.binaryIp}
                </span>
              </div>
              <div
                className={s.bitTrack}
                role="img"
                aria-label={`Network ${ipv4Result.data.prefix} bits, Host ${32 - ipv4Result.data.prefix} bits`}
              >
                <div
                  className={s.bitNet}
                  style={{ width: `${(ipv4Result.data.prefix / 32) * 100}%` }}
                />
                <div
                  className={s.bitHost}
                  style={{ width: `${((32 - ipv4Result.data.prefix) / 32) * 100}%` }}
                />
              </div>
            </div>

            <div className={s.statsGrid}>
              {[
                [copy.networkAddress, ipv4Result.data.networkAddress],
                [copy.broadcastAddress, ipv4Result.data.broadcastAddress],
                [copy.subnetMask, ipv4Result.data.netmask],
                [copy.wildcardMask, ipv4Result.data.wildcardMask],
                [
                  copy.usableHostRange,
                  `${ipv4Result.data.firstHost} - ${ipv4Result.data.lastHost}`,
                ],
                [
                  copy.usableHostsTotal,
                  `${ipv4Result.data.usableHosts.toLocaleString()} / ${ipv4Result.data.totalAddresses.toLocaleString()}`,
                ],
                [
                  copy.classScope,
                  copy.classLabel
                    .replace("{cls}", ipv4Result.data.ipClass)
                    .replace(
                      "{scope}",
                      ipv4Result.data.isPrivate ? copy.scopePrivate : copy.scopePublic
                    ),
                ],
                [copy.binaryMask, ipv4Result.data.binaryMask],
              ].map(([label, val]) => (
                <div key={label} className={s.statBox}>
                  <div className={s.statTop}>
                    <span className={s.statLabel}>{label}</span>
                    <button
                      type="button"
                      className={s.copyBtn}
                      onClick={() => void handleCopy(val)}
                      aria-label={`Copy ${label}`}
                      title={`Copy ${label}`}
                    >
                      {copiedVal === val ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                  <div className={s.statValue}>{val}</div>
                </div>
              ))}
            </div>

            {splitResults.list.length > 0 && (
              <>
                <div className={s.splitMeta}>
                  <span>
                    /{ipv4Result.data.prefix} → /{splitPrefix} ({splitResults.list.length}{" "}
                    subnets)
                  </span>
                </div>
                <div className={s.tableWrap}>
                  <table className={s.table}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>{copy.subnetCidr}</th>
                        <th>{copy.usableRange}</th>
                        <th>{copy.broadcast}</th>
                        <th>{copy.usableHosts}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {splitResults.list.slice(0, 64).map((sub, i) => (
                        <tr
                          key={sub.cidr}
                          className={s.tableRowClick}
                          onClick={() => void handleCopy(sub.cidr)}
                          title={sub.cidr}
                        >
                          <td>{i + 1}</td>
                          <td>{sub.cidr}</td>
                          <td>
                            {sub.firstHost} - {sub.lastHost}
                          </td>
                          <td>{sub.broadcastAddress}</td>
                          <td>{sub.usableHosts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </section>

      <section className={s.card}>
        <div className={s.cardHeader}>
          <span className={`${s.sectionPill} ${s.sectionPillLilac}`}>IPv6</span>
          <div className={s.presetRow}>
            {IPV6_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`${s.presetChip} ${ipv6Input === preset ? s.presetChipActive : ""}`}
                onClick={() => setIpv6Input(preset)}
              >
                {preset.length > 22 ? `${preset.slice(0, 14)}…` : preset}
              </button>
            ))}
          </div>
        </div>

        <TextField
          variant="basic"
          id="ipv6-input"
          mono
          label={copy.ipv6ExpandCompress}
          value={ipv6Input}
          error={ipv6Result.error}
          onChange={(e) => setIpv6Input(e.target.value)}
        />

        {!ipv6Result.error && (
          <div className={s.statsGrid}>
            <div className={s.statBox}>
              <div className={s.statTop}>
                <span className={s.statLabel}>{copy.compressed}</span>
                <button
                  type="button"
                  className={s.copyBtn}
                  onClick={() => void handleCopy(ipv6Result.compressed)}
                  aria-label={`Copy ${copy.compressed}`}
                  title={`Copy ${copy.compressed}`}
                >
                  {copiedVal === ipv6Result.compressed ? (
                    <Check size={13} />
                  ) : (
                    <Copy size={13} />
                  )}
                </button>
              </div>
              <div className={s.statValue}>{ipv6Result.compressed}</div>
            </div>
            <div className={s.statBox}>
              <div className={s.statTop}>
                <span className={s.statLabel}>{copy.expanded}</span>
                <button
                  type="button"
                  className={s.copyBtn}
                  onClick={() => void handleCopy(ipv6Result.expanded)}
                  aria-label={`Copy ${copy.expanded}`}
                  title={`Copy ${copy.expanded}`}
                >
                  {copiedVal === ipv6Result.expanded ? (
                    <Check size={13} />
                  ) : (
                    <Copy size={13} />
                  )}
                </button>
              </div>
              <div className={s.statValue}>{ipv6Result.expanded}</div>
            </div>
          </div>
        )}
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
