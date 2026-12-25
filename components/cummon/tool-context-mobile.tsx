"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import styles from "./tool-context.module.css";

const OPEN_TOOL_GUIDE_EVENT = "ramupod:open-tool-guide";

export function ToolContextMobileShell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const handleOpen = () => setExpanded(true);
    window.addEventListener(OPEN_TOOL_GUIDE_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_TOOL_GUIDE_EVENT, handleOpen);
  }, []);

  return (
    <div id="tool-guide" className={styles.mobileGuideShell} data-open={expanded}>
      <button
        type="button"
        className={styles.mobileGuideToggle}
        aria-expanded={expanded}
        aria-controls="tool-guide-content"
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className={styles.mobileGuideIcon} aria-hidden="true">
          <BookOpen size={16} />
        </span>
        <span className={styles.mobileGuideTitle}>{title}</span>
        <ChevronDown size={17} aria-hidden="true" className={styles.mobileGuideChevron} />
      </button>
      <div id="tool-guide-content" className={styles.mobileGuideContent}>
        {children}
      </div>
    </div>
  );
}
