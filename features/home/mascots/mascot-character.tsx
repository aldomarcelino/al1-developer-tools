import { memo } from "react";
import { MASCOT_PERSONALITIES } from "./mascot-config";
import { MascotRenderer } from "./mascot-renderer";
import type { MascotId, MascotInstanceId } from "./types";
import styles from "./mascots.module.css";

interface MascotCharacterProps {
  instanceId: MascotInstanceId;
  characterId: MascotId;
  registerRef: (instanceId: MascotInstanceId, node: HTMLDivElement | null) => void;
  onInteract: (instanceId: MascotInstanceId) => void;
  onHover: (instanceId: MascotInstanceId, hovered: boolean) => void;
}

export const MascotCharacter = memo(function MascotCharacter({
  instanceId,
  characterId,
  registerRef,
  onInteract,
  onHover,
}: MascotCharacterProps) {
  const personality = MASCOT_PERSONALITIES[characterId];

  return (
    <div
      ref={(node) => registerRef(instanceId, node)}
      className={styles.character}
      data-mascot-slot={instanceId}
      data-mascot-id={characterId}
      data-state="idle"
      data-activity="none"
      data-blink="false"
      data-dir="right"
      style={{
        width: `${personality.width}px`,
        height: `${personality.height}px`,
      }}
      aria-hidden="true"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className={styles.hitTarget}
        onPointerEnter={() => onHover(instanceId, true)}
        onPointerLeave={() => onHover(instanceId, false)}
        onClick={(event) => {
          event.stopPropagation();
          onInteract(instanceId);
        }}
      >
        <MascotRenderer id={characterId} />
      </button>
    </div>
  );
});
