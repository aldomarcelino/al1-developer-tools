"use client";
import { useState } from "react";
import { Flag, Plus } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { useI18n } from "@/lib/i18n/context";
import type { Session, Marker } from "../lib/model";
import { type CandidateRules } from "../lib/correlation";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    ariaLabel: "Event timeline",
    heading: "Event timeline",
    badge: "Candidates to review · Not root cause",
    bugMarker: "Bug marker",
    allRequests: "All session requests",
    secondsBefore: "Seconds before",
    secondsAfter: "Seconds after",
    slowThreshold: "Slow threshold (ms)",
    includeMarker: "Include marker in report",
    businessRuleTitle: "Business error rule (opt-in, HTTP 200 JSON only)",
    enableEquality: "Enable equality rule",
    jsonFieldPath: "JSON field path",
    equalsLiteral: "Equals JSON literal",
    businessRuleHint:
      'Exact equality only. Example: success = false, or error.code = "PAYMENT_DECLINED". No arbitrary expressions execute. An invalid path/value produces no candidate.',
    manualMarkerTitle: "Add a manual event marker",
    eventDescription: "Event description",
    secondsFromStart: "Seconds from session start",
    addMarker: "Add marker",
    manualMarkerHint:
      "Manually placed at a time within this session; it is not a captured UI action.",
    footerHint:
      "The window uses request start timestamps. Time proximity is context, not causality. A 4xx response may be expected; HTTP 200 may still carry a business error. Mark relevant requests explicitly.",
  },
  id: {
    ariaLabel: "Linimasa kejadian",
    heading: "Linimasa kejadian",
    badge: "Kandidat untuk ditinjau · Bukan akar masalah",
    bugMarker: "Penanda bug",
    allRequests: "Semua request sesi",
    secondsBefore: "Detik sebelumnya",
    secondsAfter: "Detik sesudahnya",
    slowThreshold: "Ambang lambat (ms)",
    includeMarker: "Sertakan penanda di laporan",
    businessRuleTitle: "Aturan error bisnis (opsional, khusus JSON HTTP 200)",
    enableEquality: "Aktifkan aturan kesetaraan",
    jsonFieldPath: "Path field JSON",
    equalsLiteral: "Sama dengan literal JSON",
    businessRuleHint:
      'Hanya pencocokan persis. Contoh: success = false, atau error.code = "PAYMENT_DECLINED". Tidak ada ekspresi bebas yang dijalankan. Path/nilai yang tidak valid tidak menghasilkan kandidat.',
    manualMarkerTitle: "Tambah penanda kejadian manual",
    eventDescription: "Deskripsi kejadian",
    secondsFromStart: "Detik dari awal sesi",
    addMarker: "Tambah penanda",
    manualMarkerHint:
      "Ditempatkan secara manual pada waktu dalam sesi ini; bukan aksi UI yang terekam.",
    footerHint:
      "Rentang waktu memakai timestamp mulai request. Kedekatan waktu hanyalah konteks, bukan hubungan sebab-akibat. Respons 4xx bisa saja memang diharapkan; HTTP 200 tetap bisa membawa error bisnis. Tandai request yang relevan secara eksplisit.",
  },
} as const;
export type TimelineProps = {
  session: Session;
  activeMarker: string;
  onMarker: (id: string) => void;
  before: number;
  after: number;
  onWindow: (before: number, after: number) => void;
  rules: CandidateRules;
  onRules: (rules: CandidateRules) => void;
  onAdd: (description: string, offset: number) => void;
  onAttach: (ids: string[]) => void;
};
export function Timeline({
  session,
  activeMarker,
  onMarker,
  before,
  after,
  onWindow,
  rules,
  onRules,
  onAdd,
  onAttach,
}: TimelineProps) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [description, setDescription] = useState("");
  const [offset, setOffset] = useState("0");
  const current = session.markers.find((m) => m.id === activeMarker);
  return (
    <section className={styles.panel} aria-label={c.ariaLabel}>
      <div className={styles.blockHeading}>
        <h2>
          <Flag size={16} /> {c.heading}
        </h2>
        <span className={styles.badge}>{c.badge}</span>
      </div>
      <div className={styles.timelineControls}>
        <div>
          <label>{c.bugMarker}</label>
          <SearchableSelect
            ariaLabel={c.bugMarker}
            value={activeMarker}
            onChange={onMarker}
            options={[
              { value: "", label: c.allRequests },
              ...session.markers.map((m) => ({
                value: m.id,
                label: `${m.at.slice(11, 23)} · ${m.description}`,
                group: m.source,
              })),
            ]}
          />
        </div>
        <label>
          {c.secondsBefore}
          <input
            type="number"
            min={0}
            max={900}
            value={before}
            onChange={(e) =>
              onWindow(Math.max(0, Math.min(900, Number(e.target.value))), after)
            }
          />
        </label>
        <label>
          {c.secondsAfter}
          <input
            type="number"
            min={0}
            max={900}
            value={after}
            onChange={(e) =>
              onWindow(before, Math.max(0, Math.min(900, Number(e.target.value))))
            }
          />
        </label>
        <label>
          {c.slowThreshold}
          <input
            type="number"
            min={1}
            max={600000}
            value={rules.slowMs}
            onChange={(e) =>
              onRules({
                ...rules,
                slowMs: Math.max(1, Math.min(600000, Number(e.target.value))),
              })
            }
          />
        </label>
      </div>
      {current && (
        <div className={styles.markerSummary}>
          <time>{current.at}</time>
          <span>{current.description}</span>
          <label className={styles.check}>
            <Checkbox
              checked={session.report.markerIds.includes(current.id)}
              onChange={(e) =>
                onAttach(
                  e.target.checked
                    ? [...session.report.markerIds, current.id]
                    : session.report.markerIds.filter((id) => id !== current.id)
                )
              }
            />
            {c.includeMarker}
          </label>
        </div>
      )}
      <Accordion variant="inline" title={c.businessRuleTitle}>
        <div className={styles.timelineControls}>
          <label className={styles.check}>
            <Checkbox
              checked={rules.businessEnabled}
              onChange={(e) => onRules({ ...rules, businessEnabled: e.target.checked })}
            />
            {c.enableEquality}
          </label>
          <label>
            {c.jsonFieldPath}
            <input
              value={rules.businessPath}
              onChange={(e) => onRules({ ...rules, businessPath: e.target.value })}
              placeholder="success"
              maxLength={100}
            />
          </label>
          <label>
            {c.equalsLiteral}
            <input
              value={rules.businessValue}
              onChange={(e) => onRules({ ...rules, businessValue: e.target.value })}
              placeholder="false"
              maxLength={100}
            />
          </label>
        </div>
        <p className={styles.hint}>{c.businessRuleHint}</p>
      </Accordion>
      <Accordion variant="inline" title={c.manualMarkerTitle}>
        <div className={styles.timelineControls}>
          <label>
            {c.eventDescription}
            <input
              value={description}
              maxLength={2000}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label>
            {c.secondsFromStart}
            <input
              type="number"
              value={offset}
              min={0}
              max={Math.max(
                0,
                (Date.parse(session.endedAt ?? session.startedAt) -
                  Date.parse(session.startedAt)) /
                  1000
              )}
              onChange={(e) => setOffset(e.target.value)}
            />
          </label>
          <ActionButton
            onClick={() => {
              onAdd(description, Number(offset));
              setDescription("");
            }}
            disabled={!description.trim()}
          >
            <Plus size={14} />
            {c.addMarker}
          </ActionButton>
        </div>
        <p className={styles.hint}>{c.manualMarkerHint}</p>
      </Accordion>
      <p className={styles.hint}>{c.footerHint}</p>
    </section>
  );
}
export function MarkerLabel({ marker }: { marker: Marker }) {
  return (
    <span>
      {marker.description} · {marker.at}
    </span>
  );
}
