"use client";

import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { formatMessage } from "@/lib/i18n/format-message";
import { TextField } from "@/components/ui/text-field";
import { NumberInput } from "@/components/ui/number-input";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Calculator,
  Copy,
  Download,
  Eye,
  EyeOff,
  FunctionSquare,
  HelpCircle,
  Keyboard,
  LineChart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Sigma,
  SlidersHorizontal,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { Checkbox } from "@/components/ui/checkbox";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RangeInput } from "@/components/ui/range-input";
import { ActionButton } from "@/components/ui/action-button";
import { ActionMenu } from "@/components/ui/action-menu";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import type {
  ExamplePreset,
  FunctionAnalysisResult,
  GraphMarker,
  GraphSettings,
  GraphViewport,
  MathExpressionItem,
  ParameterSlider,
  ParsedExpressionInfo,
  Point2D,
  WorkspaceMode,
} from "../types";
import {
  detectCircularFunctions,
  FUNCTION_COLORS,
  parseExpressionEntry,
} from "../lib/expression-normalizer";
import { compileRealExpression, formatMathNumber } from "../lib/numerical-engine";
import { sampleFunctionSegments } from "../lib/graph-sampler";
import { findIntersectionsInViewport } from "../lib/root-finder";
import { analyzeFunctionSymbolic } from "../lib/symbolic-engine";
import { generateGraphSvg, type PlottedSeries } from "../lib/graph-exporter";
import { EXAMPLE_PRESETS } from "../examples/example-library";
import {
  GraphCanvas,
  type IntegralShadeOverlay,
  type TangentOverlay,
} from "./graph-canvas";
import { MathKeyboard } from "./math-keyboard";
import { AnalysisTablePanel } from "./analysis-table-panel";
import { AlgebraPanel, CalculusPanel, CalculatorPanel } from "./algebra-calculus-panels";
import { MathTex } from "./math-tex";
import styles from "../styles.module.css";

const STORAGE_KEY = "ramupod-graphing-workspace-v1";
const DEFAULT_VIEWPORT: GraphViewport = { xMin: -10, xMax: 10, yMin: -6, yMax: 6 };
const DEFAULT_SETTINGS: GraphSettings = {
  showGrid: true,
  gridDensity: "normal",
  showAxes: true,
  showAxisLabels: true,
  equalAxis: false,
  angleMode: "rad",
  defaultLineWidth: 2.5,
};

