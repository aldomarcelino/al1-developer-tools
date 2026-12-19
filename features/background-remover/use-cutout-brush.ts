import { useEffect, useRef, useState, type PointerEvent } from "react";
import { loadImage } from "@/lib/browser/image-codec";

type BrushMode = "erase" | "restore";
type Point = { x: number; y: number };
type Stroke = { mode: BrushMode; radius: number; points: Point[] };

function paint(
  context: CanvasRenderingContext2D,
  original: HTMLImageElement,
  stroke: Stroke,
  from: Point,
  to: Point
) {
  const { radius, mode } = stroke;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  context.save();
  context.translate(from.x, from.y);
  context.rotate(Math.atan2(dy, dx));
  context.beginPath();
  context.roundRect(
    -radius,
    -radius,
    Math.hypot(dx, dy) + 2 * radius,
    2 * radius,
    radius
  );
  context.clip();
  context.resetTransform();

  const x = Math.max(0, Math.floor(Math.min(from.x, to.x) - radius));
  const y = Math.max(0, Math.floor(Math.min(from.y, to.y) - radius));
  const width =
    Math.min(original.naturalWidth, Math.ceil(Math.max(from.x, to.x) + radius)) - x;
  const height =
    Math.min(original.naturalHeight, Math.ceil(Math.max(from.y, to.y) + radius)) - y;
  if (width > 0 && height > 0) {
    context.clearRect(x, y, width, height);
    if (mode === "restore") {
      context.drawImage(original, x, y, width, height, x, y, width, height);
    }
  }
  context.restore();
}

export function useCutoutBrush(sourceUrl?: string, cutoutUrl?: string) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const images = useRef<{ original: HTMLImageElement; cutout: HTMLImageElement } | null>(
    null
  );
  const history = useRef<Stroke[]>([]);
  const active = useRef<{ pointerId: number; stroke: Stroke } | null>(null);
  const [count, setCount] = useState(0);
  const [mode, setMode] = useState<BrushMode | null>(null);
  const [size, setSize] = useState(32);
  const [readyUrl, setReadyUrl] = useState<string | null>(null);
  const ready = Boolean(cutoutUrl && readyUrl === cutoutUrl);

  useEffect(() => {
    if (!sourceUrl || !cutoutUrl) return;
    let current = true;
    void Promise.all([loadImage(sourceUrl), loadImage(cutoutUrl)]).then(
      ([original, cutout]) => {
        const surface = canvasRef.current;
        const context = surface?.getContext("2d");
        if (!current || !surface || !context) return;
        surface.width = cutout.naturalWidth;
        surface.height = cutout.naturalHeight;
        context.drawImage(cutout, 0, 0);
        images.current = { original, cutout };
        setCount(0);
        setMode(null);
        setReadyUrl(cutoutUrl);
      },
      () => {}
    );
    return () => {
      current = false;
      images.current = null;
      history.current = [];
      active.current = null;
    };
  }, [sourceUrl, cutoutUrl]);

  function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (!mode || !ready || event.button !== 0 || active.current) return;
    const surface = event.currentTarget;
    const rect = surface.getBoundingClientRect();
    const scale = surface.width / rect.width;
    const point = {
      x: (event.clientX - rect.left) * scale,
      y: (event.clientY - rect.top) * scale,
    };
    const stroke = { mode, radius: (size * scale) / 2, points: [point] };
    surface.setPointerCapture(event.pointerId);
    active.current = { pointerId: event.pointerId, stroke };
    history.current.push(stroke);
    const context = surface.getContext("2d");
    if (context && images.current)
      paint(context, images.current.original, stroke, point, point);
    setCount(history.current.length);
  }

  function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const drawing = active.current;
    if (!drawing || drawing.pointerId !== event.pointerId || !images.current) return;
    const surface = event.currentTarget;
    const context = surface.getContext("2d");
    if (!context) return;
    const rect = surface.getBoundingClientRect();
    const point = {
      x: Math.max(
        0,
        Math.min(
          surface.width,
          ((event.clientX - rect.left) * surface.width) / rect.width
        )
      ),
      y: Math.max(
        0,
        Math.min(
          surface.height,
          ((event.clientY - rect.top) * surface.height) / rect.height
        )
      ),
    };
    const points = drawing.stroke.points;
    paint(
      context,
      images.current.original,
      drawing.stroke,
      points[points.length - 1],
      point
    );
    points.push(point);
  }

  function end(event: PointerEvent<HTMLCanvasElement>) {
    if (active.current?.pointerId === event.pointerId) active.current = null;
  }

  function undo() {
    const context = canvasRef.current?.getContext("2d");
    if (!context || !images.current || !history.current.length) return;
    active.current = null;
    const { original, cutout } = images.current;
    history.current.pop();
    context.clearRect(0, 0, cutout.naturalWidth, cutout.naturalHeight);
    context.drawImage(cutout, 0, 0);
    for (const stroke of history.current) {
      let previous = stroke.points[0];
      for (const point of stroke.points) {
        paint(context, original, stroke, previous, point);
        previous = point;
      }
    }
    setCount(history.current.length);
  }

  return {
    canvasRef,
    ready,
    count,
    mode,
    setMode,
    size,
    setSize,
    pointerDown,
    pointerMove,
    end,
    undo,
  };
}
