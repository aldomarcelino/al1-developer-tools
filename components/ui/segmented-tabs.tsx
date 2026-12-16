"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface TabOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  title?: string;
  badge?: React.ReactNode;
}

export interface SegmentedTabsProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly TabOption<T>[] | TabOption<T>[];
  className?: string;
  size?: "xs" | "sm" | "md" | "lg";
  mobileSize?: "xs" | "sm" | "md";
  ariaLabel?: string;
  idPrefix?: string;
}

// SSR-safe useLayoutEffect
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Reusable Segmented Tabs with a smooth sliding indicator pill.
 * Glides smoothly across items when switching tabs.
 */
export function SegmentedTabs<T extends string = string>({
  value,
  onChange,
  options,
  className = "",
  size = "md",
  mobileSize,
  ariaLabel = "Options",
  idPrefix,
}: SegmentedTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const [indicatorStyle, setIndicatorStyle] = useState<{
    left: number;
    width: number;
  }>({ left: 0, width: 0 });
  const [isReady, setIsReady] = useState(false);

  // Position indicator over the currently active tab
  const updateIndicator = useCallback(() => {
    const activeBtn = tabRefs.current.get(value);
    if (!activeBtn || !containerRef.current) return;

    // offsetLeft and offsetWidth provide exact pixel positioning relative to containerRef
    setIndicatorStyle({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
    setIsReady(true);
  }, [value]);

  useIsomorphicLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator, options]);

  // Keep indicator aligned on window resize, container/button size changes, or web font load
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => {
      updateIndicator();
    });
    observer.observe(container);
    for (const btn of tabRefs.current.values()) {
      observer.observe(btn);
    }
    let alive = true;
    document.fonts?.ready?.then(() => {
      if (alive) updateIndicator();
    });
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [updateIndicator, options]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`segmented-tabs-container ${size !== "md" ? `size-${size}` : ""} ${mobileSize ? `mobile-size-${mobileSize}` : ""} ${className}`.trim()}
    >
      {/* Sliding active indicator pill */}
      <div
        className={`segmented-tabs-indicator ${isReady ? "is-ready" : ""}`}
        style={{
          transform: `translateX(${indicatorStyle.left}px)`,
          width: `${indicatorStyle.width}px`,
        }}
        aria-hidden="true"
      />

      {options.map((opt) => {
        const isActive = value === opt.value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) {
                tabRefs.current.set(opt.value, el);
              } else {
                tabRefs.current.delete(opt.value);
              }
            }}
            role="tab"
            type="button"
            aria-selected={isActive}
            id={idPrefix ? idPrefix + "-tab-" + opt.value : undefined}
            aria-controls={idPrefix ? idPrefix + "-panel-" + opt.value : undefined}
            tabIndex={isActive ? 0 : -1}
            className={`segmented-tab-btn ${isActive ? "active" : ""}`}
            onClick={() => onChange(opt.value)}
            onKeyDown={(event) => {
              const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
              if (!keys.includes(event.key)) return;
              event.preventDefault();
              const current = options.findIndex((option) => option.value === value);
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? options.length - 1
                    : (current + (event.key === "ArrowRight" ? 1 : -1) + options.length) %
                      options.length;
              onChange(options[next].value);
              tabRefs.current.get(options[next].value)?.focus();
            }}
            title={opt.title}
          >
            <span>{opt.label}</span>
            {opt.badge !== undefined && <span className="tab-badge">{opt.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}
