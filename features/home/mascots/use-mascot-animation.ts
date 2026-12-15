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
  const scale = TIER_SCALE[tier] * actor.scaleMultiplier;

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
      : actor.direction * 1.8 + actor.lookX * 3.4;
  const faceLeadY =
    actor.activity === "thinker-read" || actor.activity === "thinker-write"
      ? 1.5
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

    const strideAmpX = (isRun ? 5.8 : 3.8) * actor.direction;
    const liftAmpY = isRun ? 6.4 : 3.8;
    const legRotAmp = (isRun ? 25 : 16) * actor.direction;
    const armRotAmp = isRun ? 28 : 15;
    const bobY = -Math.abs(sinA) * (isRun ? 4 : 2.2);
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
      case "athlete-jacks": {
        const jack = 0.5 - 0.5 * Math.cos(ph);
        bobY = -jack * 6.5;
        legLX = -jack * 4.5;
        legRX = jack * 4.5;
        legLRot = jack * 18;
        legRRot = -jack * 18;
        armLRot = jack * 134;
        armRRot = -jack * 134;
        sproutRot = Math.sin(ph) * 10;
        break;
      }
      case "athlete-run-in-place": {
        const s = Math.sin(ph);
        bobY = -Math.abs(s) * 2.8;
        legLY = Math.max(0, s) * -7.5;
        legRY = Math.max(0, -s) * -7.5;
        legLRot = -s * 14;
        legRRot = s * 14;
        armLRot = -s * 34;
        armRRot = s * 34;
        sproutRot = s * 7;
        break;
      }
      case "athlete-stretch": {
        const reach = Math.sin(ph * 0.65);
        armLRot = 42 + reach * 34;
        armRRot = -112 - reach * 28;
        sproutRot = -reach * 6;
        break;
      }
      case "athlete-squats": {
        const dip = 0.5 - 0.5 * Math.cos(ph * 1.1);
        bobY = dip * 6;
        armLRot = dip * 44;
        armRRot = -dip * 44;
        break;
      }
      case "athlete-water-break": {
        const sip = 0.5 + 0.5 * Math.sin(ph * 0.75);
        armRRot = -62 - sip * 22;
        sproutRot = -3 + sip * 5;
        break;
      }
      case "gamer-groove": {
        const beat = Math.sin(ph);
        bobY = -Math.abs(beat) * 3.2;
        sproutRot = beat * 8;
        break;
      }
      case "gamer-lose": {
        bobY = 2;
        sproutRot = -6;
        break;
      }
      case "artist-paint":
      case "artist-doodle-star":
      case "artist-doodle-circle":
      case "artist-doodle-wave":
      case "artist-erase": {
        const stroke = Math.sin(ph);
        armLRot = -18 + stroke * 36;
        armRRot = stroke * 10;
        bobY = Math.sin(ph * 2) * 1.1;
        sproutRot = stroke * 6.5;
        break;
      }
      case "artist-admire": {
        armRRot = -48;
        armLRot = 12;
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
      case "chef-prep": {
        const tap = Math.sin(ph * 0.8);
        armLRot = -12 + tap * 14;
        armRRot = 6;
        break;
      }
      case "chef-stir": {
        const stir = Math.sin(ph);
        bobY = Math.sin(ph * 2) * 1.4;
        armLRot = -8 + stir * 16;
        armRRot = 10 - stir * 12;
        sproutRot = stir * 6;
        break;
      }
      case "chef-serve": {
        armLRot = -22 + Math.sin(ph * 0.7) * 6;
        armRRot = 14;
        sproutRot = Math.sin(ph * 0.6) * 4;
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
