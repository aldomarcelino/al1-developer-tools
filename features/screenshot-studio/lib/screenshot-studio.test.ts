import test from "node:test";
import assert from "node:assert/strict";
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
} from "./history.ts";
import {
  BROWSER_FRAME_HEIGHT,
  computeStudioLayout,
  moveAnnotation,
  normalizeRect,
  resizeAnnotation,
} from "./geometry.ts";
import { drawAnnotationOnContext } from "./export-png.ts";
import { DEFAULT_QA_SETTINGS, type Annotation } from "./types.ts";

test("history supports undo, redo, and clears future on new push", () => {
  const a1: Annotation = {
    id: "1",
    type: "censor",
    x: 10,
    y: 10,
    width: 50,
    height: 20,
    color: "#000000",
  };
  const a2: Annotation = {
    id: "2",
    type: "arrow",
    x1: 20,
    y1: 20,
    x2: 100,
    y2: 80,
    color: "#ef4444",
    strokeWidth: 4,
  };

  let state = createHistory<Annotation[]>([]);
  assert.equal(canUndo(state), false);
  assert.equal(canRedo(state), false);

  state = pushHistory(state, [a1]);
  state = pushHistory(state, [a1, a2]);
  assert.equal(state.present.length, 2);
  assert.equal(canUndo(state), true);

  state = undoHistory(state);
  assert.equal(state.present.length, 1);
  assert.equal(canRedo(state), true);

  state = redoHistory(state);
  assert.equal(state.present.length, 2);
  assert.equal(canRedo(state), false);

  state = undoHistory(state);
  state = pushHistory(state, [a2]);
  assert.equal(canRedo(state), false);
  assert.deepEqual(state.present, [a2]);
});

test("computeStudioLayout keeps native image dimensions plus padding and optional frame", () => {
  const noFrame = computeStudioLayout(1280, 720, {
    padding: 24,
    browserFrame: false,
  });
  assert.equal(noFrame.totalWidth, 1280 + 48);
  assert.equal(noFrame.totalHeight, 720 + 48);
  assert.equal(noFrame.imageX, 24);
  assert.equal(noFrame.imageY, 24);

  const withFrame = computeStudioLayout(1280, 720, {
    padding: 32,
    browserFrame: true,
  });
  assert.equal(withFrame.totalWidth, 1280 + 64);
  assert.equal(withFrame.totalHeight, 720 + 64 + BROWSER_FRAME_HEIGHT);
  assert.equal(withFrame.imageX, 32);
  assert.equal(withFrame.imageY, 32 + BROWSER_FRAME_HEIGHT);
});

test("moveAnnotation and resizeAnnotation clamp cleanly to image bounds", () => {
  const box: Annotation = {
    id: "b1",
    type: "highlight",
    x: 100,
    y: 100,
    width: 80,
    height: 40,
    color: "#ef4444",
    strokeWidth: 4,
  };
  const moved = moveAnnotation(box, 1000, -200, 500, 400);
  assert.equal(moved.type, "highlight");
  if (moved.type === "highlight") {
    assert.equal(moved.x, 420);
    assert.equal(moved.y, 0);
  }

  const resized = resizeAnnotation(box, "se", -200, 50, 500, 400);
  if (resized.type === "highlight") {
    assert.equal(resized.width, 8);
    assert.equal(resized.height, 90);
  }

  const norm = normalizeRect(120, 90, 40, 20);
  assert.deepEqual(norm, { x: 40, y: 20, width: 80, height: 70 });
});

test("drawAnnotationOnContext renders solid censor with opaque alpha and exact integer rect", () => {
  const calls: Array<{ method: string; args: unknown[]; fillStyle?: string; alpha?: number }> = [];
  const fakeCtx = {
    globalCompositeOperation: "source-over",
    globalAlpha: 0.25,
    fillStyle: "#ffffff",
    save() {
      calls.push({ method: "save", args: [] });
    },
    restore() {
      calls.push({ method: "restore", args: [] });
    },
    translate(x: number, y: number) {
      calls.push({ method: "translate", args: [x, y] });
    },
    fillRect(x: number, y: number, w: number, h: number) {
      calls.push({
        method: "fillRect",
        args: [x, y, w, h],
        fillStyle: String(fakeCtx.fillStyle),
        alpha: fakeCtx.globalAlpha,
      });
    },
  };

  drawAnnotationOnContext(
    fakeCtx as unknown as CanvasRenderingContext2D,
    {
      id: "c1",
      type: "censor",
      x: 10.4,
      y: 20.6,
      width: 100.2,
      height: 30.8,
      color: "#0f172a",
    },
    DEFAULT_QA_SETTINGS.padding,
    DEFAULT_QA_SETTINGS.padding
  );

  const fillCall = calls.find((c) => c.method === "fillRect");
  assert.ok(fillCall);
  assert.equal(fillCall.alpha, 1);
  assert.equal(fillCall.fillStyle, "#0f172a");
  assert.deepEqual(fillCall.args, [10, 21, 100, 31]);
});