function makeId(prefix = "expr") {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

const INITIAL_EXPRESSIONS: MathExpressionItem[] = [
  {
    id: "expr-1",
    raw: "f(x) = x^2 - 4",
    color: FUNCTION_COLORS[0],
    visible: true,
    lineStyle: "solid",
    lineWidth: 2.5,
  },
  {
    id: "expr-2",
    raw: "g(x) = x + 2",
    color: FUNCTION_COLORS[1],
    visible: true,
    lineStyle: "solid",
    lineWidth: 2.5,
  },
];

export function GraphingCalculatorWorkspace() {
  const { locale, t } = useI18n();
  const isIndonesian = locale === "id";
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [mode, setMode] = useState<WorkspaceMode>("graphing");
  const [mobileView, setMobileView] = useState<"graph" | "expressions" | "analysis">(
    "graph"
  );
  const [expressions, setExpressions] =
    useState<MathExpressionItem[]>(INITIAL_EXPRESSIONS);
  const [activeExprId, setActiveExprId] = useState<string>("expr-1");
  const [sliders, setSliders] = useState<Record<string, ParameterSlider>>({});
  const [viewport, setViewport] = useState<GraphViewport>(DEFAULT_VIEWPORT);
  const [settings, setSettings] = useState<GraphSettings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(true);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [highlightedPoint, setHighlightedPoint] = useState<Point2D | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<GraphMarker | null>(null);
  const [tangentOverlay, setTangentOverlay] = useState<TangentOverlay | null>(null);
  const [integralShade, setIntegralShade] = useState<IntegralShadeOverlay | null>(null);
  const [algebraSeedExpr, setAlgebraSeedExpr] = useState("x^2 - 5x + 6");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const graphPanelRef = useRef<HTMLDivElement>(null);
  const trackedRef = useRef(false);

  // Load persisted workspace on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1) {
        if (Array.isArray(parsed.expressions)) {
          setExpressions(parsed.expressions.slice(0, 20));
        }
        if (parsed.viewport && Number.isFinite(parsed.viewport.xMin)) {
          setViewport(parsed.viewport);
        }
        if (parsed.settings) {
          setSettings((prev) => ({ ...prev, ...parsed.settings }));
        }
        if (parsed.sliders && typeof parsed.sliders === "object") {
          setSliders(parsed.sliders);
        }
      }
    } catch {
      /* ignore corrupted local data */
    }
  }, []);

  // Persist workspace safely
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 1,
          expressions,
          viewport,
          settings,
          sliders,
        })
      );
    } catch {
      /* ignore storage quota errors */
    }
  }, [expressions, viewport, settings, sliders]);

  useEffect(() => {
    if (!trackedRef.current) {
      trackedRef.current = true;
      trackToolUsed("graphing-calculator");
    }
  }, []);

  // Parse all expressions & detect circular function dependencies
  const parsedMap = useMemo(() => {
    const fnNames = new Set<string>();
    for (const item of expressions) {
      const m = item.raw.match(/^\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\(\s*[a-zA-Z]\s*\)\s*=/);
      if (m) fnNames.add(m[1]);
    }
    const parsed = expressions.map((item) =>
      parseExpressionEntry(item.id, item.raw, fnNames)
    );
    const circularIds = detectCircularFunctions(parsed);
    const map = new Map<string, ParsedExpressionInfo>();
    for (const p of parsed) {
      if (circularIds.has(p.id)) {
        map.set(p.id, {
          ...p,
          error: isIndonesian
            ? "Referensi fungsi melingkar terdeteksi."
            : "Circular function reference detected.",
          errorCode: "circular",
        });
      } else {
        map.set(p.id, p);
      }
    }
    return map;
  }, [expressions, isIndonesian]);

  // Auto-sync parameter sliders for undefined scalar parameters
  const detectedParamNames = useMemo(() => {
    const names = new Set<string>();
    for (const info of parsedMap.values()) {
      for (const p of info.parameters) names.add(p);
    }
    return Array.from(names);
  }, [parsedMap]);

  useEffect(() => {
    setSliders((prev) => {
      const next: Record<string, ParameterSlider> = {};
      let changed = false;
      for (const name of detectedParamNames) {
        if (prev[name]) {
          next[name] = prev[name];
        } else {
          next[name] = { name, value: 1, min: -10, max: 10, step: 0.1, animating: false };
          changed = true;
        }
      }
      if (Object.keys(prev).length !== Object.keys(next).length) changed = true;
      return changed ? next : prev;
    });
  }, [detectedParamNames]);

  // Opt-in parameter animation respecting prefers-reduced-motion & document.hidden
  useEffect(() => {
    const animatingKeys = Object.values(sliders).filter((s) => s.animating);
    if (animatingKeys.length === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        last = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setSliders((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(next)) {
          const s = next[key];
          if (!s.animating) continue;
          const span = s.max - s.min;
          let v = s.value + span * 0.22 * dt;
          if (v > s.max) v = s.min;
          next[key] = { ...s, value: Number(v.toFixed(3)) };
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [sliders]);

  const paramScope = useMemo(() => {
    const scope: Record<string, number> = {};
    for (const [k, s] of Object.entries(sliders)) {
      scope[k] = s.value;
    }
    return scope;
  }, [sliders]);

  // Build evaluators (resolving named function composition like h(x) = f(x) + g(x))
  const evaluators = useMemo(() => {
    const map = new Map<string, { label: string; evalFn: (x: number) => number }>();
    const fnBodies = new Map<string, { body: string; variable: string }>();

    for (const item of expressions) {
      const info = parsedMap.get(item.id);
      if (info && info.kind === "function" && info.fnName && !info.error) {
        fnBodies.set(info.fnName, { body: info.body, variable: info.variable });
      }
    }

    for (const item of expressions) {
      const info = parsedMap.get(item.id);
      if (!info || info.kind !== "function" || info.error) continue;

      try {
        // Inline named function references up to 3 levels safely
        let resolvedBody = info.body;
        for (let pass = 0; pass < 3; pass++) {
          let replaced = false;
          for (const [fnName, def] of fnBodies) {
            if (fnName === info.fnName) continue;
            const regex = new RegExp(`\\b${fnName}\\s*\\(([^()]+)\\)`, "g");
            resolvedBody = resolvedBody.replace(regex, (_m, arg) => {
              replaced = true;
              const inner = def.body.replace(
                new RegExp(`\\b${def.variable}\\b`, "g"),
                `(${arg})`
              );
              return `(${inner})`;
            });
          }
          if (!replaced) break;
        }

        const compiled = compileRealExpression(resolvedBody, settings.angleMode);
        const variable = info.variable;
        map.set(item.id, {
          label: info.fnName ? `${info.fnName}(${variable})` : item.raw.trim(),
          evalFn: (x: number) => compiled.evaluate({ ...paramScope, [variable]: x }),
        });
      } catch {
        /* compilation error surfaced in UI */
      }
    }
    return map;
  }, [expressions, parsedMap, paramScope, settings.angleMode]);

  // Sample plotted series
  const plottedSeries: PlottedSeries[] = useMemo(() => {
    const out: PlottedSeries[] = [];
    for (const item of expressions) {
      if (!item.visible) continue;
      const ev = evaluators.get(item.id);
      if (!ev) continue;
      out.push({
        id: item.id,
        label: ev.label,
        color: item.color,
        lineStyle: item.lineStyle,
        lineWidth: item.lineWidth || settings.defaultLineWidth,
        segments: sampleFunctionSegments(ev.evalFn, viewport, 900),
      });
    }
    return out;
  }, [expressions, evaluators, viewport, settings.defaultLineWidth]);

  // Explicit coordinate points
  const explicitPoints = useMemo(() => {
    const pts: Array<{ id: string; x: number; y: number; color: string; label: string }> =
      [];
    for (const item of expressions) {
      if (!item.visible) continue;
      const info = parsedMap.get(item.id);
      if (info?.kind === "point" && info.point) {
        pts.push({
          id: item.id,
          x: info.point.x,
          y: info.point.y,
          color: item.color,
          label: `(${formatMathNumber(info.point.x, 3)}, ${formatMathNumber(info.point.y, 3)})`,
        });
      }
    }
    return pts;
  }, [expressions, parsedMap]);

  // Function analyses & markers (debounced/memoized over visible functions)
  const { analyses, markers, intersectionMarkers } = useMemo(() => {
    const analysisList: FunctionAnalysisResult[] = [];
    const allMarkers: GraphMarker[] = [];
    const interOnly: GraphMarker[] = [];

    const visibleItems = expressions.filter((e) => e.visible && evaluators.has(e.id));

    for (const item of visibleItems) {
      const info = parsedMap.get(item.id);
      const ev = evaluators.get(item.id);
      if (!info || !ev) continue;

      const analysis = analyzeFunctionSymbolic(
        item.id,
        ev.label,
        info.body,
        info.variable,
        ev.evalFn,
        viewport
      );
      analysisList.push(analysis);

      for (const r of analysis.roots) {
        allMarkers.push({
          id: `root-${item.id}-${r.x.toFixed(4)}`,
          x: r.x,
          y: 0,
          kind: "root",
          exprIds: [item.id],
          labels: [ev.label, "x-axis"],
          exact: r.exact,
          color: item.color,
        });
      }
      if (analysis.yIntercept !== null) {
        allMarkers.push({
          id: `yint-${item.id}`,
          x: 0,
          y: analysis.yIntercept,
          kind: "y-intercept",
          exprIds: [item.id],
          labels: [ev.label, "y-axis"],
          exact: true,
          color: item.color,
        });
      }
    }

    // Pairwise intersections
    for (let i = 0; i < visibleItems.length; i++) {
      for (let j = i + 1; j < visibleItems.length; j++) {
        const a = visibleItems[i];
        const b = visibleItems[j];
        const evA = evaluators.get(a.id);
        const evB = evaluators.get(b.id);
        if (!evA || !evB) continue;

        const res = findIntersectionsInViewport(evA.evalFn, evB.evalFn, viewport);
        if (!res.coincident) {
          for (const pt of res.points) {
            const marker: GraphMarker = {
              id: `inter-${a.id}-${b.id}-${pt.x.toFixed(4)}`,
              x: pt.x,
              y: pt.y,
              kind: "intersection",
              exprIds: [a.id, b.id],
              labels: [evA.label, evB.label],
              exact:
                Math.abs(pt.x - Math.round(pt.x)) < 1e-6 &&
                Math.abs(pt.y - Math.round(pt.y)) < 1e-6,
              color: "var(--palette-orange)",
            };
            allMarkers.push(marker);
            interOnly.push(marker);
          }
        }
      }
    }

    return {
      analyses: analysisList,
      markers: allMarkers,
      intersectionMarkers: interOnly,
    };
  }, [expressions, evaluators, parsedMap, viewport]);

  const copyText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showSnackbar(
          isIndonesian ? "Disalin ke clipboard." : "Copied to clipboard.",
          "success"
        );
      } catch {
        showSnackbar(isIndonesian ? "Gagal menyalin." : "Copy failed.", "error");
      }
    },
    [isIndonesian, showSnackbar]
  );

  function addExpression(raw = "") {
    const id = makeId("expr");
    const color = FUNCTION_COLORS[expressions.length % FUNCTION_COLORS.length];
    setExpressions((prev) => [
      ...prev,
      {
        id,
        raw,
        color,
        visible: true,
        lineStyle: "solid",
        lineWidth: settings.defaultLineWidth,
      },
    ]);
    setActiveExprId(id);
  }

  function updateExpression(id: string, patch: Partial<MathExpressionItem>) {
    setExpressions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  function duplicateExpression(item: MathExpressionItem) {
    const id = makeId("expr");
    const color = FUNCTION_COLORS[expressions.length % FUNCTION_COLORS.length];
    setExpressions((prev) => [...prev, { ...item, id, color }]);
    setActiveExprId(id);
  }

  function deleteExpression(id: string) {
    setExpressions((prev) => {
      const next = prev.filter((item) => item.id !== id);
      return next.length > 0
        ? next
        : [
            {
              id: makeId("expr"),
              raw: "",
              color: FUNCTION_COLORS[0],
              visible: true,
              lineStyle: "solid",
              lineWidth: settings.defaultLineWidth,
            },
          ];
    });
  }

  function loadExample(example: ExamplePreset) {
    setExpressions(
      example.expressions.map((ex, idx) => ({
        id: makeId("expr"),
        raw: ex.raw,
        color: FUNCTION_COLORS[idx % FUNCTION_COLORS.length],
        visible: true,
        lineStyle: ex.lineStyle ?? "solid",
        lineWidth: settings.defaultLineWidth,
      }))
    );
    if (example.viewport) setViewport(example.viewport);
    if (example.parameters) {
      const nextSliders: Record<string, ParameterSlider> = {};
      for (const p of example.parameters) {
        nextSliders[p.name] = { ...p, animating: false };
      }
      setSliders(nextSliders);
    }
    if (example.algebraPreset) {
      setAlgebraSeedExpr(example.algebraPreset.expression);
    }
    setMode(example.mode);
    setShowExamples(false);
    setTangentOverlay(null);
    setIntegralShade(null);
    showSnackbar(isIndonesian ? example.titleId : example.titleEn, "info");
  }

  function zoomViewport(factor: number) {
    const cx = (viewport.xMin + viewport.xMax) / 2;
    const cy = (viewport.yMin + viewport.yMax) / 2;
    const halfW = ((viewport.xMax - viewport.xMin) / 2) * factor;
    const halfH = ((viewport.yMax - viewport.yMin) / 2) * factor;
    setViewport({
      xMin: cx - halfW,
      xMax: cx + halfW,
      yMin: cy - halfH,
      yMax: cy + halfH,
    });
  }

  function exportGraphPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, "ramupod-graph.png");
    }, "image/png");
  }

  function exportGraphSvg() {
    const cs = getComputedStyle(document.documentElement);
    const svg = generateGraphSvg({
      width: 960,
      height: 600,
      viewport,
      settings,
      series: plottedSeries,
      markers,
      includeLegend: true,
      includeMarkers: true,
      transparentBackground: false,
      backgroundColor: cs.getPropertyValue("--surface").trim() || BRAND_COLORS.surface,
      gridColor: cs.getPropertyValue("--border").trim() || BRAND_COLORS.mutedDark,
      axisColor: cs.getPropertyValue("--ink").trim() || BRAND_COLORS.ink,
      textColor: cs.getPropertyValue("--muted").trim() || BRAND_COLORS.muted,
    });
    downloadBlob(
      new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
      "ramupod-graph.svg"
    );
  }

  function sendExpressionToGraph(rawExpr: string) {
    const clean = rawExpr.trim();
    if (!clean) return;
    const existing = expressions.find((e) => e.raw.trim() === clean);
    if (!existing) {
      addExpression(clean);
    }
    setMode("graphing");
    setMobileView("graph");
  }

  function toggleFullscreen() {
    const el = graphPanelRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.()
        .then(() => setIsFullscreen(true))
        .catch(() => {});
    } else {
      document
        .exitFullscreen?.()
        .then(() => setIsFullscreen(false))
        .catch(() => {});
    }
  }

  const copy = t.graphingCalculator;
  const modifier = useShortcutModifier();

  return (
    <div className={`workspace-page page-width ${styles.page}`}>
      <ToolHeader title={copy.title} icon={<LineChart size={24} />} />

      {/* Mode Navigation & Action Controls */}
      <div className={styles.controlsBar}>
        <SegmentedTabs
          size="md"
          value={mode}
          ariaLabel={copy.modeNavLabel}
          onChange={(next) => setMode(next)}
          options={[
            {
              value: "graphing",
              label: (
                <span className={styles.tabOptionLabel}>
                  <LineChart size={14} aria-hidden="true" />
                  <span>{copy.modes.graphing}</span>
                </span>
              ),
            },
            {
              value: "algebra",
              label: (
                <span className={styles.tabOptionLabel}>
                  <FunctionSquare size={14} aria-hidden="true" />
                  <span>{copy.modes.algebra}</span>
                </span>
              ),
            },
            {
              value: "calculus",
              label: (
                <span className={styles.tabOptionLabel}>
                  <Sigma size={14} aria-hidden="true" />
                  <span>{copy.modes.calculus}</span>
                </span>
              ),
            },
            {
              value: "calculator",
              label: (
                <span className={styles.tabOptionLabel}>
                  <Calculator size={14} aria-hidden="true" />
                  <span>{copy.modes.calculator}</span>
                </span>
              ),
            },
          ]}
        />

        <div className={styles.headerActions}>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => setShowExamples(true)}
          >
            <BookOpen size={14} /> {copy.examplesBtn}
          </ActionButton>
          <ActionButton variant="secondary" size="sm" onClick={() => setShowHelp(true)}>
            <HelpCircle size={14} /> {copy.helpBtn}
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="sm"
            onClick={() => {
              setExpressions(INITIAL_EXPRESSIONS);
              setViewport(DEFAULT_VIEWPORT);
              setSettings(DEFAULT_SETTINGS);
              setTangentOverlay(null);
              setIntegralShade(null);
              setHighlightedPoint(null);
              setSelectedMarker(null);
            }}
          >
            <RotateCcw size={14} /> {copy.resetBtn}
          </ActionButton>
        </div>
      </div>

      {/* Mobile view switcher */}
      <div className={styles.mobileSwitcher}>
        <SegmentedTabs
          size="sm"
          value={mobileView}
          ariaLabel={copy.modeNavLabel}
          onChange={(next) => setMobileView(next)}
          options={[
            { value: "graph", label: copy.mobileTabs.graph },
            { value: "expressions", label: copy.mobileTabs.expressions },
            { value: "analysis", label: copy.mobileTabs.analysis },
          ]}
        />
      </div>

      {/* Main Split Workspace */}
      <div className={styles.workspaceGrid}>
        {/* Left Panel: Mode-specific controls & Expression Editor */}
        <aside
          className={`${styles.leftPanel} ${
            mobileView === "expressions" || mode !== "graphing"
              ? styles.mobileShow
              : styles.mobileHide
          }`}
        >
          {mode === "graphing" && (
            <div className={styles.exprContainer}>
              <div className={styles.exprHeader}>
                <h2>{copy.expressionsHeading}</h2>
                <div className={styles.exprHeaderBtns}>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    iconOnly
                    active={showKeyboard}
                    aria-pressed={showKeyboard}
                    onClick={() => setShowKeyboard(!showKeyboard)}
                    title={copy.keyboard.title}
                    aria-label={copy.keyboard.title}
                  >
                    <Keyboard size={14} />
                  </ActionButton>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => addExpression("")}
                  >
                    <Plus size={14} /> {copy.addExpression}
                  </ActionButton>
                </div>
              </div>

              <div className={styles.exprList}>
                {expressions.map((item, idx) => {
                  const info = parsedMap.get(item.id);
                  const isActive = item.id === activeExprId;
                  return (
                    <div
                      key={item.id}
                      className={`${styles.exprCard} ${isActive ? styles.exprCardActive : ""}`}
                      onClick={() => setActiveExprId(item.id)}
                    >
                      <div className={styles.exprIndexCol}>
                        <span className={styles.exprNum}>{idx + 1}</span>
                        <input
                          type="color"
                          value={item.color}
                          aria-label={copy.colorForExpr.replace(
                            "{index}",
                            String(idx + 1)
                          )}
                          onChange={(e) =>
                            updateExpression(item.id, { color: e.target.value })
                          }
                          className={styles.colorSwatchInput}
                        />
                      </div>
                      <div className={styles.exprInputCol}>
                        <TextField
                          variant="compact"
                          mono
                          value={item.raw}
                          placeholder="f(x) = x^2 - 4"
                          aria-label={copy.exprLabel.replace("{index}", String(idx + 1))}
                          onChange={(e) =>
                            updateExpression(item.id, { raw: e.target.value })
                          }
                          className={styles.exprInput}
                        />
                        {item.raw.trim() && !info?.error && (
                          <div className={styles.katexPreview}>
                            <MathTex latex={item.raw} plainText={item.raw} />
                          </div>
                        )}
                        {info?.error && (
                          <p className={styles.inlineExprError} role="alert">
                            {info.error}
                          </p>
                        )}
                      </div>
                      <div className={styles.exprActionsCol}>
                        <button
                          type="button"
                          className={styles.iconMiniBtn}
                          aria-label={item.visible ? copy.hideExpr : copy.showExpr}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateExpression(item.id, { visible: !item.visible });
                          }}
                        >
                          {item.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                        </button>
                        <button
                          type="button"
                          className={styles.iconMiniBtn}
                          aria-label={copy.duplicateExpr}
                          onClick={(e) => {
                            e.stopPropagation();
                            duplicateExpression(item);
                          }}
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          className={styles.iconMiniBtn}
                          aria-label={copy.deleteExpr}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteExpression(item.id);
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Parameter Sliders */}
              {detectedParamNames.length > 0 && (
                <div className={styles.slidersBox}>
                  <h3>
                    <SlidersHorizontal size={14} /> {copy.slidersHeading}
                  </h3>
                  {detectedParamNames.map((name) => {
                    const s = sliders[name];
                    if (!s) return null;
                    return (
                      <div key={name} className={styles.sliderRow}>
                        <div className={styles.sliderTop}>
                          <span>
                            <strong>{name}</strong> = {s.value}
                          </span>
                          <div className={styles.sliderBtns}>
                            <button
                              type="button"
                              className={styles.iconMiniBtn}
                              aria-label={
                                s.animating ? copy.pauseParam : copy.animateParam
                              }
                              onClick={() =>
                                setSliders((prev) => ({
                                  ...prev,
                                  [name]: { ...s, animating: !s.animating },
                                }))
                              }
                            >
                              {s.animating ? <Pause size={12} /> : <Play size={12} />}
                            </button>
                            <button
                              type="button"
                              className={styles.iconMiniBtn}
                              aria-label={copy.resetParam.replace("{name}", name)}
                              onClick={() =>
                                setSliders((prev) => ({
                                  ...prev,
                                  [name]: { ...s, value: 1, animating: false },
                                }))
                              }
                            >
                              <RotateCcw size={12} />
                            </button>
                          </div>
                        </div>
                        <RangeInput
                          min={s.min}
                          max={s.max}
                          step={s.step}
                          value={s.value}
                          aria-label={copy.paramLabel.replace("{name}", name)}
                          onChange={(e) =>
                            setSliders((prev) => ({
                              ...prev,
                              [name]: { ...s, value: Number(e.target.value) },
                            }))
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <MathKeyboard
                open={showKeyboard}
                onClose={() => setShowKeyboard(false)}
                onInsert={(snippet) => {
                  const target =
                    expressions.find((e) => e.id === activeExprId) ?? expressions[0];
                  if (target) updateExpression(target.id, { raw: target.raw + snippet });
                }}
                onBackspace={() => {
                  const target =
                    expressions.find((e) => e.id === activeExprId) ?? expressions[0];
                  if (target)
                    updateExpression(target.id, { raw: target.raw.slice(0, -1) });
                }}
                labels={copy.keyboard}
              />
            </div>
          )}

          {mode === "algebra" && (
            <AlgebraPanel
              isIndonesian={isIndonesian}
              initialExpr={algebraSeedExpr}
              onSendToGraph={sendExpressionToGraph}
              onCopyText={(txt) => void copyText(txt)}
            />
          )}

          {mode === "calculus" && (
            <CalculusPanel
              isIndonesian={isIndonesian}
              angleMode={settings.angleMode}
              onSendToGraph={sendExpressionToGraph}
              onSetTangent={setTangentOverlay}
              onSetIntegralShade={setIntegralShade}
              onCopyText={(txt) => void copyText(txt)}
            />
          )}

          {mode === "calculator" && (
            <CalculatorPanel
              isIndonesian={isIndonesian}
              angleMode={settings.angleMode}
              onToggleAngleMode={(m) =>
                setSettings((prev) => ({ ...prev, angleMode: m }))
              }
              onSendToGraph={sendExpressionToGraph}
              onSendToAlgebra={(expr) => {
                setAlgebraSeedExpr(expr);
                setMode("algebra");
              }}
              onCopyText={(txt) => void copyText(txt)}
            />
          )}
        </aside>

        {/* Center Panel: Interactive Cartesian Graph */}
        <section
          ref={graphPanelRef}
          className={`${styles.graphPanel} ${
            mobileView === "graph" ? styles.mobileShow : styles.mobileHide
          }`}
          aria-label={copy.graphRegionLabel}
        >
          <div className={styles.graphToolbar}>
            <div className={styles.toolbarGroup}>
              <ActionButton
                variant="secondary"
                size="sm"
                iconOnly
                onClick={() => zoomViewport(1 / 1.25)}
                aria-label={copy.zoomIn}
                title={copy.zoomIn}
              >
                <ZoomIn size={15} />
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                iconOnly
                onClick={() => zoomViewport(1.25)}
                aria-label={copy.zoomOut}
                title={copy.zoomOut}
              >
                <ZoomOut size={15} />
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                iconOnly
                onClick={() => setViewport(DEFAULT_VIEWPORT)}
                aria-label={copy.resetView}
                title={copy.resetView}
              >
                <RotateCcw size={14} />
              </ActionButton>
              <SegmentedTabs
                size="xs"
                value={settings.angleMode}
                ariaLabel={copy.angleModeAria}
                onChange={(val) =>
                  setSettings((prev) => ({
                    ...prev,
                    angleMode: val as "rad" | "deg",
                  }))
                }
                options={[
                  { value: "rad", label: "RAD" },
                  { value: "deg", label: "DEG" },
                ]}
              />
            </div>

            <div className={styles.toolbarGroup}>
              <ActionMenu
                variant="secondary"
                size="sm"
                icon={<Download size={13} />}
                label={isIndonesian ? "Ekspor" : "Export"}
                items={[
                  {
                    id: "png",
                    label: "PNG",
                    icon: <Download size={13} />,
                    onSelect: exportGraphPng,
                  },
                  {
                    id: "svg",
                    label: "SVG",
                    icon: <Download size={13} />,
                    onSelect: exportGraphSvg,
                  },
                ]}
              />
              <ActionButton
                variant="secondary"
                size="sm"
                iconOnly
                active={showSettings}
                aria-expanded={showSettings}
                onClick={() => setShowSettings(!showSettings)}
                aria-label={copy.graphSettings}
                title={copy.graphSettings}
              >
                <Settings2 size={15} />
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                iconOnly
                active={isFullscreen}
                onClick={toggleFullscreen}
                aria-label={copy.fullscreen}
                title={copy.fullscreen}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </ActionButton>
            </div>
          </div>

          {showSettings && (
            <div className={styles.settingsPopover}>
              <div className={styles.settingsBounds}>
                <NumberInput
                  variant="compact"
                  value={viewport.xMin}
                  onChange={(e) =>
                    setViewport((v) => ({ ...v, xMin: Number(e.target.value) }))
                  }
                  label={"x min"}
                />
                <NumberInput
                  variant="compact"
                  value={viewport.xMax}
                  onChange={(e) =>
                    setViewport((v) => ({ ...v, xMax: Number(e.target.value) }))
                  }
                  label={"x max"}
                />
                <NumberInput
                  variant="compact"
                  value={viewport.yMin}
                  onChange={(e) =>
                    setViewport((v) => ({ ...v, yMin: Number(e.target.value) }))
                  }
                  label={"y min"}
                />
                <NumberInput
                  variant="compact"
                  value={viewport.yMax}
                  onChange={(e) =>
                    setViewport((v) => ({ ...v, yMax: Number(e.target.value) }))
                  }
                  label={"y max"}
                />
              </div>
              <div className={styles.settingsChecks}>
                <label>
                  <Checkbox
                    checked={settings.showGrid}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, showGrid: e.target.checked }))
                    }
                  />
                  <span>{copy.showGrid}</span>
                </label>
                <label>
                  <Checkbox
                    checked={settings.showAxes}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, showAxes: e.target.checked }))
                    }
                  />
                  <span>{copy.showAxes}</span>
                </label>
                <label>
                  <Checkbox
                    checked={settings.showAxisLabels}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, showAxisLabels: e.target.checked }))
                    }
                  />
                  <span>{copy.showLabels}</span>
                </label>
              </div>
            </div>
          )}

          <GraphCanvas
            viewport={viewport}
            onViewportChange={setViewport}
            settings={settings}
            series={plottedSeries}
            explicitPoints={explicitPoints}
            markers={markers}
            highlightedPoint={highlightedPoint}
            selectedMarkerId={selectedMarker?.id ?? null}
            onSelectMarker={setSelectedMarker}
            integralShade={integralShade}
            tangentOverlay={tangentOverlay}
            onCanvasReady={(c) => {
              canvasRef.current = c;
            }}
            emptyHint={copy.emptyCanvasHint}
          />

          {selectedMarker && (
            <div className={styles.markerCallout} role="status">
              <span>
                <strong>
                  ({formatMathNumber(selectedMarker.x, 4)},{" "}
                  {formatMathNumber(selectedMarker.y, 4)})
                </strong>{" "}
                · {selectedMarker.labels.join(" ∩ ")}
              </span>
              <button
                type="button"
                className={styles.smallBtn}
                onClick={() =>
                  void copyText(
                    `(${formatMathNumber(selectedMarker.x, 6)}, ${formatMathNumber(selectedMarker.y, 6)})`
                  )
                }
              >
                <Copy size={12} />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Collapsible Analysis & Value Table */}
      <div
        className={`${styles.analysisWrap} ${
          mobileView === "analysis" ? styles.mobileShow : ""
        }`}
      >
        <div className={styles.analysisToggleRow}>
          <button
            type="button"
            className={styles.analysisToggleBtn}
            onClick={() => setShowAnalysis(!showAnalysis)}
          >
            {showAnalysis ? copy.hideAnalysis : copy.showAnalysis}
          </button>
        </div>
        {showAnalysis && (
          <AnalysisTablePanel
            analyses={analyses}
            intersections={intersectionMarkers}
            seriesForTable={Array.from(evaluators.entries()).map(([id, ev]) => ({
              id,
              label: ev.label,
              color: expressions.find((e) => e.id === id)?.color ?? FUNCTION_COLORS[0],
              evaluate: ev.evalFn,
            }))}
            onHighlightPoint={(pt) => {
              setHighlightedPoint(pt);
              setMobileView("graph");
            }}
            onZoomToPoint={(pt) => {
              setViewport({
                xMin: pt.x - 4,
                xMax: pt.x + 4,
                yMin: pt.y - 3,
                yMax: pt.y + 3,
              });
              setHighlightedPoint(pt);
            }}
            onCopyText={(txt) => void copyText(txt)}
            isIndonesian={isIndonesian}
          />
        )}
      </div>

      {/* Examples Modal */}
      <ModalDialog
        open={showExamples}
        onClose={() => setShowExamples(false)}
        title={copy.examplesBtn}
        ariaLabel={copy.examplesBtn}
        maxWidth={720}
      >
        <div className={styles.examplesGrid}>
          {EXAMPLE_PRESETS.map((ex) => (
            <button
              key={ex.id}
              type="button"
              className={styles.exampleCard}
              onClick={() => loadExample(ex)}
            >
              <span className={styles.exampleTopic}>{ex.topic}</span>
              <strong>{isIndonesian ? ex.titleId : ex.titleEn}</strong>
              <p>{isIndonesian ? ex.descriptionId : ex.descriptionEn}</p>
            </button>
          ))}
        </div>
      </ModalDialog>

      {/* Help Modal */}
      <ModalDialog
        open={showHelp}
        onClose={() => setShowHelp(false)}
        title={copy.helpBtn}
        ariaLabel={copy.helpBtn}
        maxWidth={560}
      >
        <ul className={styles.helpList}>
          {copy.helpItems.map((item, idx) => (
            <li key={idx}>{formatMessage(item, { modifier })}</li>
          ))}
        </ul>
      </ModalDialog>

      {/* Educational Guide & Reusable QnA (ToolFaq) */}
      <section
        className={styles.eduSection}
        aria-label={isIndonesian ? "Panduan operasi & FAQ" : "Supported operations & FAQ"}
      >
        <div className={styles.eduGrid}>
          <div className={styles.eduCard}>
            <h2>
              {isIndonesian
                ? "Operasi Matematika yang Didukung"
                : "Supported Mathematical Operations"}
            </h2>
            <ul>
              <li>
                <strong>{isIndonesian ? "Grafik 2D:" : "2D Graphing:"}</strong>{" "}
                {isIndonesian
                  ? "Fungsi linear, kuadrat, polinomial, rasional (deteksi asimtot otomatis), eksponensial, logaritma, trigonometri, nilai mutlak, akar, dan titik koordinat."
                  : "Linear, quadratic, polynomial, rational (automatic asymptote breaks), exponential, logarithmic, trigonometric, absolute value, radical functions, and explicit points."}
              </li>
              <li>
                <strong>
                  {isIndonesian ? "Aljabar Simbolik:" : "Symbolic Algebra:"}
                </strong>{" "}
                {isIndonesian
                  ? "Sederhanakan, ekspansi, faktorisasi, selesaikan persamaan, substitusi, dan periksa jawaban siswa."
                  : "Simplify, expand, factor, solve equations, substitute, and verify student answers."}
              </li>
              <li>
                <strong>{isIndonesian ? "Kalkulus:" : "Calculus:"}</strong>{" "}
                {isIndonesian
                  ? "Turunan orde 1–4, garis singgung, integral tentu (dengan arsiran area), integral tak tentu (+ C), dan limit."
                  : "1st–4th order derivatives, tangent lines, definite integrals (with area shading), indefinite integrals (+ C), and limits."}
              </li>
            </ul>
          </div>

          <div className={styles.eduCard}>
            <h2>
              {isIndonesian
                ? "Hasil Eksak vs. Aproksimasi & Kegunaan"
                : "Exact vs. Approximate Results & Use Cases"}
            </h2>
            <p>
              {isIndonesian
                ? "Operasi simbolik menampilkan bentuk eksak (seperti pecahan, akar, atau ekspresi aljabar) beserta syarat domainnya (misalnya x ≠ 1), sedangkan akar numerik dan integral tertentu menampilkan estimasi desimal yang terverifikasi pada rentang grafik."
                : "Symbolic operations preserve exact forms (fractions, radicals, or algebraic expressions) and domain restrictions (such as x ≠ 1), while numerical roots and definite integrals clearly indicate decimal approximations."}
            </p>
            <p>
              {isIndonesian
                ? "Cocok untuk memvisualisasikan fungsi PR sekolah/kuliah, mengecek jawaban faktorisasi atau persamaan, mencari titik potong dua kurva, dan mengekspor grafik PNG/SVG atau tabel CSV."
                : "Ideal for visualizing homework functions, checking factorization or equation solutions, finding curve intersections, and exporting clean PNG/SVG graphs or CSV tables."}
            </p>
          </div>
        </div>

        <ToolFaq
          title={isIndonesian ? "Pertanyaan Umum" : "Frequently Asked Questions"}
          items={[
            {
              id: "sliders",
              question: isIndonesian
                ? "Bagaimana cara memunculkan slider parameter otomatis?"
                : "How do parameter sliders work?",
              answer: isIndonesian
                ? "Cukup tulis huruf selain x (misalnya a, b, c) di dalam fungsi seperti f(x) = a*sin(b*x + c). Slider untuk tiap parameter akan langsung muncul di panel kiri."
                : "Include any undefined letter besides x (such as a, b, or c) in an expression like f(x) = a*sin(b*x + c). Interactive sliders appear automatically in the left panel.",
            },
            {
              id: "check-answer",
              question: isIndonesian
                ? "Bagaimana cara kerja fitur Periksa Jawaban?"
                : "How does Check My Answer verify solutions?",
              answer: isIndonesian
                ? "Sistem membandingkan ekuivalensi simbolik dan himpunan solusi (bukan sekadar mencocokkan teks), sehingga urutan faktor berbeda seperti (x - 3)(x - 2) dan (x - 2)(x - 3) tetap diakui benar."
                : "It checks symbolic equivalence and solution-set completeness rather than raw text equality, so equivalent factor orders like (x - 3)(x - 2) and (x - 2)(x - 3) are both marked correct.",
            },
            {
              id: "privacy",
              question: isIndonesian
                ? "Apakah ekspresi dan riwayat perhitungan saya dikirim ke server?"
                : "Are my expressions or calculation history sent to a server?",
              answer: isIndonesian
                ? "Tidak. Seluruh parsing, grafik kanvas, aljabar simbolik, dan penyimpanan workspace berjalan 100% lokal di browser Anda."
                : "No. All expression parsing, canvas plotting, symbolic math, and workspace persistence run 100% locally in your browser.",
            },
          ]}
        />
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
