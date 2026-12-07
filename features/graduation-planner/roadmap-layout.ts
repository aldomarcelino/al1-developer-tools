import type { Edge } from "./plan.ts";

export type Box = { top: number; bottom: number; left: number; right: number };

export function routeEdges(boxes: Map<string, Box>, width: number, edges: Edge[]) {
  const bands = [...new Set([...boxes.values()].map(({ top }) => top))].sort(
    (a, b) => a - b
  );
  const bandBottom = new Map<number, number>();
  for (const { top, bottom } of boxes.values()) {
    bandBottom.set(top, Math.max(bottom, bandBottom.get(top) ?? 0));
  }
  const gutters: [number[], number[]] = [[], []];
  return edges.flatMap((edge) => {
    const source = boxes.get(edge.source);
    const target = boxes.get(edge.target);
    if (!source || !target || target.top <= source.bottom) return [];
    const sourceX = Math.round((source.left + source.right) / 2);
    const targetX = Math.round((target.left + target.right) / 2);
    const sourceBand = bands.indexOf(source.top);
    const targetBand = bands.indexOf(target.top);
    const bottom = bandBottom.get(source.top)!;
    const previousBottom = bandBottom.get(bands[targetBand - 1])!;
    let path: string;
    if (targetBand - sourceBand === 1) {
      const y = Math.round((bottom + target.top) / 2);
      path = `M${sourceX} ${source.bottom} V${y} H${targetX} V${target.top}`;
    } else {
      const side = sourceX + targetX <= width ? 0 : 1;
      const tracks = gutters[side];
      let track = tracks.findIndex((end) => end < source.bottom);
      if (track < 0) track = tracks.length;
      tracks[track] = target.top;
      const inset = 6 + (track % 7) * 3;
      const x = side ? width - inset : inset;
      const outgoing = Math.round((bottom + bands[sourceBand + 1]) / 2);
      const incoming = Math.round((previousBottom + target.top) / 2);
      path = `M${sourceX} ${source.bottom} V${outgoing} H${x} V${incoming} H${targetX} V${target.top}`;
    }
    return [{ ...edge, path }];
  });
}
