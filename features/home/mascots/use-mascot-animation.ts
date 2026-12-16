import { MASCOT_PERSONALITIES, TIER_SCALE } from "./mascot-config";
import type { MascotActorState, ViewportTier } from "./types";

/**
 * Applies articulated joint variables, squash-and-stretch, climbing reaches,
 * letter-edge hanging pendulum swing, cursor gaze, and surface contrast attributes
 * directly to a mascot's DOM wrapper element.
 */
export function applyMascotFrameToDom(
  el: HTMLElement,
  actor: MascotActorState,
  tier: ViewportTier
): void {
  const personality = MASCOT_PERSONALITIES[actor.characterId];
  const scale =
    actor.characterId === "emerald-robot" ? 1 : TIER_SCALE[tier] * actor.scaleMultiplier;

  const drawX = actor.x - (personality.width * scale) / 2;
  // When hanging, anchor overhead grip hands directly onto the letter's bottom edge
  const anchorY =
    actor.animation === "hanging"
      ? personality.hangGripY * scale
      : personality.footY * scale;
  const drawY = actor.y - anchorY;

  el.style.transform = `translate3d(${drawX.toFixed(2)}px, ${drawY.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;

  if (el.dataset.state !== actor.animation) {
    el.dataset.state = actor.animation;
  }

  if (el.dataset.activity !== actor.activity) {
    el.dataset.activity = actor.activity;
  }

  const snapping =
    actor.activity === "hacker-restore" &&
    actor.activityElapsedMs >= 950 &&
    actor.activityElapsedMs < 1600
      ? "true"
      : "false";
  if (el.dataset.snap !== snapping) {
    el.dataset.snap = snapping;
  }

  const blinking =
    actor.blinkActiveMs > 0 || actor.animation === "blinking" ? "true" : "false";
  if (el.dataset.blink !== blinking) {
    el.dataset.blink = blinking;
  }

  const dirAttr = actor.direction === 1 ? "right" : "left";
  if (el.dataset.dir !== dirAttr) {
    el.dataset.dir = dirAttr;
  }

  if (el.dataset.surface !== actor.surfaceTone) {
    el.dataset.surface = actor.surfaceTone;
  }

  if (el.dataset.role !== actor.role) {
    el.dataset.role = actor.role;
  }

  const faceLeadX =
    actor.activity === "thinker-read"
      ? Math.sin(actor.activityPhase * 0.75) * 2.1
      : actor.activity === "jobseeker-review-cv"
        ? 2.1
        : actor.direction * 1.8 + actor.lookX * 3.4;
  const faceLeadY =
    actor.activity === "thinker-read" ||
    actor.activity === "thinker-write" ||
    actor.activity === "jobseeker-review-cv" ||
    actor.activity === "jobseeker-point-upload"
      ? 2
      : actor.lookY * 2.5;
  el.style.setProperty("--look-x", `${faceLeadX.toFixed(2)}px`);
  el.style.setProperty("--look-y", `${faceLeadY.toFixed(2)}px`);
  el.style.setProperty("--dir", String(actor.direction));

  el.style.setProperty("--body-sx", actor.scaleX.toFixed(3));
  el.style.setProperty("--body-sy", actor.scaleY.toFixed(3));
  el.style.setProperty("--body-tilt", `${actor.tiltDeg.toFixed(2)}deg`);

  if (actor.animation === "hanging") {
    const phase = actor.hang?.swingPhase ?? 0;
    const kickL = Math.sin(phase * 1.7) * 18;
    const kickR = Math.sin(phase * 1.7 + Math.PI * 0.85) * 18;
    const sproutTrail = -Math.sin(phase) * 9;

    el.style.setProperty("--bob-y", "0px");
    el.style.setProperty("--leg-l-x", `${(Math.sin(phase * 1.7) * 2.4).toFixed(2)}px`);
    el.style.setProperty("--leg-l-y", "-2.5px");
    el.style.setProperty("--leg-l-rot", `${kickL.toFixed(1)}deg`);
    el.style.setProperty(
      "--leg-r-x",
      `${(Math.sin(phase * 1.7 + 2.5) * 2.4).toFixed(2)}px`
    );
    el.style.setProperty("--leg-r-y", "-2.5px");
    el.style.setProperty("--leg-r-rot", `${kickR.toFixed(1)}deg`);
    el.style.setProperty("--arm-l-rot", "0deg");
    el.style.setProperty("--arm-r-rot", "0deg");
    el.style.setProperty("--sprout-rot", `${sproutTrail.toFixed(1)}deg`);
  } else if (actor.animation === "climbing") {
    const theta = actor.stridePhase * Math.PI * 2;
    const sinA = Math.sin(theta);
    const sinB = -sinA;
    const armL = 115 + sinA * 32;
    const armR = -115 + sinA * 32;
    const liftL = -2.5 - Math.max(0, sinA) * 5.2;
    const liftR = -2.5 - Math.max(0, sinB) * 5.2;

    el.style.setProperty("--bob-y", `${(Math.sin(theta * 2) * 1.4).toFixed(2)}px`);
    el.style.setProperty("--leg-l-x", `${(sinA * 2.2).toFixed(2)}px`);
    el.style.setProperty("--leg-l-y", `${liftL.toFixed(2)}px`);
    el.style.setProperty("--leg-l-rot", `${(10 + sinA * 14).toFixed(1)}deg`);
    el.style.setProperty("--leg-r-x", `${(sinB * 2.2).toFixed(2)}px`);
    el.style.setProperty("--leg-r-y", `${liftR.toFixed(2)}px`);
    el.style.setProperty("--leg-r-rot", `${(-10 + sinB * 14).toFixed(1)}deg`);
    el.style.setProperty("--arm-l-rot", `${armL.toFixed(1)}deg`);
    el.style.setProperty("--arm-r-rot", `${armR.toFixed(1)}deg`);
    el.style.setProperty("--sprout-rot", `${(sinA * 7).toFixed(1)}deg`);
  } else if (actor.animation === "walking" || actor.animation === "running") {
    const isRun = actor.animation === "running";
    const theta = actor.stridePhase * Math.PI * 2;
    const sinA = Math.sin(theta);
    const cosA = Math.cos(theta);
    const sinB = -sinA;
    const cosB = -cosA;

    if (
      actor.characterId === "emerald-athlete" ||
      actor.characterId === "default-otter"
    ) {
      // Articulated 2-segment Otter gait: faces direction of travel, bends knees on swing,
      // and swings arms smoothly (or stabilizes briefcase/CV for Jobseeker).
      const isJobseeker = actor.characterId === "emerald-athlete";
      const hipAmp = isRun ? 28 : 19;
      const kneeSwingAmp = isRun ? 42 : 25;
      const kneeTrailAmp = isRun ? 14 : 6;

      const hipFront = -sinA * hipAmp;
      const hipBack = -sinB * hipAmp;
      const kneeFront =
        Math.max(0, Math.cos(theta - 0.35)) * kneeSwingAmp +
        Math.max(0, -sinA) * kneeTrailAmp;
      const kneeBack =
        Math.max(0, Math.cos(theta + Math.PI - 0.35)) * kneeSwingAmp +
        Math.max(0, -sinB) * kneeTrailAmp;
      const footFront = Math.max(0, cosA) * 10 - Math.max(0, sinA) * 9;
      const footBack = Math.max(0, cosB) * 10 - Math.max(0, sinB) * 9;

      const bobY = -(1 - Math.abs(sinA)) * (isRun ? 3.4 : 1.9);
      const armLRot = isJobseeker ? 4 + sinA * (isRun ? 8 : 5) : sinB * (isRun ? 20 : 11);
      const armRRot = isJobseeker
        ? -6 * actor.direction + sinA * (isRun ? 14 : 9) * actor.direction
        : sinA * (isRun ? 20 : 11);
      const sproutRot =
        Math.sin(theta - Math.PI * 0.45) * (isRun ? 7.5 : 4.5) -
        actor.direction * (isRun ? 6 : 3);

      el.style.setProperty("--stride-dir", String(actor.direction));
      el.style.setProperty("--hip-front-rot", `${hipFront.toFixed(1)}deg`);
      el.style.setProperty("--hip-back-rot", `${hipBack.toFixed(1)}deg`);
      el.style.setProperty("--knee-front-rot", `${kneeFront.toFixed(1)}deg`);
      el.style.setProperty("--knee-back-rot", `${kneeBack.toFixed(1)}deg`);
      el.style.setProperty("--foot-front-rot", `${footFront.toFixed(1)}deg`);
      el.style.setProperty("--foot-back-rot", `${footBack.toFixed(1)}deg`);
      el.style.setProperty("--bob-y", `${bobY.toFixed(2)}px`);
      el.style.setProperty("--arm-l-rot", `${armLRot.toFixed(1)}deg`);
      el.style.setProperty("--arm-r-rot", `${armRRot.toFixed(1)}deg`);
      el.style.setProperty("--sprout-rot", `${sproutRot.toFixed(1)}deg`);
    } else {
      const isScholar = actor.characterId === "lime-thinker";
      const strideAmpX = (isRun ? 5.8 : isScholar ? 3.2 : 3.8) * actor.direction;
      const liftAmpY = isRun ? 6.4 : isScholar ? 3.1 : 3.8;
      const legRotAmp = (isRun ? 25 : isScholar ? 12 : 16) * actor.direction;
      const armRotAmp = isScholar ? (isRun ? 10 : 5) : isRun ? 28 : 15;
      const bobY = -Math.abs(sinA) * (isRun ? 4 : isScholar ? 1.5 : 2.2);
      const sproutRot =
        Math.sin(theta - Math.PI * 0.45) * (isRun ? 8.5 : 5) -
        actor.direction * (isRun ? 6.5 : 3.5);

      const liftL = Math.max(0, -cosA) * -liftAmpY;
      const liftR = Math.max(0, -cosB) * -liftAmpY;

      el.style.setProperty("--bob-y", `${bobY.toFixed(2)}px`);
      el.style.setProperty("--leg-l-x", `${(sinA * strideAmpX).toFixed(2)}px`);
      el.style.setProperty("--leg-l-y", `${liftL.toFixed(2)}px`);
      el.style.setProperty("--leg-l-rot", `${(-sinA * legRotAmp).toFixed(1)}deg`);
      el.style.setProperty("--leg-r-x", `${(sinB * strideAmpX).toFixed(2)}px`);
      el.style.setProperty("--leg-r-y", `${liftR.toFixed(2)}px`);
      el.style.setProperty("--leg-r-rot", `${(-sinB * legRotAmp).toFixed(1)}deg`);
      el.style.setProperty("--arm-l-rot", `${(sinB * armRotAmp).toFixed(1)}deg`);
      el.style.setProperty("--arm-r-rot", `${(sinA * armRotAmp).toFixed(1)}deg`);
      el.style.setProperty("--sprout-rot", `${sproutRot.toFixed(1)}deg`);
    }
  } else if (actor.animation === "idle" || actor.animation === "looking") {
    const ph = actor.activityPhase;
    let bobY = 0;
    let legLX = 0;
    let legLY = 0;
    let legLRot = 0;
    let legRX = 0;
    let legRY = 0;
    let legRRot = 0;
    let armLRot = 0;
    let armRRot = 0;
    let sproutRot = actor.lookX * 3.5;

    switch (actor.activity) {
      case "jobseeker-thumbs-up": {
        const cheer = 0.5 - 0.5 * Math.cos(ph);
        bobY = -cheer * 2.5;
        armLRot = 10 + cheer * 8;
        armRRot = -112 - cheer * 16;
        sproutRot = Math.sin(ph) * 6;
        break;
      }
      case "jobseeker-check-watch": {
        const glance = 0.5 + 0.5 * Math.sin(ph * 0.9);
        bobY = -Math.abs(Math.sin(ph * 0.9)) * 1.4;
        armRRot = -86 - glance * 14;
        armLRot = 12;
        sproutRot = -3 + glance * 4;
        break;
      }
      case "jobseeker-review-cv": {
        const scan = Math.sin(ph * 0.75);
        armLRot = -2 + scan * 3;
        armRRot = -10 + scan * 7;
        sproutRot = scan * 4;
        break;
      }
      case "jobseeker-nod": {
        const nod = 0.5 - 0.5 * Math.cos(ph * 1.2);
        bobY = nod * 2.4;
        armLRot = 18;
        armRRot = -26 - nod * 20;
        sproutRot = nod * 6;
        break;
      }
      case "jobseeker-coffee": {
        const sip = 0.5 + 0.5 * Math.sin(ph * 0.75);
        armRRot = -62 - sip * 22;
        armLRot = 14;
        sproutRot = -3 + sip * 5;
        break;
      }
      case "jobseeker-point-upload": {
        const tap = 0.5 - 0.5 * Math.cos(ph * 1.6);
        bobY = tap * 2.6;
        armLRot = 18;
        armRRot = 12 + tap * 24;
        sproutRot = tap * 6;
        break;
      }
      case "creator-film-pan": {
        const pan = Math.sin(ph * 0.72);
        bobY = -Math.abs(Math.sin(ph * 0.72)) * 1.6;
        armLRot = -8 + pan * 14;
        armRRot = pan * 5;
        sproutRot = pan * 5.5;
        break;
      }
      case "creator-groove": {
        const beat = Math.sin(ph);
        bobY = -Math.abs(beat) * 3.2;
        sproutRot = beat * 8;
        break;
      }
      case "robot-peek": {
        const twitch = Math.sin(ph * 1.8);
        const servoBuzz = Math.sin(ph * 9);
        bobY = servoBuzz * 0.65;
        sproutRot = twitch * 14;
        break;
      }
      case "robot-reveal": {
        const elapsed = actor.activityElapsedMs;
        if (elapsed < 220) {
          bobY = -2.6 * Math.sin((elapsed / 220) * Math.PI);
          armLRot = -24;
          armRRot = 24;
        } else {
          const bounce = Math.sin(ph * 1.4);
          bobY = -Math.abs(bounce) * 1.6;
          armLRot = 18 + bounce * 14;
          armRRot = -18 - bounce * 14;
          sproutRot = bounce * 9;
        }
        break;
      }
      case "robot-fold": {
        const tuck = Math.min(1, actor.activityElapsedMs / 450);
        bobY = Math.sin(ph * 7) * 0.65 * (1 - tuck) + tuck * 1.4;
        armLRot = tuck * 26;
        armRRot = -tuck * 26;
        sproutRot = 0;
        break;
      }
      case "otter-idle":
      case "otter-look": {
        const wag = Math.sin(ph * 0.9);
        bobY = -Math.abs(wag) * 1.1;
        armLRot = wag * 5;
        armRRot = -wag * 5;
        sproutRot = wag * 5.5 + actor.lookX * 3.5;
        break;
      }
      case "otter-hop": {
        const hop = Math.abs(Math.sin(ph * 1.7));
        bobY = -hop * 6.5;
        armLRot = 12 + hop * 18;
        armRRot = -12 - hop * 18;
        sproutRot = Math.sin(ph * 1.7) * 7;
        break;
      }
      case "thinker-adjust-glasses": {
        armRRot = -118;
        armLRot = 6;
        break;
      }
      case "thinker-magnify": {
        const scan = Math.sin(ph * 0.7);
        armRRot = -46 + scan * 16;
        break;
      }
      case "thinker-experiment": {
        const swirl = Math.sin(ph * 0.85);
        armRRot = -42 + swirl * 12;
        armLRot = 14;
        break;
      }
      case "hacker-laptop": {
        const typeOsc = Math.sin(ph * 1.5);
        bobY = Math.abs(typeOsc) * 0.9;
        armLRot = typeOsc * 6;
        armRRot = -typeOsc * 6;
        sproutRot = typeOsc * 3;
        break;
      }
      case "hacker-hacking":
      case "hacker-remote": {
        const surge = Math.sin(ph * 2.2);
        bobY = -Math.abs(surge) * 1.8;
        armLRot = surge * 11;
        armRRot = -surge * 11;
        sproutRot = surge * 6;
        break;
      }
      case "hacker-coffee": {
        const sip = 0.5 + 0.5 * Math.sin(ph * 0.75);
        armRRot = -36 - sip * 20;
        sproutRot = -2 + sip * 4;
        break;
      }
      case "hacker-cube": {
        armRRot = 18 + Math.sin(ph) * 6;
        armLRot = -22 + Math.cos(ph) * 8;
        sproutRot = Math.sin(ph * 0.9) * 5;
        break;
      }
      case "hacker-restore": {
        const tMs = actor.activityElapsedMs;
        if (tMs < 950) {
          // Plot twist: Shadow raises his right arm wearing the Gold Infinity Gauntlet!
          const flex = Math.sin(ph * 1.4);
          bobY = 1.2;
          armLRot = 18;
          armRRot = -126 + flex * 6;
          sproutRot = -4 + flex * 4;
        } else if (tMs < 1600) {
          // THE THANOS SNAP! Crisp finger-snap flick + playful hop
          const snapT = (tMs - 950) / 650;
          bobY = -5.5 * Math.sin(snapT * Math.PI);
          armLRot = 26;
          armRRot = snapT < 0.35 ? -104 : -138;
          sproutRot = -8;
        } else {
          // Smug happy pose lowering the Gauntlet before going back to laptop
          const nod = Math.sin(ph * 1.5);
          bobY = -Math.abs(nod) * 1.6;
          armLRot = 14;
          armRRot = -78 + nod * 8;
          sproutRot = nod * 4;
        }
        break;
      }
      default:
        break;
    }

    el.style.setProperty("--bob-y", `${bobY.toFixed(2)}px`);
    el.style.setProperty("--leg-l-x", `${legLX.toFixed(2)}px`);
    el.style.setProperty("--leg-l-y", `${legLY.toFixed(2)}px`);
    el.style.setProperty("--leg-l-rot", `${legLRot.toFixed(1)}deg`);
    el.style.setProperty("--leg-r-x", `${legRX.toFixed(2)}px`);
    el.style.setProperty("--leg-r-y", `${legRY.toFixed(2)}px`);
    el.style.setProperty("--leg-r-rot", `${legRRot.toFixed(1)}deg`);
    el.style.setProperty("--arm-l-rot", `${armLRot.toFixed(1)}deg`);
    el.style.setProperty("--arm-r-rot", `${armRRot.toFixed(1)}deg`);
    el.style.setProperty("--sprout-rot", `${sproutRot.toFixed(1)}deg`);
  } else {
    el.style.setProperty("--bob-y", "0px");
    el.style.setProperty("--leg-l-x", "0px");
    el.style.setProperty("--leg-l-y", "0px");
    el.style.setProperty("--leg-l-rot", "0deg");
    el.style.setProperty("--leg-r-x", "0px");
    el.style.setProperty("--leg-r-y", "0px");
    el.style.setProperty("--leg-r-rot", "0deg");
    el.style.setProperty("--arm-l-rot", "0deg");
    el.style.setProperty("--arm-r-rot", "0deg");
    el.style.setProperty("--sprout-rot", `${(actor.lookX * 3.5).toFixed(1)}deg`);
  }
}

export function useMascotAnimation() {
  return { applyMascotFrameToDom };
}
