"use client";

import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import { CSS_TOKENS } from "@/lib/brand-colors";
import { formatGpa } from "../lib/grading";
import { generateAcademicInsights } from "../lib/simulators";
import type { AcademicProfile, CumulativeMetrics } from "../lib/types";
import styles from "../styles.module.css";

interface TrajectoryChartProps {
  profile: AcademicProfile;
  projectedMetrics: CumulativeMetrics;
}

export function TrajectoryChart({
  profile,
  projectedMetrics,
}: TrajectoryChartProps) {
  const { locale, t } = useI18n();
  const c = t.gpaIpkSimulator.transcript;
  const [distMode, setDistMode] = useState<"courses" | "credits">("courses");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = projectedMetrics.trajectory.filter(
    (p) => p.semesterGpa !== null || p.cumulativeGpa !== null
  );
  const maxGpa = profile.policy.maxGpa || 4;
  const targetGpa = profile.targets[0]?.targetGpa ?? 3.5;

  const width = 420;
  const height = 180;
  const padX = 28;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const getX = (idx: number) =>
    points.length <= 1
      ? padX + innerW / 2
      : padX + (idx / (points.length - 1)) * innerW;

  const getY = (val: number) => {
    const clamped = Math.max(0, Math.min(maxGpa, val));
    return padY + innerH - (clamped / maxGpa) * innerH;
  };

  const ipkPath = points
    .map((pt, idx) =>
      pt.cumulativeGpa !== null
        ? `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(1)} ${getY(pt.cumulativeGpa).toFixed(1)}`
        : ""
    )
    .filter(Boolean)
    .join(" ");

  const ipsPath = points
    .map((pt, idx) =>
      pt.semesterGpa !== null
        ? `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(1)} ${getY(pt.semesterGpa).toFixed(1)}`
        : ""
    )
    .filter(Boolean)
    .join(" ");

  const activePoint =
    hoveredIdx !== null && points[hoveredIdx]
      ? points[hoveredIdx]
      : points[points.length - 1] ?? null;

  const dist = projectedMetrics.gradeDistribution;
  const maxDistVal = Math.max(
    1,
    ...dist.map((d) => (distMode === "courses" ? d.courses : d.credits))
  );

  const insights = generateAcademicInsights(
    profile,
    locale === "id" ? "id" : "en"
  );

  return (
    <div className={styles.stackCol}>
      {/* Vector-Node Trajectory Chart */}
      <section className={styles.chartCard} aria-label={c.trajectoryTitle}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>{c.trajectoryTitle}</h3>
          <span className={styles.tonePill} data-tone="lilac">
            {c.targetLine.replace("{val}", formatGpa(targetGpa, locale, 2))}
          </span>
        </div>

        <div className={styles.chartWrap}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className={styles.chartSvg}
            role="img"
            aria-label={c.trajectoryTitle}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padY + innerH * (1 - ratio);
              return (
                <line
                  key={ratio}
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth="1"
                />
              );
            })}

            {/* Target threshold line */}
            <line
              x1={padX}
              y1={getY(targetGpa)}
              x2={width - padX}
              y2={getY(targetGpa)}
              stroke={CSS_TOKENS.lilac}
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />

            {/* IPS curve (orange) */}
            {ipsPath ? (
              <path
                d={ipsPath}
                fill="none"
                stroke={CSS_TOKENS.orange}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {/* IPK curve (green) */}
            {ipkPath ? (
              <path
                d={ipkPath}
                fill="none"
                stroke={CSS_TOKENS.green}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {/* Vector anchor nodes */}
            {points.map((pt, idx) => {
              const cx = getX(idx);
              const cy = pt.cumulativeGpa !== null ? getY(pt.cumulativeGpa) : null;
              const ipsY = pt.semesterGpa !== null ? getY(pt.semesterGpa) : null;
              const isSelected = activePoint?.semesterId === pt.semesterId;

              return (
                <g
                  key={pt.semesterId}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  tabIndex={0}
                  style={{ cursor: "pointer", outline: "none" }}
                >
                  {ipsY !== null && (
                    <circle
                      cx={cx}
                      cy={ipsY}
                      r={isSelected ? 5 : 3.5}
                      fill={CSS_TOKENS.orange}
                      stroke="var(--ink)"
                      strokeWidth="1.4"
                    />
                  )}
                  {cy !== null && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 6.5 : 4.5}
                      fill={pt.status === "planned" ? "var(--surface)" : CSS_TOKENS.green}
                      stroke="var(--ink)"
                      strokeWidth="1.8"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {activePoint ? (
          <div className={styles.chartTooltip}>
            <strong>{activePoint.semesterName}</strong>
            <span>
              IPS:{" "}
              <strong>
                {activePoint.semesterGpa !== null
                  ? formatGpa(activePoint.semesterGpa, locale, 2)
                  : "—"}
              </strong>{" "}
              · IPK:{" "}
              <strong>
                {activePoint.cumulativeGpa !== null
                  ? formatGpa(activePoint.cumulativeGpa, locale, 2)
                  : "—"}
              </strong>{" "}
              · {activePoint.semesterCredits} SKS
            </span>
          </div>
        ) : null}
      </section>

      {/* Grade Distribution Spark Bars */}
      <section className={styles.chartCard} aria-label={c.distributionTitle}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>{c.distributionTitle}</h3>
          <SegmentedTabs
            size="xs"
            value={distMode}
            onChange={setDistMode}
            ariaLabel={c.distributionTitle}
            options={[
              { value: "courses", label: c.distCourses },
              { value: "credits", label: c.distCredits },
            ]}
          />
        </div>

        <div className={styles.sparkBars}>
          {dist.map((item) => {
            const val = distMode === "courses" ? item.courses : item.credits;
            const heightPct = Math.round((val / maxDistVal) * 76);
            return (
              <div key={item.grade} className={styles.sparkCol}>
                <span className={styles.sparkCount}>{val}</span>
                <div
                  className={styles.sparkBar}
                  style={{
                    height: `${Math.max(6, heightPct)}px`,
                    opacity: val === 0 ? 0.25 : 1,
                  }}
                />
                <span className={styles.sparkLabel}>{item.grade}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Academic Insights */}
      <section className={styles.chartCard} aria-label={c.insightsTitle}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>{c.insightsTitle}</h3>
          <Lightbulb size={16} aria-hidden="true" />
        </div>
        {insights.length === 0 ? (
          <p className={styles.heroMetaLabel} style={{ margin: 0 }}>
            {c.noInsights}
          </p>
        ) : (
          <ul className={styles.insightList}>
            {insights.map((msg, i) => (
              <li key={i} className={styles.insightItem}>
                <span>{msg}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
