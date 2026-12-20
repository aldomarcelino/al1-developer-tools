import type { CSSProperties } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  CircleHelp,
  CodeXml,
  Lock,
  PencilLine,
  SwatchBook,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { Accordion } from "@/components/ui/accordion";
import {
  builtInPaletteCount,
  colorContrast,
  paletteRoles,
  readableInk,
  textContrastTarget,
  type Palette,
  type PaletteRole,
} from "../lib/palette";
import type { PaletteLabels } from "./color-palette-workspace";
import s from "../styles.module.css";

type PreviewProps = {
  palette: Palette;
  labels: PaletteLabels;
  locked: Partial<Record<PaletteRole, boolean>>;
  onEdit: (role?: PaletteRole) => void;
  onRecommend: () => void;
  onCopyCss: () => void;
  cssPreview: string;
  copyDisabled: boolean;
  copyMessage: string;
};

const views = ["website", "dashboard"] as const;
export type PaletteView = (typeof views)[number];

type ContrastCheck = {
  label: string;
  foreground: string;
  background: string;
  ratio: number;
};

function formatRatio(ratio: number) {
  const rounded = ratio.toFixed(2);
  return rounded === "4.50" && ratio < textContrastTarget ? "<4.50" : rounded;
}

function WebsiteContent({
  palette,
  labels,
  onEdit,
  onRecommend,
  onCopyCss,
  cssPreview,
  copyDisabled,
  copyMessage,
  onContrast,
}: PreviewProps & { onContrast: () => void }) {
  const copy = labels.website;
  return (
    <div className={s.landingGrid}>
      <section className={s.hero}>
        <div className={s.heroCopy}>
          <p className={s.heroLabel}>
            <span />
            {labels.title}
          </p>
          <h1>{copy.title}</h1>
          <p className={s.heroDescription}>{copy.description}</p>
          <div className={s.heroActions}>
            <button type="button" className={s.sampleAction} onClick={onRecommend}>
              <SwatchBook size={17} aria-hidden="true" />{" "}
              {copy.tryPresets.replace("{count}", String(builtInPaletteCount))}
            </button>
            <button type="button" className={s.sampleSecondary} onClick={() => onEdit()}>
              {copy.editManual} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
      <section className={s.swatchBoard} aria-labelledby="palette-board-title">
        <div className={s.boardHeading}>
          <h2 id="palette-board-title">{labels.currentPalette}</h2>
          <p>{copy.swatchHint}</p>
        </div>
        <div className={s.swatchGrid}>
          {paletteRoles.map((role) => (
            <button
              key={role}
              type="button"
              style={{
                backgroundColor: palette[role],
                color: readableInk(palette[role]),
              }}
              aria-label={labels.editRole.replace("{role}", labels.roles[role].name)}
              onClick={() => onEdit(role)}
            >
              <span>
                {labels.roles[role].name}
                <PencilLine size={14} aria-hidden="true" />
              </span>
              <code>{palette[role]}</code>
            </button>
          ))}
        </div>
      </section>
      <section className={s.typeTile}>
        <span className={s.typeSample} aria-hidden="true">
          Aa
        </span>
        <div>
          <h2>{copy.contrastTitle}</h2>
          <p>{copy.contrastDescription}</p>
          <button type="button" className={s.tileLink} onClick={onContrast}>
            {copy.showContrast} <ArrowDown size={15} aria-hidden="true" />
          </button>
        </div>
      </section>
      <section className={s.codeTile}>
        <div>
          <h2>{copy.exportTitle}</h2>
          <p>{copy.exportDescription}</p>
          <button
            type="button"
            className={s.tileLink}
            disabled={copyDisabled}
            onClick={onCopyCss}
          >
            {labels.copyCss} <ArrowRight size={15} aria-hidden="true" />
          </button>
          <p className={s.inlineStatus} role="status">
            {copyMessage}
          </p>
        </div>
        <pre className={s.codeSample} aria-hidden="true">
          <code>
            {cssPreview.split("\n").slice(0, 4).join("\n")}
            {"\n  …\n}"}
          </code>
        </pre>
      </section>
    </div>
  );
}

