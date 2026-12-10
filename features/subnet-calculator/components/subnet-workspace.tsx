"use client";

import React, { useMemo, useState } from "react";
import { Network } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { analyzeIpv4Cidr, compressIpv6, expandIpv6, splitCidr } from "../lib/subnet";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    invalidCidr: "Invalid CIDR",
    cannotSplit: "Cannot split",
    invalidIpv6: "Invalid IPv6",
    title: "Subnet, CIDR & IPv6 Calculator",
    ipv4Cidr: "IPv4 Address / CIDR",
    splitToPrefix: (p: number) => `Split to Prefix (/${p})`,
    networkAddress: "Network Address",
    broadcastAddress: "Broadcast Address",
    subnetMask: "Subnet Mask",
    wildcardMask: "Wildcard Mask",
    usableHostRange: "Usable Host Range",
    usableHostsTotal: "Usable Hosts / Total",
    classScope: "Class & Scope",
    classLabel: (cls: string, isPrivate: boolean) =>
      `Class ${cls} (${isPrivate ? "Private" : "Public"})`,
    binaryMask: "Binary Mask",
    subnetCidr: "Subnet CIDR",
    usableRange: "Usable Range",
    broadcast: "Broadcast",
    usableHosts: "Usable Hosts",
    ipv6ExpandCompress: "IPv6 Expand & Compress",
    compressed: "Compressed",
    expanded: "Expanded",
  },
  id: {
    invalidCidr: "CIDR tidak valid",
    cannotSplit: "Tidak dapat memecah subnet",
    invalidIpv6: "IPv6 tidak valid",
    title: "Kalkulator Subnet, CIDR & IPv6",
    ipv4Cidr: "Alamat IPv4 / CIDR",
    splitToPrefix: (p: number) => `Pecah ke Prefix (/${p})`,
    networkAddress: "Alamat Jaringan (Network)",
    broadcastAddress: "Alamat Broadcast",
    subnetMask: "Subnet Mask",
    wildcardMask: "Wildcard Mask",
    usableHostRange: "Rentang Host Aktif",
    usableHostsTotal: "Host Aktif / Total",
    classScope: "Kelas & Cakupan",
    classLabel: (cls: string, isPrivate: boolean) =>
      `Kelas ${cls} (${isPrivate ? "Privat" : "Publik"})`,
    binaryMask: "Mask Biner",
    subnetCidr: "CIDR Subnet",
    usableRange: "Rentang Aktif",
    broadcast: "Broadcast",
    usableHosts: "Host Aktif",
    ipv6ExpandCompress: "Ekspansi & Kompresi IPv6",
    compressed: "Terkompresi",
    expanded: "Terbuka Penuh",
  },
} as const;

export function SubnetWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [cidrInput, setCidrInput] = useState("192.168.1.0/24");
  const [splitPrefix, setSplitPrefix] = useState(26);
  const [ipv6Input, setIpv6Input] = useState("2001:0db8:0000:0000:0000:ff00:0042:8329");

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
      return { expanded: "", compressed: "", error: err instanceof Error ? err.message : copy.invalidIpv6 };
    }
  }, [ipv6Input, copy.invalidIpv6]);

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="subnet-calculator"
        icon={<Network size={22} />}
      />

      <section className={s.card}>
        <div className={s.row}>
          <div className={s.field}>
            <label className={s.label} htmlFor="cidr-input">
              {copy.ipv4Cidr}
            </label>
            <input
              id="cidr-input"
              className={s.input}
              value={cidrInput}
              onChange={(e) => {
                setCidrInput(e.target.value);
                trackToolUsed("subnet-calculator");
              }}
            />
          </div>

          <div className={s.field} style={{ maxWidth: 180 }}>
            <label className={s.label} htmlFor="split-prefix">
              {copy.splitToPrefix(splitPrefix)}
            </label>
            <input
              id="split-prefix"
              type="number"
              min={ipv4Result.data?.prefix ?? 0}
              max={32}
              className={s.input}
              value={splitPrefix}
              onChange={(e) => setSplitPrefix(Number(e.target.value) || 24)}
            />
          </div>
        </div>

        {ipv4Result.error && (
          <p style={{ color: "var(--error)", fontSize: "0.84rem", margin: 0 }}>{ipv4Result.error}</p>
        )}

        {ipv4Result.data && (
          <>
            <div className={s.statsGrid}>
              {[
                [copy.networkAddress, ipv4Result.data.networkAddress],
                [copy.broadcastAddress, ipv4Result.data.broadcastAddress],
                [copy.subnetMask, ipv4Result.data.netmask],
                [copy.wildcardMask, ipv4Result.data.wildcardMask],
                [copy.usableHostRange, `${ipv4Result.data.firstHost} - ${ipv4Result.data.lastHost}`],
                [copy.usableHostsTotal, `${ipv4Result.data.usableHosts.toLocaleString()} / ${ipv4Result.data.totalAddresses.toLocaleString()}`],
                [copy.classScope, copy.classLabel(ipv4Result.data.ipClass, ipv4Result.data.isPrivate)],
                [copy.binaryMask, ipv4Result.data.binaryMask],
              ].map(([label, val]) => (
                <div key={label} className={s.statBox}>
                  <div className={s.statLabel}>{label}</div>
                  <div className={s.statValue}>{val}</div>
                </div>
              ))}
            </div>

            {splitResults.error ? (
              <p style={{ color: "var(--muted)", fontSize: "0.82rem", margin: 0 }}>{splitResults.error}</p>
            ) : (
              splitResults.list.length > 0 && (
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
                        <tr key={sub.cidr}>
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
              )
            )}
          </>
        )}
      </section>

      <section className={s.card}>
        <div className={s.field}>
          <label className={s.label} htmlFor="ipv6-input">
            {copy.ipv6ExpandCompress}
          </label>
          <input
            id="ipv6-input"
            className={s.input}
            value={ipv6Input}
            onChange={(e) => setIpv6Input(e.target.value)}
          />
        </div>
        {ipv6Result.error ? (
          <p style={{ color: "var(--error)", fontSize: "0.84rem", margin: 0 }}>{ipv6Result.error}</p>
        ) : (
          <div className={s.statsGrid}>
            <div className={s.statBox}>
              <div className={s.statLabel}>{copy.compressed}</div>
              <div className={s.statValue}>{ipv6Result.compressed}</div>
            </div>
            <div className={s.statBox}>
              <div className={s.statLabel}>{copy.expanded}</div>
              <div className={s.statValue}>{ipv6Result.expanded}</div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
