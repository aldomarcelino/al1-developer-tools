import { useEffect, useRef } from "react";
import { MascotRenderer } from "./mascot-renderer";
import styles from "./mascots.module.css";

export function FooterMascot({ paused }: { paused: boolean }) {
  const peek = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = peek.current;
    if (!node) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      node.dataset.seen = "true";
      observer.disconnect();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={peek} className={styles.footerPeek} aria-hidden="true" data-paused={paused}>
      <div
        className={`${styles.character} ${styles.footerCharacter}`}
        data-state="peeking"
        data-mascot-id="chef"
      >
        <MascotRenderer id="chef" />
      </div>
    </div>
  );
}