function ContrastChart({
  checks,
  labels,
}: {
  checks: ContrastCheck[];
  labels: PaletteLabels;
}) {
  return (
    <section className={s.chartTile} aria-labelledby="palette-chart-title">
      <div className={s.chartHeading}>
        <h2 id="palette-chart-title">{labels.dashboard.chartTitle}</h2>
        <span>{labels.dashboard.chartTarget}</span>
      </div>
      <ul className={s.chartBars}>
        {checks.map(({ label, ratio }) => {
          const passes = ratio >= textContrastTarget;
          const Icon = passes ? CircleCheck : TriangleAlert;
          return (
            <li key={label} data-pass={passes}>
              <div className={s.chartLabel}>
                <span>{label}</span>
                <strong>
                  <Icon size={15} aria-hidden="true" />
                  <span className={s.srOnly}>
                    {passes ? labels.contrastPass : labels.contrastFail}{" "}
                  </span>
                  {formatRatio(ratio)}:1
                </strong>
              </div>
              <div className={s.chartTrack} aria-hidden="true">
                <span
                  className={s.chartFill}
                  style={{ width: `${(ratio / 21) * 100}%` }}
                />
                <span
                  className={s.chartTarget}
                  style={{ insetInlineStart: `${(textContrastTarget / 21) * 100}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <div className={s.chartScale} aria-hidden="true">
        <span>0</span>
        <span>21:1</span>
      </div>
    </section>
  );
}

function DashboardContent({
  palette,
  labels,
  locked,
  onEdit,
  onRecommend,
  onCopyCss,
  copyDisabled,
  copyMessage,
  checks,
  passCount,
}: PreviewProps & { checks: ContrastCheck[]; passCount: number }) {
  const copy = labels.dashboard;
  const lockedCount = paletteRoles.filter((role) => locked[role]).length;
  return (
    <div className={s.dashboardGrid}>
      <header className={s.dashboardHeading}>
        <div>
          <p className={s.heroLabel}>
            <span />
            {labels.title}
          </p>
          <h1>{copy.title}</h1>
          <p>{copy.summary}</p>
        </div>
        <div>
          <div className={s.heroActions}>
            <button type="button" className={s.sampleSecondary} onClick={onRecommend}>
              <SwatchBook size={16} aria-hidden="true" /> {copy.presets}
            </button>
            <button
              type="button"
              className={s.sampleAction}
              onClick={onCopyCss}
              disabled={copyDisabled}
            >
              <CodeXml size={16} aria-hidden="true" /> {labels.copyCss}
            </button>
          </div>
          <p className={s.inlineStatus} role="status">
            {copyMessage}
          </p>
        </div>
      </header>
      <div className={s.metricTiles}>
        <div>
          <span>{copy.roles}</span>
          <strong>{paletteRoles.length}</strong>
        </div>
        <div>
          <span>{copy.locked}</span>
          <strong>{lockedCount}</strong>
        </div>
        <div>
          <span>{copy.passing}</span>
          <strong>
            {passCount}/{checks.length}
          </strong>
        </div>
      </div>
      <ContrastChart checks={checks} labels={labels} />
      <section className={s.tokenPanel} aria-labelledby="palette-token-title">
        <h2 id="palette-token-title">{labels.currentPalette}</h2>
        <ul className={s.tokenList}>
          {paletteRoles.map((role) => (
            <li key={role}>
              <button
                type="button"
                aria-label={labels.editRole.replace("{role}", labels.roles[role].name)}
                onClick={() => onEdit(role)}
              >
                <span className={s.tokenDot} style={{ backgroundColor: palette[role] }} />
                <strong>
                  {labels.roles[role].name}
                  {locked[role] ? <Lock size={13} aria-label={copy.locked} /> : null}
                </strong>
                <code>{palette[role]}</code>
                <PencilLine size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function ColorPalettePreview({
  view,
  ...props
}: PreviewProps & { view: PaletteView }) {
  const { palette, labels } = props;

  function showContrast() {
    const details = document.getElementById("palette-text-contrast");
    if (!(details instanceof HTMLDetailsElement)) return;
    details.open = true;
    details.querySelector("summary")?.focus({ preventScroll: true });
    details.scrollIntoView({ block: "nearest" });
  }

  const onPrimary = readableInk(palette.primary);
  const onAccent = readableInk(palette.accent);
  const style = {
    "--sample-background": palette.background,
    "--sample-surface": palette.surface,
    "--sample-text": palette.text,
    "--sample-primary": palette.primary,
    "--sample-on-primary": onPrimary,
    "--sample-accent": palette.accent,
    "--sample-on-accent": onAccent,
    "--sample-on-surface": readableInk(palette.surface),
    "--sample-border": palette.border,
  } as CSSProperties;
  const checks = [
    {
      label: labels.textOnBackground,
      foreground: palette.text,
      background: palette.background,
    },
    {
      label: labels.textOnSurface,
      foreground: palette.text,
      background: palette.surface,
    },
    { label: labels.textOnPrimary, foreground: onPrimary, background: palette.primary },
    { label: labels.textOnAccent, foreground: onAccent, background: palette.accent },
  ].map((check) => ({
    ...check,
    ratio: colorContrast(check.foreground, check.background),
  }));
  const lowContrast = checks.filter(({ ratio }) => ratio < textContrastTarget);
  const passCount = checks.length - lowContrast.length;
  const selectedCheck = lowContrast[0] ?? checks[0];
  const contrastParams = new URLSearchParams({
    foreground: selectedCheck.foreground,
    background: selectedCheck.background,
  });

  return (
    <section aria-label={labels.title}>
      {views.map((option) => (
        <div
          key={option}
          id={`palette-view-panel-${option}`}
          role="tabpanel"
          aria-labelledby={`palette-view-tab-${option}`}
          hidden={view !== option}
          className={s.mockup}
          style={style}
        >
          {view === option ? (
            option === "website" ? (
              <WebsiteContent {...props} onContrast={showContrast} />
            ) : (
              <DashboardContent {...props} passCount={passCount} checks={checks} />
            )
          ) : null}
        </div>
      ))}
      <Accordion
        id="palette-text-contrast"
        className={s.contrast}
        title={
          <span className={s.contrastHeading}>
            {labels.contrastTitle}
            <span className={s.contrastStatus} data-pass={lowContrast.length === 0}>
              {labels.contrastSummary
                .replace("{pass}", String(passCount))
                .replace("{total}", String(checks.length))}
            </span>
          </span>
        }
      >
        <ul className={s.contrastList}>
          {checks.map(({ label, foreground, background, ratio }) => {
            const passes = ratio >= textContrastTarget;
            const Icon = passes ? CircleCheck : TriangleAlert;
            return (
              <li key={label} className={s.contrastCard} data-pass={passes}>
                <div className={s.contrastPair}>
                  <span
                    className={s.contrastSample}
                    style={{ color: foreground, background }}
                    aria-hidden="true"
                  >
                    Aa
                  </span>
                  <div>
                    <strong>{label}</strong>
                    <div className={s.contrastValues}>
                      <code>{foreground}</code>
                      <span aria-hidden="true"> / </span>
                      <code>{background}</code>
                    </div>
                  </div>
                </div>
                <div className={s.contrastResult}>
                  <strong className={s.contrastRatio}>{formatRatio(ratio)}:1</strong>
                  <span className={s.contrastStatus} data-pass={passes}>
                    <Icon aria-hidden="true" size={14} />
                    {passes ? labels.contrastPass : labels.contrastFail}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        <div className={s.contrastFooter}>
          <div className={s.contrastNote}>
            <CircleHelp size={17} aria-hidden="true" />
            <div>
              <strong>{labels.contrastStandard}</strong>
              <p>{labels.contrastHelp}</p>
            </div>
          </div>
          <Link
            className={`action-button action-button--secondary action-button--sm ${s.contrastLink}`}
            href={`/tools/color-tools?${contrastParams}#contrast-checker`}
          >
            {labels.checkContrast} <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </Accordion>
    </section>
  );
}
