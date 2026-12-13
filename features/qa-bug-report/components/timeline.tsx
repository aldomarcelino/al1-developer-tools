"use client";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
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
  const { t } = useI18n();
  const c = t.qaBugReport.timeline;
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
        <SearchableSelect
          label={c.bugMarker}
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
        <NumberInput
          min={0}
          max={900}
          value={before}
          onChange={(e) =>
              onWindow(Math.max(0, Math.min(900, Number(e.target.value))), after)
            }
          label={c.secondsBefore}
        />
        <NumberInput
          min={0}
          max={900}
          value={after}
          onChange={(e) =>
              onWindow(before, Math.max(0, Math.min(900, Number(e.target.value))))
            }
          label={c.secondsAfter}
        />
        <NumberInput
          min={1}
          max={600000}
          value={rules.slowMs}
          onChange={(e) =>
              onRules({
                ...rules,
                slowMs: Math.max(1, Math.min(600000, Number(e.target.value))),
              })
            }
          label={c.slowThreshold}
        />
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
          <TextField
            value={rules.businessPath}
            onChange={(e) => onRules({ ...rules, businessPath: e.target.value })}
            placeholder="success"
            maxLength={100}
            label={c.jsonFieldPath}
          />
          <TextField
            value={rules.businessValue}
            onChange={(e) => onRules({ ...rules, businessValue: e.target.value })}
            placeholder="false"
            maxLength={100}
            label={c.equalsLiteral}
          />
        </div>
        <p className={styles.hint}>{c.businessRuleHint}</p>
      </Accordion>
      <Accordion variant="inline" title={c.manualMarkerTitle}>
        <div className={styles.timelineControls}>
          <TextField
            value={description}
            maxLength={2000}
            onChange={(e) => setDescription(e.target.value)}
            label={c.eventDescription}
          />
          <NumberInput
            value={offset}
            min={0}
            max={Math.max(
                0,
                (Date.parse(session.endedAt ?? session.startedAt) -
                  Date.parse(session.startedAt)) /
                  1000
              )}
            onChange={(e) => setOffset(e.target.value)}
            label={c.secondsFromStart}
          />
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
